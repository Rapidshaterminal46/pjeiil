// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  RateLimitError,
} from "openai";
import {
  ContentFilterFinishReasonError,
  LengthFinishReasonError,
} from "openai/core/error";
import { zodResponseFormat, zodTextFormat } from "openai/helpers/zod";
import type { ChatCompletionParseParams } from "openai/resources/chat/completions/completions";
import { z } from "zod";
import type {
  MutationProposalContext,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "../domain/intelligence-contracts";
import type {
  IntelligenceProvider,
  IntelligenceProviderFailure,
  IntelligenceProviderResult,
} from "../domain/intelligence-provider";
import {
  getIntelligenceSystemPrompt,
  type IntelligenceOperation,
} from "./intelligence-prompts";
import {
  createOpenAiCompatibleClient,
  providerDisplayName,
  validateOpenAiCompatibleConfig,
  type OpenAiCompatibleClientConfig,
} from "./openai-compatible-client";

export type OpenAiIntelligenceProviderConfig = OpenAiCompatibleClientConfig;

export type OpenAiResponseStatus =
  | "completed"
  | "failed"
  | "in_progress"
  | "cancelled"
  | "queued"
  | "incomplete"
  | undefined;

export interface OpenAiStructuredRequest {
  readonly model: string;
  readonly operation: IntelligenceOperation;
  readonly schemaName: string;
  readonly schema: z.ZodType;
  readonly systemPrompt: string;
  readonly input: string;
}

export interface OpenAiParsedResponse {
  readonly status: OpenAiResponseStatus;
  readonly outputParsed: unknown;
}

export interface OpenAiStructuredResponseClient {
  parse(request: OpenAiStructuredRequest): Promise<OpenAiParsedResponse>;
}

const failure = (
  code: IntelligenceProviderFailure["code"],
  message: string,
): IntelligenceProviderResult => ({
  status: "failure",
  failure: { code, message },
});

export const mapOpenAiCompatibleError = (
  error: unknown,
  provider = "OpenAI",
): IntelligenceProviderFailure => {
  if (error instanceof AuthenticationError) {
    return {
      code: "authentication_failed",
      message: `${provider} authentication failed.`,
    };
  }
  if (error instanceof RateLimitError) {
    return {
      code: "rate_limited",
      message: `${provider} rate limit exceeded.`,
    };
  }
  if (error instanceof APIConnectionTimeoutError) {
    return {
      code: "timeout",
      message: `The ${provider} request timed out.`,
    };
  }
  if (error instanceof APIConnectionError) {
    return {
      code: "provider_unavailable",
      message: `${provider} is unavailable.`,
    };
  }
  if (
    error instanceof LengthFinishReasonError ||
    error instanceof ContentFilterFinishReasonError
  ) {
    return {
      code: "incomplete_response",
      message: `${provider} did not complete the structured response.`,
    };
  }
  if (error instanceof z.ZodError) {
    return {
      code: "malformed_output",
      message: `${provider} returned malformed structured output.`,
    };
  }
  if (error instanceof APIError) {
    if (error.status === 402) {
      return {
        code: "quota_exceeded",
        message: `${provider} quota or credits are unavailable.`,
      };
    }
    if (error.status !== undefined && error.status >= 500) {
      return {
        code: "provider_unavailable",
        message: `${provider} is unavailable.`,
      };
    }
    if (error.status === 400 || error.status === 422) {
      return {
        code: "schema_mismatch",
        message: `${provider} rejected the structured-output request.`,
      };
    }
  }
  return {
    code: "unknown_provider_failure",
    message: `${provider} failed for an unknown provider reason.`,
  };
};

export const mapOpenAiError = (error: unknown): IntelligenceProviderFailure =>
  mapOpenAiCompatibleError(error);

export class OpenAiResponsesClient implements OpenAiStructuredResponseClient {
  private readonly client: ReturnType<typeof createOpenAiCompatibleClient>;

  public constructor(config: OpenAiIntelligenceProviderConfig) {
    this.client = createOpenAiCompatibleClient(config);
  }

  public async parse(
    request: OpenAiStructuredRequest,
  ): Promise<OpenAiParsedResponse> {
    const response = await this.client.responses.parse({
      model: request.model,
      instructions: request.systemPrompt,
      input: request.input,
      store: false,
      text: {
        format: zodTextFormat(request.schema, request.schemaName),
      },
    });
    return {
      status: response.status,
      outputParsed: response.output_parsed,
    };
  }
}

interface LocalThinkingBudget {
  readonly thinking_budget_tokens: number;
}

const LOCAL_MAX_COMPLETION_TOKENS = 1_536;
const LOCAL_THINKING_BUDGET_TOKENS = 256;
const LOCAL_THINKING_TEMPERATURE = 0.6;
const LOCAL_THINKING_TOP_P = 0.95;

export class LocalChatCompletionsStructuredClient implements OpenAiStructuredResponseClient {
  private readonly client: ReturnType<typeof createOpenAiCompatibleClient>;

  public constructor(config: OpenAiIntelligenceProviderConfig) {
    this.client = createOpenAiCompatibleClient(config);
  }

  public async parse(
    request: OpenAiStructuredRequest,
  ): Promise<OpenAiParsedResponse> {
    const localRequest: ChatCompletionParseParams & LocalThinkingBudget = {
      model: request.model,
      messages: [
        { role: "system", content: request.systemPrompt },
        { role: "user", content: request.input },
      ],
      response_format: zodResponseFormat(request.schema, request.schemaName),
      thinking_budget_tokens: LOCAL_THINKING_BUDGET_TOKENS,
      max_tokens: LOCAL_MAX_COMPLETION_TOKENS,
      temperature: LOCAL_THINKING_TEMPERATURE,
      top_p: LOCAL_THINKING_TOP_P,
    };
    const completion = await this.client.chat.completions.parse(localRequest);
    const choice = completion.choices[0];
    if (choice === undefined) {
      return { status: "failed", outputParsed: null };
    }
    return {
      status:
        choice.finish_reason === "stop"
          ? "completed"
          : choice.finish_reason === "length"
            ? "incomplete"
            : "failed",
      // Docker llama.cpp exposes reasoning separately; only parsed final content crosses this boundary.
      outputParsed: choice.message.parsed,
    };
  }
}

export const createStructuredResponseClient = (
  config: OpenAiIntelligenceProviderConfig,
): OpenAiStructuredResponseClient =>
  config.provider === "local"
    ? new LocalChatCompletionsStructuredClient(config)
    : new OpenAiResponsesClient(config);

const nonEmptyText = z.string().trim().min(1).max(500);
const strategyDirectionSchema = z.enum(["bullish", "bearish", "neutral"]);
const trendRegimeSchema = z.enum(["any", "bullish", "bearish", "sideways"]);
const volatilityRegimeSchema = z.enum(["any", "low", "normal", "high"]);

const createHypothesisSchema = (context: StrategyHypothesisContext) =>
  z
    .object({
      hypotheses: z
        .array(
          z
            .object({
              family: z.enum(context.allowedFamilies),
              direction: strategyDirectionSchema,
              rationale: nonEmptyText,
              preferredRegime: z
                .object({
                  trend: trendRegimeSchema,
                  volatility: volatilityRegimeSchema,
                })
                .strict(),
              suggestedOptionStructure: z.enum(context.allowedOptionStructures),
              researchIntent: nonEmptyText,
            })
            .strict(),
        )
        .length(context.requestedCount),
    })
    .strict();

const createMutationSchema = (context: MutationProposalContext) =>
  z
    .object({
      gene: z.enum(context.constraints.map(({ gene }) => gene)),
      proposedValue: z.number().finite(),
      rationale: nonEmptyText,
    })
    .strict();

const createExplanationSchema = (context: ResearchExplanationContext) =>
  z
    .object({
      summary: z.string().trim().min(1).max(1_000),
      strengths: z.array(nonEmptyText).max(6),
      weaknesses: z.array(nonEmptyText).max(6),
      evidenceReferences: z
        .array(z.enum(context.evidence.map(({ key }) => key)))
        .max(context.evidence.length),
    })
    .strict();

export class OpenAiIntelligenceProvider implements IntelligenceProvider {
  private readonly responseClient: OpenAiStructuredResponseClient;

  public constructor(
    private readonly config: OpenAiIntelligenceProviderConfig,
    responseClient?: OpenAiStructuredResponseClient,
  ) {
    validateOpenAiCompatibleConfig(config);
    this.responseClient =
      responseClient ?? createStructuredResponseClient(config);
  }

  private async generate<TOutput, TMappedOutput>(
    operation: IntelligenceOperation,
    schemaName: string,
    schema: z.ZodType<TOutput>,
    input: unknown,
    mapOutput: (output: TOutput) => TMappedOutput,
  ): Promise<IntelligenceProviderResult> {
    try {
      const response = await this.responseClient.parse({
        model: this.config.model,
        operation,
        schemaName,
        schema,
        systemPrompt: getIntelligenceSystemPrompt(operation),
        input: JSON.stringify(input),
      });
      if (response.status === "incomplete") {
        return failure(
          "incomplete_response",
          `${providerDisplayName(this.config.provider)} did not complete the structured response.`,
        );
      }
      if (response.status !== "completed") {
        return failure(
          "unknown_provider_failure",
          `${providerDisplayName(this.config.provider)} returned an unsuccessful response status.`,
        );
      }
      if (
        response.outputParsed === null ||
        response.outputParsed === undefined
      ) {
        return failure(
          "empty_response",
          `${providerDisplayName(this.config.provider)} returned no parsed structured output.`,
        );
      }
      const parsed = schema.safeParse(response.outputParsed);
      if (!parsed.success) {
        return failure(
          "malformed_output",
          `${providerDisplayName(this.config.provider)} returned malformed structured output.`,
        );
      }
      return { status: "success", output: mapOutput(parsed.data) };
    } catch (error: unknown) {
      return {
        status: "failure",
        failure: mapOpenAiCompatibleError(
          error,
          providerDisplayName(this.config.provider),
        ),
      };
    }
  }

  public proposeHypotheses(
    context: StrategyHypothesisContext,
  ): Promise<IntelligenceProviderResult> {
    if (
      context.allowedFamilies.length === 0 ||
      context.allowedOptionStructures.length === 0 ||
      context.requestedCount < 1 ||
      context.requestedCount > 10
    ) {
      return Promise.resolve(
        failure(
          "schema_mismatch",
          "OpenAI hypothesis context cannot produce a bounded schema.",
        ),
      );
    }
    const schema = createHypothesisSchema(context);
    return this.generate(
      "hypothesis",
      "species_strategy_hypotheses",
      schema,
      context,
      ({ hypotheses }) => hypotheses,
    );
  }

  public proposeMutation(
    context: MutationProposalContext,
  ): Promise<IntelligenceProviderResult> {
    if (context.constraints.length === 0) {
      return Promise.resolve(
        failure(
          "schema_mismatch",
          "OpenAI mutation context has no canonical gene constraints.",
        ),
      );
    }
    const schema = createMutationSchema(context);
    return this.generate(
      "mutation",
      "species_mutation_proposal",
      schema,
      context,
      (proposal) => proposal,
    );
  }

  public explainResearchEvidence(
    context: ResearchExplanationContext,
  ): Promise<IntelligenceProviderResult> {
    if (context.evidence.length === 0) {
      return Promise.resolve(
        failure(
          "schema_mismatch",
          "OpenAI explanation context has no evidence references.",
        ),
      );
    }
    const schema = createExplanationSchema(context);
    return this.generate(
      "explanation",
      "species_research_explanation",
      schema,
      context,
      (explanation) => explanation,
    );
  }
}
