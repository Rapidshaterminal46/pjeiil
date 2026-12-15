// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  AgentToolRequest,
  AgentToolResult,
  ChatAgentContext,
  ChatAgentFailureCode,
  ChatAgentProvider,
  ChatAgentTurnResult,
} from "../domain/chat-agent";
import type { ChatAgentPolicy } from "../domain/chat-agent-policy";
import { validateChatAgentPolicy } from "../domain/chat-agent-policy";
import type { ConversationContext } from "../domain/conversation-context";
import {
  defaultConversationMemoryPolicy,
  type ConversationMemoryPolicy,
} from "../domain/conversation-memory-policy";
import {
  isJsonValue,
  type DecisionTrace,
  type JsonValue,
  type ToolCallRecord,
} from "../domain/chat-model";
import { AppendConversationMessageUseCase } from "./append-conversation-message.use-case";
import { BuildConversationContextUseCase } from "./build-conversation-context.use-case";
import { chatAgentInstructions } from "./chat-agent-instructions";
import type { TokenEstimator } from "./ports/token-estimator";
import { RecordToolCallUseCase } from "./record-tool-call.use-case";
import { SummarizeConversationUseCase } from "./summarize-conversation.use-case";
import { isGeneralCapabilityQuestion, ToolRegistry } from "./tool-registry";
import { UpdateToolCallUseCase } from "./update-tool-call.use-case";
import {
  AgentActivityStore,
  activityEvent,
  contextKind,
} from "./agent-activity.store";

export interface RunChatAgentTurnInput {
  readonly conversationId: string;
  readonly turnId?: string;
  readonly userMessage: string;
  readonly context?: ChatAgentContext;
  readonly policy: ChatAgentPolicy;
}

interface ToolExecutionBatch {
  readonly results: readonly AgentToolResult[];
  readonly auditRecords: readonly ToolCallRecord[];
}

type ChatIntent =
  | "GENERAL_CAPABILITY"
  | "RESEARCH_QUESTION"
  | "CONTEXTUAL_RESEARCH"
  | "PAPER_STATE";

export const classifyChatIntent = (
  userMessage: string,
  context: RunChatAgentTurnInput["context"],
): ChatIntent => {
  if (isGeneralCapabilityQuestion(userMessage)) return "GENERAL_CAPABILITY";
  const researchLanguage =
    /experiment|research|champion|validation|qualification|benchmark|return|evidence|deployment|evolution/i.test(
      userMessage,
    );
  if (
    context?.kind === "paperDeployment" ||
    (/\balpaca\b|\border\b|\bposition\b/i.test(userMessage) &&
      !researchLanguage)
  )
    return "PAPER_STATE";
  if (context !== undefined) return "CONTEXTUAL_RESEARCH";
  return "RESEARCH_QUESTION";
};

const memoryPolicyFor = (
  policy: ChatAgentPolicy,
): ConversationMemoryPolicy => ({
  ...defaultConversationMemoryPolicy,
  maxContextTokens: policy.maxContextTokens,
  summaryTokenBudget: Math.min(
    defaultConversationMemoryPolicy.summaryTokenBudget,
    policy.maxContextTokens - 1,
  ),
});

const safeArguments = (argumentsValue: unknown): JsonValue =>
  isJsonValue(argumentsValue) ? argumentsValue : null;

const failureMessage = (failureCode: ChatAgentFailureCode): string => {
  if (failureCode === "provider_timeout") {
    return "The SPECIES intelligence provider timed out. Your message remains stored and can be retried.";
  }
  if (failureCode === "provider_unavailable") {
    return "The SPECIES intelligence provider is unavailable. Your message remains stored and no research state was changed.";
  }
  if (failureCode === "malformed_provider_output") {
    return "The research analysis did not produce a usable response. Your message remains stored and no research state was changed.";
  }
  if (failureCode === "tool_call_limit_exceeded") {
    return "The bounded research tool-call limit was reached. No write or broker action was performed.";
  }
  if (failureCode === "agent_step_limit_exceeded") {
    return "The bounded agent-step limit was reached. No write or broker action was performed.";
  }
  return "The conversation context could not be built. Your message remains stored.";
};

