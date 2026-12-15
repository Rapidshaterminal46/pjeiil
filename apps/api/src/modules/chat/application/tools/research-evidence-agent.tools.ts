import type { ResearchEvidenceQueryPort } from "../../../experiments/application/read-research.use-cases";
import type { FrontendSafeReasoningEvidence } from "../../../experiments/domain/research-run";
import type { AgentToolDefinition } from "../../domain/chat-agent";
import type { JsonValue } from "../../domain/chat-model";
import type {
  AgentToolExecutionContext,
  AgentToolExecutionResult,
  RegisteredAgentTool,
} from "../ports/agent-tool";

type ResearchToolName =
  | "getExperiment"
  | "getStrategyEvidence"
  | "getEvaluationEvidence"
  | "getFitnessEvidence"
  | "getGenerationEvidence"
  | "getLineageEvidence"
  | "getValidationEvidence"
  | "getRegimeEvidence"
  | "compareStrategies";

type ResearchToolOperation =
  | "experiment"
  | "strategy"
  | "generation"
  | "lineage"
  | "validation"
  | "regime"
  | "comparison";

interface ResearchToolConfiguration {
  readonly name: ResearchToolName;
  readonly operation: ResearchToolOperation;
  readonly description: string;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readString = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

const schemaFor = (
  operation: ResearchToolOperation,
): { readonly [key: string]: JsonValue } => {
  if (operation === "experiment")
    return {
      type: "object",
      additionalProperties: false,
      properties: { experimentId: { type: ["string", "null"] } },
      required: ["experimentId"],
    };
  if (operation === "generation")
    return {
      type: "object",
      additionalProperties: false,
      properties: {
        runId: { type: "string" },
        generationNumber: { type: "integer", minimum: 0 },
      },
      required: ["runId", "generationNumber"],
    };
  if (operation === "comparison")
    return {
      type: "object",
      additionalProperties: false,
      properties: {
        strategyIds: {
          type: "array",
          minItems: 2,
          maxItems: 5,
          items: { type: "string" },
        },
      },
      required: ["strategyIds"],
    };
  return {
    type: "object",
    additionalProperties: false,
    properties: { strategyId: { type: "string" } },
    required: ["strategyId"],
  };
};

const toCompactData = (evidence: FrontendSafeReasoningEvidence): JsonValue => ({
  intent: evidence.intent,
  conclusion: evidence.conclusion,
  toolsUsed: [...evidence.toolsUsed],
  evidenceReferences: [...evidence.evidenceReferences],
  evidence: evidence.evidence.map((item) => ({
    kind: item.kind,
    label: item.label,
    value: item.value,
    ...(item.status === undefined ? {} : { status: item.status }),
    sourceReference: item.sourceReference,
  })),
});

export class ResearchEvidenceAgentTool implements RegisteredAgentTool {
  public readonly definition: AgentToolDefinition;

  public constructor(
    private readonly queries: ResearchEvidenceQueryPort,
    private readonly configuration: ResearchToolConfiguration,
  ) {
    this.definition = {
      name: configuration.name,
      description: `${configuration.description} Persisted research evidence is authoritative quantitative truth; conversation memory is not.`,
      inputSchema: schemaFor(configuration.operation),
      classification: "read",
      requiresApproval: false,
    };
  }

  public async execute(
    context: AgentToolExecutionContext,
    argumentsValue: unknown,
  ): Promise<AgentToolExecutionResult> {
    if (!isRecord(argumentsValue))
      return { status: "failed", errorCode: "invalid_tool_arguments" };
    try {
      const evidence = await this.query(argumentsValue, context);
      if (evidence === null)
        return { status: "failed", errorCode: "invalid_tool_arguments" };
      return {
        status: "completed",
        resultReference:
          evidence.evidenceReferences[0] ??
          `research:${this.configuration.name}`,
        compactData: toCompactData(evidence),
      };
    } catch {
      return { status: "failed", errorCode: "tool_execution_failed" };
    }
  }

