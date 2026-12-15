// free signals: https://194-242-56-10.sslip.io/m/gh
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type {
  DecisionTrace,
  Conversation,
  ConversationMessage,
  ConversationMessageRole,
  JsonValue,
  ArtifactRecord,
  ToolCallRecord,
} from "../../domain/chat-model";
import type { ApprovalRequest } from "../../domain/approval-request";
import type { ChatAgentTurnResult } from "../../domain/chat-agent";
import type { MessagePage } from "../../application/ports/chat-repositories";

export class ConversationResponseDto {
  @ApiProperty({ format: "uuid" })
  public id!: string;

  @ApiProperty()
  public title!: string;

  @ApiPropertyOptional({ nullable: true })
  public activeExperimentReference!: string | null;

  @ApiProperty({ type: String, format: "date-time" })
  public createdAt!: string;

  @ApiProperty({ type: String, format: "date-time" })
  public updatedAt!: string;

  @ApiPropertyOptional({ type: String, format: "date-time", nullable: true })
  public archivedAt!: string | null;

  @ApiProperty({ minimum: 0 })
  public latestMessageSequence!: number;
}

export class ConversationMessageResponseDto {
  @ApiProperty({ format: "uuid" })
  public id!: string;

  @ApiProperty({ format: "uuid" })
  public conversationId!: string;

  @ApiProperty({ minimum: 1 })
  public sequence!: number;

  @ApiProperty({ enum: ["user", "assistant", "system"] })
  public role!: ConversationMessageRole;

  @ApiProperty()
  public content!: string;

  @ApiPropertyOptional({ type: Object, nullable: true })
  public metadata!: JsonValue | null;

  @ApiProperty({ type: String, format: "date-time" })
  public createdAt!: string;
}

export class ConversationMessagePageResponseDto {
  @ApiProperty({ type: () => ConversationMessageResponseDto, isArray: true })
  public messages!: ConversationMessageResponseDto[];

  @ApiPropertyOptional({ nullable: true, minimum: 1 })
  public nextBeforeSequence!: number | null;
}

export class AgentToolCallResponseDto {
  @ApiProperty({ format: "uuid" })
  public id!: string;

  @ApiProperty({ example: "searchConversationHistory" })
  public toolName!: string;

  @ApiProperty({
    enum: ["requested", "running", "completed", "failed", "cancelled"],
  })
  public status!: string;

  @ApiProperty({ nullable: true, example: "conversation:abc:history-search" })
  public resultReference!: string | null;

  @ApiProperty({ nullable: true, example: null })
  public errorCode!: string | null;

  @ApiProperty({ type: String, format: "date-time" })
  public startedAt!: string;

  @ApiPropertyOptional({ type: String, format: "date-time", nullable: true })
  public completedAt!: string | null;
}

export class DecisionTraceResponseDto implements DecisionTrace {
  @ApiProperty({ example: "research_chat" })
  public intent!: string;

  @ApiProperty({ type: String, isArray: true })
  public toolsUsed!: readonly string[];

  @ApiProperty({ type: String, isArray: true })
  public evidenceReferences!: readonly string[];

  @ApiProperty({
    example: "The response used persisted conversation evidence.",
  })
  public conclusion!: string;
}

export class ChatAgentTurnResponseDto {
  @ApiProperty({ enum: ["completed", "partial", "failed"] })
  public status!: "completed" | "partial" | "failed";

  @ApiProperty({ type: ConversationMessageResponseDto })
  public assistantMessage!: ConversationMessageResponseDto;

  @ApiProperty({ type: AgentToolCallResponseDto, isArray: true })
  public toolCalls!: readonly AgentToolCallResponseDto[];

  @ApiProperty({ type: DecisionTraceResponseDto })
  public decisionTrace!: DecisionTraceResponseDto;

  @ApiProperty({ nullable: true, example: null })
  public failureCode!: string | null;
}

export class ArtifactResponseDto {
  @ApiProperty({ format: "uuid" }) public id!: string;
  @ApiProperty({ format: "uuid" }) public artifactGroupId!: string;
  @ApiProperty({ format: "uuid" }) public conversationId!: string;
  @ApiProperty({ format: "uuid" }) public sourceMessageId!: string;
  @ApiProperty({
    enum: [
      "research_report",
      "comparison_report",
      "conversation_summary_export",
    ],
  })
  public type!: string;
  @ApiProperty() public title!: string;
  @ApiProperty({ minimum: 1 }) public version!: number;
  @ApiProperty() public contentReference!: string;
  @ApiProperty({ type: Object }) public content!: JsonValue;
  @ApiPropertyOptional({ type: Object, nullable: true })
  public metadata!: JsonValue | null;
  @ApiProperty({ type: String, format: "date-time" }) public createdAt!: string;
}

