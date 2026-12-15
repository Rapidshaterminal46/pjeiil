// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ArtifactRecord,
  ArtifactType,
  Conversation,
  ConversationMemorySummary,
  ConversationMessage,
  ConversationMessageRole,
  ConversationSummary,
  HistoricalMessageMatch,
  JsonValue,
  PinnedConversationContext,
  ToolCallRecord,
  ToolCallStatus,
} from "../../domain/chat-model";
import type {
  ApprovalActionType,
  ApprovalRequest,
  ApprovalRequestStatus,
  ApprovalToolName,
} from "../../domain/approval-request";

export interface CreateConversationRecordInput {
  readonly title: string;
  readonly activeExperimentReference: string | null;
}

export interface GetOrCreateConversationByReferenceInput {
  readonly title: string;
  readonly activeExperimentReference: string;
}

export interface ConversationRepository {
  create(input: CreateConversationRecordInput): Promise<Conversation>;

  findById(conversationId: string): Promise<Conversation | null>;

  findByActiveExperimentReference(
    activeExperimentReference: string,
  ): Promise<Conversation | null>;

  getOrCreateByActiveExperimentReference(
    input: GetOrCreateConversationByReferenceInput,
  ): Promise<Conversation>;

  list(includeArchived: boolean): Promise<readonly Conversation[]>;

  archive(conversationId: string): Promise<Conversation | null>;
}

export interface AppendMessageRecordInput {
  readonly conversationId: string;
  readonly role: ConversationMessageRole;
  readonly content: string;
  readonly metadata: JsonValue | null;
}

export interface MessagePage {
  readonly messages: readonly ConversationMessage[];
  readonly nextBeforeSequence: number | null;
}

export interface MessageRepository {
  appendAtomic(input: AppendMessageRecordInput): Promise<ConversationMessage>;
  findById(messageId: string): Promise<ConversationMessage | null>;
  listBefore(
    conversationId: string,
    beforeSequence: number | null,
    limit: number,
  ): Promise<MessagePage>;
  listRecent(
    conversationId: string,
    limit: number,
  ): Promise<readonly ConversationMessage[]>;
  findRange(
    conversationId: string,
    afterSequence: number,
    throughSequence: number,
  ): Promise<readonly ConversationMessage[]>;
  search(
    conversationId: string,
    query: string,
    limit: number,
  ): Promise<readonly HistoricalMessageMatch[]>;
}

export interface CreateConversationSummaryRecordInput {
  readonly conversationId: string;
  readonly throughMessageSequence: number;
  readonly content: ConversationMemorySummary;
  readonly version: number;
}

export interface ConversationSummaryRepository {
  findLatest(conversationId: string): Promise<ConversationSummary | null>;
  create(
    input: CreateConversationSummaryRecordInput,
  ): Promise<ConversationSummary>;
  list(conversationId: string): Promise<readonly ConversationSummary[]>;
}

export interface CreatePinnedContextRecordInput {
  readonly conversationId: string;
  readonly label: string;
  readonly content: string;
}

export interface PinnedContextRepository {
  create(
    input: CreatePinnedContextRecordInput,
  ): Promise<PinnedConversationContext>;
  list(conversationId: string): Promise<readonly PinnedConversationContext[]>;
}

export interface CreateToolCallRecordInput {
  readonly conversationId: string;
  readonly assistantMessageId: string | null;
  readonly toolName: string;
  readonly arguments: JsonValue;
}

export interface UpdateToolCallRecordInput {
  readonly status: ToolCallStatus;
  readonly resultReference?: string | null;
  readonly compactResultSnapshot?: JsonValue | null;
  readonly errorCode?: string | null;
}

export interface ToolCallRepository {
  create(input: CreateToolCallRecordInput): Promise<ToolCallRecord>;
  findById(toolCallId: string): Promise<ToolCallRecord | null>;
  update(
    toolCallId: string,
    input: UpdateToolCallRecordInput,
  ): Promise<ToolCallRecord | null>;
  list(conversationId: string): Promise<readonly ToolCallRecord[]>;
}

export interface CreateArtifactRecordInput {
  readonly artifactGroupId: string | null;
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly type: ArtifactType;
  readonly title: string;
  readonly contentReference: string | null;
  readonly content: JsonValue;
  readonly metadata: JsonValue | null;
}

export interface ArtifactRepository {
  createNextVersion(input: CreateArtifactRecordInput): Promise<ArtifactRecord>;
  findById(artifactId: string): Promise<ArtifactRecord | null>;
  findLatestByGroup(artifactGroupId: string): Promise<ArtifactRecord | null>;
  list(conversationId: string): Promise<readonly ArtifactRecord[]>;
}

export interface CreateApprovalRequestRecordInput {
  readonly conversationId: string;
  readonly sourceMessageId: string | null;
  readonly toolCallId: string | null;
  readonly actionType: ApprovalActionType;
  readonly toolName: ApprovalToolName;
  readonly validatedArguments: JsonValue;
  readonly humanReadableSummary: string;
  readonly requestedByAgent: boolean;
  readonly expiresAt: Date | null;
}

export interface ResolveApprovalRequestRecordInput {
  readonly status: Extract<ApprovalRequestStatus, "approved" | "rejected">;
  readonly resolutionMessage: string | null;
}

export interface ApprovalRequestRepository {
  create(input: CreateApprovalRequestRecordInput): Promise<ApprovalRequest>;
  findById(approvalId: string): Promise<ApprovalRequest | null>;
  list(conversationId: string): Promise<readonly ApprovalRequest[]>;
  resolve(
    approvalId: string,
    input: ResolveApprovalRequestRecordInput,
  ): Promise<ApprovalRequest | null>;
}