  private query(
    argumentsValue: Readonly<Record<string, unknown>>,
    context: AgentToolExecutionContext,
  ): Promise<FrontendSafeReasoningEvidence> | null {
    const { operation } = this.configuration;
    if (operation === "experiment") {
      const experimentId = readString(argumentsValue.experimentId);
      const contextExperimentId =
        context.researchContext?.kind === "experiment" ||
        context.researchContext?.kind === "run" ||
        context.researchContext?.kind === "generation"
          ? context.researchContext.experimentId
          : null;
      return this.queries.getExperiment(
        contextExperimentId ?? experimentId ?? undefined,
      );
    }
    if (operation === "generation") {
      const runId =
        (context.researchContext?.kind === "generation"
          ? context.researchContext.runId
          : null) ?? readString(argumentsValue.runId);
      const generationNumber = argumentsValue.generationNumber;
      const contextualGeneration =
        context.researchContext?.kind === "generation"
          ? context.researchContext.generationNumber
          : null;
      const resolvedGeneration =
        contextualGeneration ??
        (typeof generationNumber === "number" ? generationNumber : null);
      return runId === null ||
        resolvedGeneration === null ||
        resolvedGeneration === undefined ||
        !Number.isInteger(resolvedGeneration) ||
        resolvedGeneration < 0
        ? null
        : this.queries.getGeneration(runId, resolvedGeneration);
    }
    if (operation === "comparison") {
      const value = argumentsValue.strategyIds;
      if (
        !Array.isArray(value) ||
        value.length < 2 ||
        value.length > 5 ||
        !value.every((item) => readString(item) !== null)
      )
        return null;
      const strategyIds = value.flatMap((item) => {
        const strategyId = readString(item);
        return strategyId === null ? [] : [strategyId];
      });
      return this.queries.compareStrategies(strategyIds);
    }
    const contextualStrategyId =
      context.researchContext?.kind === "strategy" ||
      context.researchContext?.kind === "lineage" ||
      context.researchContext?.kind === "paperDeployment"
        ? context.researchContext.strategyId
        : null;
    const strategyId =
      contextualStrategyId ?? readString(argumentsValue.strategyId);
    if (strategyId === null) return null;
    if (operation === "lineage") return this.queries.getLineage(strategyId);
    if (operation === "validation")
      return this.queries.getValidation(strategyId);
    if (operation === "regime") return this.queries.getRegime(strategyId);
    return this.queries.getStrategy(strategyId);
  }
}

export const createResearchEvidenceAgentTools = (
  queries: ResearchEvidenceQueryPort,
): readonly RegisteredAgentTool[] => [
  new ResearchEvidenceAgentTool(queries, {
    name: "getExperiment",
    operation: "experiment",
    description:
      "Retrieve compact persisted experiment, latest-run, champion, and qualification status. Set experimentId to null to inspect the latest persisted experiment.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getStrategyEvidence",
    operation: "strategy",
    description:
      "Retrieve compact persisted strategy evaluation and fitness evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getEvaluationEvidence",
    operation: "strategy",
    description:
      "Retrieve authoritative historical underlying-signal evaluation evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getFitnessEvidence",
    operation: "strategy",
    description:
      "Retrieve deterministic fitness, rank, eligibility, and selection evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getGenerationEvidence",
    operation: "generation",
    description: "Retrieve a persisted generation summary.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getLineageEvidence",
    operation: "lineage",
    description: "Retrieve compact persisted ancestry evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getValidationEvidence",
    operation: "validation",
    description: "Retrieve candidate validation and walk-forward evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "getRegimeEvidence",
    operation: "regime",
    description: "Retrieve persisted regime robustness evidence.",
  }),
  new ResearchEvidenceAgentTool(queries, {
    name: "compareStrategies",
    operation: "comparison",
    description:
      "Compare two to five persisted strategies using authoritative metrics.",
  }),
];