const deterministicFallback = (
  toolResults: readonly AgentToolResult[],
): string => {
  const completed = toolResults.filter(({ status }) => status === "completed");
  const sources = completed.map(({ toolName }) => toolName).join(", ");
  return [
    "AI synthesis was unavailable, but the deterministic research evidence was loaded successfully.",
    "",
    `Evidence sources checked: ${sources || "none"}.`,
    "The application cannot safely provide a synthesized conclusion until the local AI provider responds.",
  ].join("\n");
};

export class RunChatAgentTurnUseCase {
  public constructor(
    private readonly appendMessage: AppendConversationMessageUseCase,
    private readonly summarizeConversation: SummarizeConversationUseCase,
    private readonly buildContext: BuildConversationContextUseCase,
    private readonly recordToolCall: RecordToolCallUseCase,
    private readonly updateToolCall: UpdateToolCallUseCase,
    private readonly toolRegistry: ToolRegistry,
    private readonly provider: ChatAgentProvider,
    private readonly tokenEstimator: TokenEstimator,
    private readonly activityStore: AgentActivityStore = new AgentActivityStore(),
  ) {}

  private async executeToolRequest(
    conversationId: string,
    sourceMessageId: string,
    request: AgentToolRequest,
    policy: ChatAgentPolicy,
    context: ChatAgentContext | undefined,
    turnId: string,
  ): Promise<{
    readonly result: AgentToolResult;
    readonly audit: ToolCallRecord | null;
  }> {
    this.activityStore.append(
      conversationId,
      activityEvent({
        kind: "tool_started",
        turnId,
        toolName: request.toolName,
      }),
    );
    let audit: ToolCallRecord | null = null;
    try {
      audit = await this.recordToolCall.execute({
        conversationId,
        toolName: request.toolName,
        arguments: safeArguments(request.arguments),
      });
    } catch {
      return {
        result: {
          toolCallId: request.toolCallId,
          auditRecordId: null,
          toolName: request.toolName,
          status: "failed",
          resultReference: null,
          compactData: null,
          errorCode: "unknown_tool",
        },
        audit: null,
      };
    }

    const tool = this.toolRegistry.find(request.toolName);
    if (tool === null) {
      const failedAudit = await this.updateToolCall.execute({
        toolCallId: audit.id,
        status: "failed",
        errorCode: "unknown_tool",
      });
      return {
        result: {
          toolCallId: request.toolCallId,
          auditRecordId: audit.id,
          toolName: request.toolName,
          status: "failed",
          resultReference: null,
          compactData: null,
          errorCode: "unknown_tool",
        },
        audit: failedAudit,
      };
    }

    if (tool.definition.classification === "broker") {
      const failedAudit = await this.updateToolCall.execute({
        toolCallId: audit.id,
        status: "failed",
        errorCode: "tool_execution_failed",
      });
      return {
        result: {
          toolCallId: request.toolCallId,
          auditRecordId: audit.id,
          toolName: request.toolName,
          status: "failed",
          resultReference: null,
          compactData: null,
          errorCode: "tool_execution_failed",
        },
        audit: failedAudit,
      };
    }

    await this.updateToolCall.execute({
      toolCallId: audit.id,
      status: "running",
    });
    try {
      const execution = await tool.execute(
        { conversationId, sourceMessageId, researchContext: context },
        request.arguments,
      );
      if (execution.status === "failed") {
        this.activityStore.append(
          conversationId,
          activityEvent({
            kind: "tool_failed",
            turnId,
            toolName: request.toolName,
            safeReason: "Evidence unavailable",
          }),
        );
        const failedAudit = await this.updateToolCall.execute({
          toolCallId: audit.id,
          status: "failed",
          errorCode: execution.errorCode,
        });
        return {
          result: {
            toolCallId: request.toolCallId,
            auditRecordId: audit.id,
            toolName: request.toolName,
            status: "failed",
            resultReference: null,
            compactData: null,
            errorCode: execution.errorCode,
          },
          audit: failedAudit,
        };
      }
      if (execution.status === "approval_required") {
        const resultReference = `approval:${execution.approvalRequestId}`;
        const compactData = {
          approvalRequestId: execution.approvalRequestId,
          humanReadableSummary: execution.humanReadableSummary,
        } as const;
        const completedAudit = await this.updateToolCall.execute({
          toolCallId: audit.id,
          status: "completed",
          resultReference,
          compactResultSnapshot: compactData,
        });
        return {
          result: {
            toolCallId: request.toolCallId,
            auditRecordId: audit.id,
            toolName: request.toolName,
            status: "approval_required",
            resultReference,
            compactData,
            errorCode: null,
            approvalRequestId: execution.approvalRequestId,
            humanReadableSummary: execution.humanReadableSummary,
          },
          audit: completedAudit,
        };
      }
      if (
        policy.requireApprovalForWrites &&
        tool.definition.classification === "write_domain"
      ) {
        const failedAudit = await this.updateToolCall.execute({
          toolCallId: audit.id,
          status: "failed",
          errorCode: "tool_execution_failed",
        });
        return {
          result: {
            toolCallId: request.toolCallId,
            auditRecordId: audit.id,
            toolName: request.toolName,
            status: "failed",
            resultReference: null,
            compactData: null,
            errorCode: "tool_execution_failed",
          },
          audit: failedAudit,
        };
      }
      if (
        this.tokenEstimator.estimate(JSON.stringify(execution.compactData)) >
        policy.toolResultTokenBudget
      ) {
        const failedAudit = await this.updateToolCall.execute({
          toolCallId: audit.id,
          status: "failed",
          errorCode: "tool_result_too_large",
        });
        return {
          result: {
            toolCallId: request.toolCallId,
            auditRecordId: audit.id,
            toolName: request.toolName,
            status: "failed",
            resultReference: execution.resultReference,
            compactData: null,
            errorCode: "tool_result_too_large",
          },
          audit: failedAudit,
        };
      }
      const completedAudit = await this.updateToolCall.execute({
        toolCallId: audit.id,
        status: "completed",
        resultReference: execution.resultReference,
        compactResultSnapshot: execution.compactData,
      });
      this.activityStore.append(
        conversationId,
        activityEvent({
          kind: "tool_completed",
          turnId,
          toolName: request.toolName,
          resultReference: execution.resultReference,
        }),
      );
      const categoryByTool: Readonly<Record<string, string>> = {
        getExperiment: "Experiment",
        getStrategyEvidence: "Performance",
        getEvaluationEvidence: "Benchmark",
        getValidationEvidence: "Validation",
        getFitnessEvidence: "Selection",
        getRegimeEvidence: "Regime robustness",
      };
      const category = categoryByTool[request.toolName];
      if (category !== undefined) {
        this.activityStore.append(
          conversationId,
          activityEvent({
            kind: "evidence_requirement_satisfied",
            turnId,
            category,
          }),
        );
      }
      return {
        result: {
          toolCallId: request.toolCallId,
          auditRecordId: audit.id,
          toolName: request.toolName,
          status: "completed",
          resultReference: execution.resultReference,
          compactData: execution.compactData,
          errorCode: null,
        },
        audit: completedAudit,
      };
    } catch {
      this.activityStore.append(
        conversationId,
        activityEvent({
          kind: "tool_failed",
          turnId,
          toolName: request.toolName,
          safeReason: "Tool execution failed",
        }),
      );
      const failedAudit = await this.updateToolCall.execute({
        toolCallId: audit.id,
        status: "failed",
        errorCode: "tool_execution_failed",
      });
      return {
        result: {
          toolCallId: request.toolCallId,
          auditRecordId: audit.id,
          toolName: request.toolName,
          status: "failed",
          resultReference: null,
          compactData: null,
          errorCode: "tool_execution_failed",
        },
        audit: failedAudit,
      };
    }
  }

