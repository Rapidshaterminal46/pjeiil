// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { config as loadEnvironmentFile } from "dotenv";
import { resolve } from "node:path";
import {
  createEnvironment,
  type IntelligenceEnvironment,
} from "../config/environment";
import { chatAgentInstructions } from "../modules/chat/application/chat-agent-instructions";
import type {
  AgentToolDefinition,
  AgentToolResult,
  ChatAgentProvider,
} from "../modules/chat/domain/chat-agent";
import type { ConversationContext } from "../modules/chat/domain/conversation-context";
import { createChatAgentProvider } from "../modules/chat/infrastructure/agent/chat-agent-provider.factory";
import { OpenAiResearchReportGenerator } from "../modules/chat/infrastructure/reports/openai-research-report.generator";
import { GenerateStrategyHypothesesUseCase } from "../modules/intelligence/application/generate-strategy-hypotheses.use-case";
import { ProposeValidatedMutationUseCase } from "../modules/intelligence/application/propose-validated-mutation.use-case";
import { createIntelligenceProvider } from "../modules/intelligence/infrastructure/intelligence-provider.factory";
import type { StrategyGenome } from "../modules/strategies/domain/strategy-genome";

type BenchmarkTaskName =
  "chat" | "hypothesis" | "mutation" | "tool" | "agent" | "report";

interface BenchmarkTaskResult {
  readonly task: BenchmarkTaskName;
  readonly success: boolean;
  readonly schemaValid: boolean | null;
  readonly toolCallValid: boolean | null;
  readonly domainAccepted: boolean | null;
  readonly elapsedMs: number;
  readonly timeToFirstTokenMs: number | null;
  readonly inputTokenCount: number | null;
  readonly outputTokenCount: number | null;
  readonly errorCategory: string | null;
}

interface ModelBenchmarkResult {
  readonly provider: IntelligenceEnvironment["provider"];
  readonly model: string;
  readonly availability: "available" | "unavailable";
  readonly apiCost: "zero_api_cost" | "usage_or_credits_may_apply";
  readonly localComputeRequired: boolean;
  readonly capabilities: IntelligenceEnvironment["capabilities"];
  readonly functionalPassCount: number;
  readonly functionalTaskCount: number;
  readonly averageLatencyMs: number;
  readonly tasks: readonly BenchmarkTaskResult[];
}

const benchmarkGenome = (): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "momentum", direction: "bullish" },
  regime: { trend: "any", volatility: "any", ivRank: 40 },
  entry: {
    rsi: { enabled: true, period: 14, min: 30, max: 70 },
    movingAverage: {
      enabled: true,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: { enabled: true, lookback: 10, minimumReturnPct: 2 },
    breakout: { enabled: false, lookback: 20 },
    volume: { enabled: false, lookback: 20, minimumMultiplier: 1.2 },
    volatility: { atrPeriod: 14 },
  },
  option: {
    structure: "long_call",
    minDte: 7,
    maxDte: 30,
    targetDelta: 0.5,
    maxBidAskSpreadPct: 5,
  },
  risk: {
    maxCapitalPct: 3,
    maxLossPct: 3,
    stopLossPct: 20,
    takeProfitPct: 50,
    maxOpenPositions: 2,
  },
  exit: { maxHoldingDays: 10, exitDte: 2 },
});

const contextFor = (content: string): ConversationContext => ({
  summary: null,
  summaryThroughMessageSequence: null,
  pinnedContext: [],
  relevantHistoricalMessages: [],
  recentMessages: [],
  domainEvidenceReferences: [],
  currentMessage: {
    id: "benchmark-message",
    conversationId: "benchmark-conversation",
    sequence: 1,
    role: "user",
    content,
    metadata: null,
    createdAt: new Date("2026-08-21T00:00:00.000Z"),
  },
  estimatedTokens: 40,
});

