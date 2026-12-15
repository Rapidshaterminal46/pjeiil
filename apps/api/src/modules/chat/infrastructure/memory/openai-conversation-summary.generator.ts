// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { z } from "zod";
import type {
  ConversationSummaryGenerationFailureCode,
  ConversationSummaryGenerationInput,
  ConversationSummaryGenerationResult,
  ConversationSummaryGenerator,
} from "../../application/ports/conversation-summary-generator";
import { getIntelligenceSystemPrompt } from "../../../intelligence/infrastructure/intelligence-prompts";
import {
  mapOpenAiCompatibleError,
  createStructuredResponseClient,
  type OpenAiStructuredResponseClient,
} from "../../../intelligence/infrastructure/openai-intelligence.provider";
import type { OpenAiCompatibleClientConfig } from "../../../intelligence/infrastructure/openai-compatible-client";
import { providerDisplayName } from "../../../intelligence/infrastructure/openai-compatible-client";

export type OpenAiConversationSummaryGeneratorConfig =
  OpenAiCompatibleClientConfig;

const summarySchema = z
  .object({
    conversationGoal: z.string().trim().min(1).max(500).nullable(),
    activeTopics: z.array(z.string().trim().min(1).max(200)).max(20),
    importantEntities: z
      .array(
        z
          .object({
            entityType: z.string().trim().min(1).max(100),
            entityId: z.string().trim().min(1).max(200).nullable(),
            label: z.string().trim().min(1).max(200),
            notes: z.array(z.string().trim().min(1).max(300)).max(10),
          })
          .strict(),
      )
      .max(20),
    userDecisions: z.array(z.string().trim().min(1).max(300)).max(20),
    openQuestions: z.array(z.string().trim().min(1).max(300)).max(20),
    unresolvedActions: z.array(z.string().trim().min(1).max(300)).max(20),
    compactNarrative: z.string().trim().min(1).max(4_000),
  })
  .strict();

const failureCode = (
  code: ReturnType<typeof mapOpenAiCompatibleError>["code"],
): ConversationSummaryGenerationFailureCode => {
  if (code === "disabled") return "disabled";
  if (code === "timeout") return "timeout";
  if (
    code === "provider_unavailable" ||
    code === "authentication_failed" ||
    code === "rate_limited" ||
    code === "quota_exceeded"
  ) {
    return "provider_unavailable";
  }
  if (
    code === "malformed_output" ||
    code === "schema_mismatch" ||
    code === "empty_response" ||
    code === "incomplete_response"
  ) {
    return "malformed_output";
  }
  return "unknown_failure";
};

export class OpenAiConversationSummaryGenerator implements ConversationSummaryGenerator {
  private readonly responseClient: OpenAiStructuredResponseClient;

  public constructor(
    private readonly config: OpenAiConversationSummaryGeneratorConfig,
    responseClient?: OpenAiStructuredResponseClient,
  ) {
    this.responseClient =
      responseClient ?? createStructuredResponseClient(config);
  }

  public async generate(
    input: ConversationSummaryGenerationInput,
  ): Promise<ConversationSummaryGenerationResult> {
    try {
      const response = await this.responseClient.parse({
        model: this.config.model,
        operation: "conversation_summary",
        schemaName: "species_conversation_memory_summary",
        schema: summarySchema,
        systemPrompt: getIntelligenceSystemPrompt("conversation_summary"),
        input: JSON.stringify({
          previousSummary: input.previousSummary,
          maximumEstimatedTokens: input.maximumEstimatedTokens,
          messages: input.messages.map(({ sequence, role, content }) => ({
            sequence,
            role,
            content,
          })),
        }),
      });
      if (response.status !== "completed" || response.outputParsed == null) {
        return { status: "failure", code: "malformed_output" };
      }
      const parsed = summarySchema.safeParse(response.outputParsed);
      if (!parsed.success) {
        return { status: "failure", code: "malformed_output" };
      }
      return {
        status: "success",
        summary: {
          ...(parsed.data.conversationGoal === null
            ? {}
            : { conversationGoal: parsed.data.conversationGoal }),
          activeTopics: parsed.data.activeTopics,
          importantEntities: parsed.data.importantEntities.map((entity) => ({
            entityType: entity.entityType,
            ...(entity.entityId === null ? {} : { entityId: entity.entityId }),
            label: entity.label,
            notes: entity.notes,
          })),
          userDecisions: parsed.data.userDecisions,
          openQuestions: parsed.data.openQuestions,
          unresolvedActions: parsed.data.unresolvedActions,
          compactNarrative: parsed.data.compactNarrative,
        },
      };
    } catch (error: unknown) {
      return {
        status: "failure",
        code: failureCode(
          mapOpenAiCompatibleError(
            error,
            providerDisplayName(this.config.provider),
          ).code,
        ),
      };
    }
  }
}