  private async executeToolBatch(
    conversationId: string,
    sourceMessageId: string,
    requests: readonly AgentToolRequest[],
    policy: ChatAgentPolicy,
    context: ChatAgentContext | undefined,
    turnId: string,
  ): Promise<ToolExecutionBatch> {
    const executions = [];
    for (const request of requests) {
      executions.push(
        await this.executeToolRequest(
          conversationId,
          sourceMessageId,
          request,
          policy,
          context,
          turnId,
        ),
      );
    }
    return {
      results: executions.map(({ result }) => result),
      auditRecords: executions.flatMap(({ audit }) =>
        audit === null ? [] : [audit],
      ),
    };
  }

  private async complete(
    userMessage: ChatAgentTurnResult["userMessage"],
    content: string,
    toolCalls: readonly ToolCallRecord[],
    toolResults: readonly AgentToolResult[],
    failureCode: ChatAgentFailureCode | null,
    intent: ChatIntent = "RESEARCH_QUESTION",
    terminalStatus: ChatAgentTurnResult["status"] = failureCode === null
      ? "completed"
      : "failed",
  ): Promise<ChatAgentTurnResult> {
    const decisionTrace: DecisionTrace = {
      intent,
      toolsUsed: toolResults.map(({ toolName }) => toolName),
      evidenceReferences: toolResults.flatMap(({ resultReference, status }) =>
        status !== "failed" && resultReference !== null
          ? [resultReference]
          : [],
      ),
      conclusion: content.slice(0, 500),
    };
    const assistantMessage = await this.appendMessage.execute({
      conversationId: userMessage.conversationId,
      role: "assistant",
      content,
      metadata: {
        agentStatus: terminalStatus,
        failureCode,
        decisionTrace: {
          intent: decisionTrace.intent,
          toolsUsed: decisionTrace.toolsUsed,
          evidenceReferences: decisionTrace.evidenceReferences,
          conclusion: decisionTrace.conclusion,
        },
      },
    });
    return {
      status: terminalStatus,
      userMessage,
      assistantMessage,
      toolCalls,
      decisionTrace,
      failureCode,
    };
  }