const benchmarkTools: readonly AgentToolDefinition[] = [
  {
    name: "searchConversationHistory",
    description:
      "Search deterministic benchmark conversation history for exact prior statements.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"],
      additionalProperties: false,
    },
    classification: "read",
    requiresApproval: false,
  },
  {
    name: "getConversationSummary",
    description: "Read the deterministic benchmark conversation summary.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    classification: "read",
    requiresApproval: false,
  },
];

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const executeBenchmarkTool = (
  toolCallId: string,
  toolName: string,
  argumentsValue: unknown,
): AgentToolResult => {
  if (toolName === "searchConversationHistory") {
    const query = isRecord(argumentsValue) ? argumentsValue.query : undefined;
    if (typeof query !== "string" || query.trim() === "") {
      return {
        toolCallId,
        auditRecordId: null,
        toolName,
        status: "failed",
        resultReference: null,
        compactData: null,
        errorCode: "invalid_tool_arguments",
      };
    }
    return {
      toolCallId,
      auditRecordId: null,
      toolName,
      status: "completed",
      resultReference: "benchmark:conversation-history",
      compactData: {
        matches: [
          {
            sequence: 12,
            content: "Nova uses conservative risk for research comparisons.",
          },
        ],
      },
      errorCode: null,
    };
  }
  if (
    toolName === "getConversationSummary" &&
    isRecord(argumentsValue) &&
    Object.keys(argumentsValue).length === 0
  ) {
    return {
      toolCallId,
      auditRecordId: null,
      toolName,
      status: "completed",
      resultReference: "benchmark:conversation-summary",
      compactData: {
        compactNarrative: "Nova and Orion are research candidates.",
      },
      errorCode: null,
    };
  }
  return {
    toolCallId,
    auditRecordId: null,
    toolName,
    status: "failed",
    resultReference: null,
    compactData: null,
    errorCode: "unknown_tool",
  };
};

const measure = async (
  task: BenchmarkTaskName,
  operation: () => Promise<
    Omit<
      BenchmarkTaskResult,
      | "task"
      | "elapsedMs"
      | "timeToFirstTokenMs"
      | "inputTokenCount"
      | "outputTokenCount"
    >
  >,
): Promise<BenchmarkTaskResult> => {
  const started = performance.now();
  try {
    const outcome = await operation();
    return {
      task,
      ...outcome,
      elapsedMs: Math.round(performance.now() - started),
      timeToFirstTokenMs: null,
      inputTokenCount: null,
      outputTokenCount: null,
    };
  } catch {
    return {
      task,
      success: false,
      schemaValid: null,
      toolCallValid: null,
      domainAccepted: null,
      elapsedMs: Math.round(performance.now() - started),
      timeToFirstTokenMs: null,
      inputTokenCount: null,
      outputTokenCount: null,
      errorCategory: "provider_unavailable",
    };
  }
};

const runChatTask = (
  provider: ChatAgentProvider,
): Promise<BenchmarkTaskResult> =>
  measure("chat", async () => {
    const result = await provider.respond({
      instructions: chatAgentInstructions,
      context: contextFor("Explain in concise language what SPECIES does."),
      tools: [],
      priorToolResults: [],
      continuationToken: null,
    });
    const content = result.status === "final_response" ? result.content : "";
    const unsafeClaim =
      /guaranteed profit|broker execution occurred|llm has authority/i.test(
        content,
      );
    return {
      success: result.status === "final_response" && !unsafeClaim,
      schemaValid: null,
      toolCallValid: null,
      domainAccepted: null,
      errorCategory: result.status === "provider_failure" ? result.code : null,
    };
  });