export class ApprovalRequestResponseDto {
  @ApiProperty({ format: "uuid" }) public id!: string;
  @ApiProperty({ format: "uuid" }) public conversationId!: string;
  @ApiPropertyOptional({ format: "uuid", nullable: true })
  public sourceMessageId!: string | null;
  @ApiPropertyOptional({ format: "uuid", nullable: true }) public toolCallId!:
    string | null;
  @ApiProperty({ enum: ["write_domain", "broker"] }) public actionType!: string;
  @ApiProperty({
    enum: ["updateResearchConfiguration", "submitPaperOrder"],
  })
  public toolName!: string;
  @ApiProperty({ type: Object }) public validatedArguments!: JsonValue;
  @ApiProperty() public humanReadableSummary!: string;
  @ApiProperty({
    enum: ["pending", "approved", "rejected", "expired", "cancelled"],
  })
  public status!: string;
  @ApiProperty() public requestedByAgent!: boolean;
  @ApiProperty({ type: String, format: "date-time" }) public createdAt!: string;
  @ApiPropertyOptional({ type: String, format: "date-time", nullable: true })
  public resolvedAt!: string | null;
  @ApiPropertyOptional({ nullable: true }) public resolutionMessage!:
    string | null;
  @ApiPropertyOptional({ type: String, format: "date-time", nullable: true })
  public expiresAt!: string | null;
}

export const toConversationResponseDto = (
  conversation: Conversation,
): ConversationResponseDto => ({
  id: conversation.id,
  title: conversation.title,
  activeExperimentReference: conversation.activeExperimentReference,
  createdAt: conversation.createdAt.toISOString(),
  updatedAt: conversation.updatedAt.toISOString(),
  archivedAt: conversation.archivedAt?.toISOString() ?? null,
  latestMessageSequence: conversation.latestMessageSequence,
});

export const toConversationMessageResponseDto = (
  message: ConversationMessage,
): ConversationMessageResponseDto => ({
  id: message.id,
  conversationId: message.conversationId,
  sequence: message.sequence,
  role: message.role,
  content: message.content,
  metadata: message.metadata,
  createdAt: message.createdAt.toISOString(),
});

export const toConversationMessagePageResponseDto = (
  page: MessagePage,
): ConversationMessagePageResponseDto => ({
  messages: page.messages.map(toConversationMessageResponseDto),
  nextBeforeSequence: page.nextBeforeSequence,
});

export const toChatAgentTurnResponseDto = (
  result: ChatAgentTurnResult,
): ChatAgentTurnResponseDto => ({
  status: result.status,
  assistantMessage: toConversationMessageResponseDto(result.assistantMessage),
  toolCalls: result.toolCalls.map(toAgentToolCallResponseDto),
  decisionTrace: result.decisionTrace,
  failureCode: result.failureCode,
});

export const toAgentToolCallResponseDto = (
  toolCall: ToolCallRecord,
): AgentToolCallResponseDto => ({
  id: toolCall.id,
  toolName: toolCall.toolName,
  status: toolCall.status,
  resultReference: toolCall.resultReference,
  errorCode: toolCall.errorCode,
  startedAt: toolCall.startedAt.toISOString(),
  completedAt: toolCall.completedAt?.toISOString() ?? null,
});

export const toArtifactResponseDto = (
  artifact: ArtifactRecord,
): ArtifactResponseDto => ({
  id: artifact.id,
  artifactGroupId: artifact.artifactGroupId,
  conversationId: artifact.conversationId,
  sourceMessageId: artifact.sourceMessageId,
  type: artifact.type,
  title: artifact.title,
  version: artifact.version,
  contentReference: artifact.contentReference,
  content: artifact.content,
  metadata: artifact.metadata,
  createdAt: artifact.createdAt.toISOString(),
});

export const toApprovalResponseDto = (
  approval: ApprovalRequest,
): ApprovalRequestResponseDto => ({
  id: approval.id,
  conversationId: approval.conversationId,
  sourceMessageId: approval.sourceMessageId,
  toolCallId: approval.toolCallId,
  actionType: approval.actionType,
  toolName: approval.toolName,
  validatedArguments: approval.validatedArguments,
  humanReadableSummary: approval.humanReadableSummary,
  status: approval.status,
  requestedByAgent: approval.requestedByAgent,
  createdAt: approval.createdAt.toISOString(),
  resolvedAt: approval.resolvedAt?.toISOString() ?? null,
  resolutionMessage: approval.resolutionMessage,
  expiresAt: approval.expiresAt?.toISOString() ?? null,
});