  public async execute(
    input: RunChatAgentTurnInput,
  ): Promise<ChatAgentTurnResult> {
    validateChatAgentPolicy(input.policy);
    const intent = classifyChatIntent(input.userMessage, input.context);
    const turnId = input.turnId ?? `${input.conversationId}:${Date.now()}`;
    this.activityStore.append(
      input.conversationId,
      activityEvent({ kind: "request_received", turnId }),
    );
    this.activityStore.append(
      input.conversationId,
      activityEvent({ kind: "intent_classified", turnId, intent }),
    );
    if (!isGeneralCapabilityQuestion(input.userMessage)) {
      this.activityStore.append(
        input.conversationId,
        activityEvent({
          kind: "research_scope_resolved",
          turnId,
          categories: [
            "Experiment",
            "Provisional champion",
            "Performance",
            "Benchmark",
            "Validation",
            "Deployment eligibility",
          ],
        }),
      );
    }
    if (input.context !== undefined)
      this.activityStore.append(
        input.conversationId,
        activityEvent({
          kind: "context_resolved",
          turnId,
          contextKind: contextKind(input.context),
        }),
      );
    const userMessage = await this.appendMessage.execute({
      conversationId: input.conversationId,
      role: "user",
      content: input.userMessage,
      metadata: {
        agentTurnId: turnId,
        agentStatus: "working",
      },
    });
    const memoryPolicy = memoryPolicyFor(input.policy);
    try {
      await this.summarizeConversation.execute(
        input.conversationId,
        memoryPolicy,
      );
    } catch {
      // Summary generation is opportunistic; persisted history remains authoritative.
    }

    let context: ConversationContext;
    try {
      context = await this.buildContext.execute({
        conversationId: input.conversationId,
        currentMessage: userMessage,
        policy: memoryPolicy,
        domainEvidenceReferences:
          input.context === undefined ||
          isGeneralCapabilityQuestion(input.userMessage)
            ? []
            : [
                {
                  reference:
                    input.context.kind === "experiment"
                      ? `experiment:${input.context.experimentId}`
                      : input.context.kind === "run"
                        ? `run:${input.context.runId}`
                        : input.context.kind === "generation"
                          ? `generation:${input.context.runId}:${input.context.generationNumber}`
                          : input.context.kind === "paperDeployment"
                            ? `paperDeployment:${input.context.deploymentId}`
                            : `strategy:${input.context.strategyId}`,
                  description:
                    input.context.kind === "experiment"
                      ? "Explicit user-selected experiment context. Use this exact experiment ID for authoritative research evidence."
                      : "Explicit user-selected research context. Use these exact IDs for authoritative persisted evidence; never substitute latest data.",
                },
              ],
      });
    } catch {
      return this.complete(
        userMessage,
        failureMessage("context_build_failed"),
        [],
        [],
        "context_build_failed",
        intent,
      );
    }

    let continuationToken: string | null = null;
    const toolDefinitions = this.toolRegistry.definitionsFor(
      input.userMessage,
      input.context,
    );
    let priorToolResults: readonly AgentToolResult[] = [];
    const allToolResults: AgentToolResult[] = [];
    const allAuditRecords: ToolCallRecord[] = [];
    let totalToolCalls = 0;

    for (let step = 0; step < input.policy.maxAgentSteps; step += 1) {
      let providerResult;
      try {
        providerResult = await this.provider.respond({
          instructions: chatAgentInstructions,
          context,
          tools: toolDefinitions,
          priorToolResults,
          continuationToken,
        });
      } catch {
        providerResult = {
          status: "provider_failure" as const,
          code: "provider_unavailable" as const,
        };
      }
      if (providerResult.status === "provider_failure") {
        const hasAuthoritativeEvidence = allToolResults.some(
          ({ status }) => status === "completed",
        );
        if (hasAuthoritativeEvidence) {
          this.activityStore.append(
            input.conversationId,
            activityEvent({
              kind: "turn_partial",
              turnId,
            }),
          );
          return this.complete(
            userMessage,
            deterministicFallback(allToolResults),
            allAuditRecords,
            allToolResults,
            providerResult.code,
            intent,
            "partial",
          );
        }
        this.activityStore.append(
          input.conversationId,
          activityEvent({
            kind: "turn_failed",
            turnId,
            safeReason: "AI provider unavailable",
          }),
        );
        return this.complete(
          userMessage,
          failureMessage(providerResult.code),
          allAuditRecords,
          allToolResults,
          providerResult.code,
          intent,
        );
      }
      if (providerResult.status === "final_response") {
        this.activityStore.append(
          input.conversationId,
          activityEvent({ kind: "synthesis_started", turnId }),
        );
        this.activityStore.append(
          input.conversationId,
          activityEvent({ kind: "turn_completed", turnId }),
        );
        return this.complete(
          userMessage,
          providerResult.content,
          allAuditRecords,
          allToolResults,
          null,
          intent,
        );
      }
      if (
        providerResult.requests.length > input.policy.maxToolCallsPerStep ||
        totalToolCalls + providerResult.requests.length >
          input.policy.maxTotalToolCalls
      ) {
        return this.complete(
          userMessage,
          failureMessage("tool_call_limit_exceeded"),
          allAuditRecords,
          allToolResults,
          "tool_call_limit_exceeded",
          intent,
        );
      }
      const batch = await this.executeToolBatch(
        input.conversationId,
        userMessage.id,
        providerResult.requests,
        input.policy,
        input.context,
        turnId,
      );
      totalToolCalls += providerResult.requests.length;
      allToolResults.push(...batch.results);
      allAuditRecords.push(...batch.auditRecords);
      priorToolResults = batch.results;
      continuationToken = providerResult.continuationToken;
    }

    return this.complete(
      userMessage,
      failureMessage("agent_step_limit_exceeded"),
      allAuditRecords,
      allToolResults,
      "agent_step_limit_exceeded",
      intent,
    );
  }
}
