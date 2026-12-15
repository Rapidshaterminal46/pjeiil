import type {
  AgentToolDefinition,
  AgentToolErrorCode,
  ChatAgentContext,
} from "../../domain/chat-agent";
import type { JsonValue } from "../../domain/chat-model";

export interface AgentToolExecutionContext {
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly researchContext?: ChatAgentContext;
}

export interface AgentToolExecutionSuccess {
  readonly status: "completed";
  readonly resultReference: string;
  readonly compactData: JsonValue;
}

export interface AgentToolExecutionFailure {
  readonly status: "failed";
  readonly errorCode: AgentToolErrorCode;
}

export interface AgentToolApprovalRequired {
  readonly status: "approval_required";
  readonly approvalRequestId: string;
  readonly humanReadableSummary: string;
}

export type AgentToolExecutionResult =
  | AgentToolExecutionSuccess
  | AgentToolExecutionFailure
  | AgentToolApprovalRequired;

export interface RegisteredAgentTool {
  readonly definition: AgentToolDefinition;
  execute(
    context: AgentToolExecutionContext,
    argumentsValue: unknown,
  ): Promise<AgentToolExecutionResult>;
}