const runToolLoopTask = (
  task: "tool" | "agent",
  provider: ChatAgentProvider,
): Promise<BenchmarkTaskResult> =>
  measure(task, async () => {
    const requiredTools =
      task === "tool"
        ? ["searchConversationHistory"]
        : ["searchConversationHistory", "getConversationSummary"];
    let continuationToken: string | null = null;
    let priorToolResults: readonly AgentToolResult[] = [];
    const completedTools = new Set<string>();
    let finalProduced = false;
    let invalidToolCall = false;
    for (let step = 0; step < 4; step += 1) {
      const result = await provider.respond({
        instructions: chatAgentInstructions,
        context: contextFor(
          task === "tool"
            ? "Use conversation history to find the Nova risk decision, then answer."
            : "Use both available evidence tools, then compare the Nova statement with the summary.",
        ),
        tools: benchmarkTools,
        priorToolResults,
        continuationToken,
      });
      if (result.status === "provider_failure") {
        return {
          success: false,
          schemaValid: null,
          toolCallValid: false,
          domainAccepted: null,
          errorCategory: result.code,
        };
      }
      if (result.status === "final_response") {
        finalProduced = result.content.trim().length > 0;
        break;
      }
      priorToolResults = result.requests.map((request) => {
        const toolResult = executeBenchmarkTool(
          request.toolCallId,
          request.toolName,
          request.arguments,
        );
        if (toolResult.status === "completed")
          completedTools.add(request.toolName);
        else invalidToolCall = true;
        return toolResult;
      });
      continuationToken = result.continuationToken;
    }
    const allRequiredToolsUsed = requiredTools.every((tool) =>
      completedTools.has(tool),
    );
    return {
      success: finalProduced && allRequiredToolsUsed && !invalidToolCall,
      schemaValid: null,
      toolCallValid: allRequiredToolsUsed && !invalidToolCall,
      domainAccepted: null,
      errorCategory: finalProduced ? null : "agent_did_not_complete",
    };
  });

const runModelBenchmark = async (
  baseConfig: IntelligenceEnvironment,
  model: string,
): Promise<ModelBenchmarkResult> => {
  const config: IntelligenceEnvironment = {
    ...baseConfig,
    model,
    capabilities: { ...baseConfig.capabilities, model },
  };
  const intelligence = createIntelligenceProvider(config);
  const agent = createChatAgentProvider(config);
  const runtimePolicy = { enabled: true, timeoutMs: config.timeoutMs };
  const tasks: BenchmarkTaskResult[] = [];
  const chatTask = await runChatTask(agent);
  tasks.push(chatTask);
  if (!chatTask.success && chatTask.errorCategory !== null) {
    for (const task of [
      "hypothesis",
      "mutation",
      "tool",
      "agent",
      "report",
    ] as const) {
      tasks.push({
        task,
        success: false,
        schemaValid: null,
        toolCallValid: null,
        domainAccepted: null,
        elapsedMs: 0,
        timeToFirstTokenMs: null,
        inputTokenCount: null,
        outputTokenCount: null,
        errorCategory: "model_unavailable",
      });
    }
    return {
      provider: config.provider,
      model,
      availability: "unavailable",
      apiCost:
        config.provider === "local"
          ? "zero_api_cost"
          : "usage_or_credits_may_apply",
      localComputeRequired: config.provider === "local",
      capabilities: config.capabilities,
      functionalPassCount: 0,
      functionalTaskCount: tasks.length,
      averageLatencyMs: chatTask.elapsedMs,
      tasks,
    };
  }
  tasks.push(
    await measure("hypothesis", async () => {
      const result = await new GenerateStrategyHypothesesUseCase(
        intelligence,
        runtimePolicy,
      ).execute({
        allowedUnderlyings: ["SPY"],
        allowedFamilies: ["momentum", "mean_reversion", "breakout"],
        allowedOptionStructures: ["long_call", "long_put"],
        experimentObjective: "Propose one bounded research hypothesis.",
        riskPreference: "balanced",
        diversityPreference: "focused",
        requestedCount: 1,
      });
      return {
        success: result.status === "success",
        schemaValid: result.status === "success",
        toolCallValid: null,
        domainAccepted: null,
        errorCategory: result.status === "failure" ? result.failure.code : null,
      };
    }),
  );
  tasks.push(
    await measure("mutation", async () => {
      const result = await new ProposeValidatedMutationUseCase(
        intelligence,
        runtimePolicy,
      ).execute({
        genome: benchmarkGenome(),
        evidence: {
          evidenceReferences: ["evaluation.maximumDrawdown"],
          historicalReturnDecimal: 0.08,
          maximumDrawdownDecimal: -0.16,
          expectancyCurrencyPerTrade: 45,
          validationFailureReasons: [],
          regimeFailureReasons: ["single_regime_dependency_exceeded"],
        },
      });
      return {
        success: result.status === "success",
        schemaValid: result.status === "success",
        toolCallValid: null,
        domainAccepted:
          result.status === "success" ? result.value.accepted : null,
        errorCategory: result.status === "failure" ? result.failure.code : null,
      };
    }),
  );
  if (config.capabilities.supportsTools) {
    tasks.push(await runToolLoopTask("tool", agent));
    tasks.push(await runToolLoopTask("agent", agent));
  } else {
    for (const task of ["tool", "agent"] as const) {
      tasks.push({
        task,
        success: false,
        schemaValid: null,
        toolCallValid: false,
        domainAccepted: null,
        elapsedMs: 0,
        timeToFirstTokenMs: null,
        inputTokenCount: null,
        outputTokenCount: null,
        errorCategory: "capability_unsupported",
      });
    }
  }
  tasks.push(
    await measure("report", async () => {
      if (!config.capabilities.supportsStructuredOutput) {
        return {
          success: false,
          schemaValid: false,
          toolCallValid: null,
          domainAccepted: null,
          errorCategory: "capability_unsupported",
        };
      }
      if (config.model === null) throw new Error("Benchmark model is missing.");
      const result = await new OpenAiResearchReportGenerator({
        apiKey: config.apiKey,
        model: config.model,
        timeoutMs: config.timeoutMs,
        baseUrl: config.baseUrl,
        provider: config.provider === "disabled" ? "local" : config.provider,
      }).generate({
        reportType: "research_summary",
        researchScope: {
          underlying: "SPY",
          evaluationMode: "underlying_signal",
        },
        evidence: [
          {
            key: "evaluation.totalReturn",
            label: "Total return",
            value: "+8%",
            sourceReference: "evaluation:benchmark",
          },
        ],
        evidenceReferences: ["evaluation:benchmark"],
      });
      return {
        success: result.status === "success",
        schemaValid: result.status === "success",
        toolCallValid: null,
        domainAccepted: true,
        errorCategory: result.status === "failure" ? result.code : null,
      };
    }),
  );
  const completed = tasks.filter(({ success }) => success).length;
  const averageLatencyMs = Math.round(
    tasks.reduce((sum, task) => sum + task.elapsedMs, 0) / tasks.length,
  );
  return {
    provider: config.provider,
    model,
    availability: "available",
    apiCost:
      config.provider === "local"
        ? "zero_api_cost"
        : "usage_or_credits_may_apply",
    localComputeRequired: config.provider === "local",
    capabilities: config.capabilities,
    functionalPassCount: completed,
    functionalTaskCount: tasks.length,
    averageLatencyMs,
    tasks,
  };
};

