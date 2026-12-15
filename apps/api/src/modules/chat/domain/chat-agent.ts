import type { ConversationContext } from "./conversation-context";
import type {
  ConversationMessage,
  DecisionTrace,
  JsonValue,
  ToolCallRecord,
} from "./chat-model";

export type AgentToolName =
  | "getExperiment"
  | "getStrategyEvidence"
  | "getEvaluationEvidence"
  | "getFitnessEvidence"
  | "getGenerationEvidence"
  | "getLineageEvidence"
  | "getValidationEvidence"
  | "getRegimeEvidence"
  | "compareStrategies"
  | "searchConversationHistory"
  | "getConversationSummary"
  | "generateResearchReport"
  | "proposeValidatedMutation"
  | "generateStrategyHypotheses";

export type AgentToolClassification =
  "read" | "proposal" | "write_artifact" | "write_domain" | "broker";

export interface AgentToolDefinition {
  readonly name: AgentToolName;
  readonly description: string;
  readonly inputSchema: { readonly [key: string]: JsonValue };
  readonly classification: AgentToolClassification;
  readonly requiresApproval: boolean;
}

export interface AgentToolRequest {
  readonly toolCallId: string;
  readonly toolName: string;
  readonly arguments: unknown;
}

export type ChatAgentContext =
  | { readonly kind: "experiment"; readonly experimentId: string }
  | {
      readonly kind: "run";
      readonly experimentId: string;
      readonly runId: string;
    }
  | {
      readonly kind: "generation";
      readonly experimentId: string;
      readonly runId: string;
      readonly generationNumber: number;
    }
  | { readonly kind: "strategy"; readonly strategyId: string }
  | { readonly kind: "lineage"; readonly strategyId: string }
  | {
      readonly kind: "paperDeployment";
      readonly deploymentId: string;
      readonly strategyId: string;
      readonly symbol: string;
    };

export type AgentToolErrorCode =
  | "unknown_tool"
  | "invalid_tool_arguments"
  | "tool_execution_failed"
  | "tool_result_too_large";

export interface AgentToolResult {
  readonly toolCallId: string;
  readonly auditRecordId: string | null;
  readonly toolName: string;
  readonly status: "completed" | "failed" | "approval_required";
  readonly resultReference: string | null;
  readonly compactData: JsonValue | null;
  readonly errorCode: AgentToolErrorCode | null;
  readonly approvalRequestId?: string;
  readonly humanReadableSummary?: string;
}

export interface ChatAgentProviderInput {
  readonly instructions: string;
  readonly context: ConversationContext;
  readonly tools: readonly AgentToolDefinition[];
  readonly priorToolResults: readonly AgentToolResult[];
  readonly continuationToken: string | null;
}

export type ChatAgentProviderFailureCode =
  | "provider_unavailable"
  | "provider_timeout"
  | "malformed_provider_output"
  | "capability_unsupported";

export interface ChatAgentFinalResponse {
  readonly status: "final_response";
  readonly content: string;
  readonly continuationToken: string | null;
}

export interface ChatAgentToolRequestsResponse {
  readonly status: "tool_requests";
  readonly requests: readonly AgentToolRequest[];
  readonly continuationToken: string;
}

export interface ChatAgentProviderFailure {
  readonly status: "provider_failure";
  readonly code: ChatAgentProviderFailureCode;
}

export type ChatAgentProviderResult =
  | ChatAgentFinalResponse
  | ChatAgentToolRequestsResponse
  | ChatAgentProviderFailure;

export interface ChatAgentProvider {
  respond(input: ChatAgentProviderInput): Promise<ChatAgentProviderResult>;
}

export type ChatAgentFailureCode =
  | ChatAgentProviderFailureCode
  | "agent_step_limit_exceeded"
  | "tool_call_limit_exceeded"
  | "context_build_failed";

export interface ChatAgentTurnResult {
  readonly status: "completed" | "partial" | "failed";
  readonly userMessage: ConversationMessage;
  readonly assistantMessage: ConversationMessage;
  readonly toolCalls: readonly ToolCallRecord[];
  readonly decisionTrace: DecisionTrace;
  readonly failureCode: ChatAgentFailureCode | null;
}