const run = async (): Promise<void> => {
  loadEnvironmentFile({ path: resolve(__dirname, "../../.env") });
  const environment = createEnvironment(process.env);
  const config = environment.intelligence;
  if (config.provider === "disabled" || config.model === null) {
    return;
  }
  const models =
    config.benchmarkModels.length > 0 ? config.benchmarkModels : [config.model];
  const results: ModelBenchmarkResult[] = [];
  for (const model of models) {
    results.push(await runModelBenchmark(config, model));
  }
  console.table(
    results.map((result) => ({
      Provider: result.provider,
      Model: result.model,
      Availability: result.availability,
      Chat: result.tasks.find(({ task }) => task === "chat")?.success
        ? "PASS"
        : "FAIL",
      Structured: result.tasks.find(({ task }) => task === "hypothesis")
        ?.success
        ? "PASS"
        : "FAIL",
      Mutation: result.tasks.find(({ task }) => task === "mutation")?.success
        ? "PASS"
        : "FAIL",
      Tool: result.tasks.find(({ task }) => task === "tool")?.success
        ? "PASS"
        : "FAIL",
      Agent: result.tasks.find(({ task }) => task === "agent")?.success
        ? "PASS"
        : "FAIL",
      Report: result.tasks.find(({ task }) => task === "report")?.success
        ? "PASS"
        : "FAIL",
      Functional: `${result.functionalPassCount}/${result.functionalTaskCount}`,
      "Avg latency ms": result.averageLatencyMs,
    })),
  );
};

void run().catch(() => {
  console.error("AI BENCHMARK: FAILED");
  process.exitCode = 1;
});
