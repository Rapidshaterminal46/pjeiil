// free signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError } from "../../src/modules/chat/domain/chat-errors";
import type {
  ArtifactRecord,
  Conversation,
  ConversationMessage,
  ConversationSummary,
  HistoricalMessageMatch,
  PinnedConversationContext,
  ToolCallRecord,
} from "../../src/modules/chat/domain/chat-model";
import type { ApprovalRequest } from "../../src/modules/chat/domain/approval-request";
import { cloneJsonValue } from "../../src/modules/chat/domain/approval-request";
import type {
  AppendMessageRecordInput,
  ArtifactRepository,
  ConversationRepository,
  ConversationSummaryRepository,
  CreateArtifactRecordInput,
  CreateConversationRecordInput,
  CreateConversationSummaryRecordInput,
  CreatePinnedContextRecordInput,
  CreateToolCallRecordInput,
  MessagePage,
  MessageRepository,
  PinnedContextRepository,
  ToolCallRepository,
  UpdateToolCallRecordInput,
  ApprovalRequestRepository,
  CreateApprovalRequestRecordInput,
  ResolveApprovalRequestRecordInput,
  GetOrCreateConversationByReferenceInput,
} from "../../src/modules/chat/application/ports/chat-repositories";

const baseTime = Date.parse("2026-01-01T00:00:00.000Z");

export class InMemoryChatStore {
  public readonly conversations: Conversation[] = [];
  public readonly messages: ConversationMessage[] = [];
  public readonly summaries: ConversationSummary[] = [];
  public readonly pinnedContext: PinnedConversationContext[] = [];
  public readonly toolCalls: ToolCallRecord[] = [];
  public readonly artifacts: ArtifactRecord[] = [];
  public readonly approvals: ApprovalRequest[] = [];
  private nextIdentity = 1;

  public readonly conversationRepository: ConversationRepository = {
    create: (input) => this.createConversation(input),

    findById: (identity) => this.findConversation(identity),

    findByActiveExperimentReference: (activeExperimentReference) =>
      this.findConversationByActiveExperimentReference(
        activeExperimentReference,
      ),

    getOrCreateByActiveExperimentReference: (input) =>
      this.getOrCreateConversationByActiveExperimentReference(input),

    list: (includeArchived) => this.listConversations(includeArchived),

    archive: (identity) => this.archiveConversation(identity),
  };

  public readonly messageRepository: MessageRepository = {
    appendAtomic: (input) => this.appendMessage(input),
    findById: (identity) => this.findMessage(identity),
    listBefore: (conversationId, beforeSequence, limit) =>
      this.listMessagesBefore(conversationId, beforeSequence, limit),
    listRecent: (conversationId, limit) =>
      this.listRecentMessages(conversationId, limit),
    findRange: (conversationId, afterSequence, throughSequence) =>
      this.findMessageRange(conversationId, afterSequence, throughSequence),
    search: (conversationId, query, limit) =>
      this.searchMessages(conversationId, query, limit),
  };

  public readonly summaryRepository: ConversationSummaryRepository = {
    findLatest: (conversationId) => this.findLatestSummary(conversationId),
    create: (input) => this.createSummary(input),
    list: (conversationId) =>
      Promise.resolve(
        this.summaries.filter(
          (summary) => summary.conversationId === conversationId,
        ),
      ),
  };

  public readonly pinnedContextRepository: PinnedContextRepository = {
    create: (input) => this.createPinnedContext(input),
    list: (conversationId) =>
      Promise.resolve(
        this.pinnedContext.filter(
          (entry) => entry.conversationId === conversationId,
        ),
      ),
  };

  public readonly toolCallRepository: ToolCallRepository = {
    create: (input) => this.createToolCall(input),
    findById: (identity) => this.findToolCall(identity),
    update: (identity, input) => this.updateToolCall(identity, input),
    list: (conversationId) =>
      Promise.resolve(
        this.toolCalls.filter(
          (toolCall) => toolCall.conversationId === conversationId,
        ),
      ),
  };

  public readonly artifactRepository: ArtifactRepository = {
    createNextVersion: (input) => this.createArtifact(input),
    findById: (identity) =>
      Promise.resolve(this.artifacts.find(({ id }) => id === identity) ?? null),
    findLatestByGroup: (artifactGroupId) =>
      Promise.resolve(
        this.artifacts
          .filter((artifact) => artifact.artifactGroupId === artifactGroupId)
          .sort((left, right) => right.version - left.version)[0] ?? null,
      ),
    list: (conversationId) =>
      Promise.resolve(
        this.artifacts.filter(
          (artifact) => artifact.conversationId === conversationId,
        ),
      ),
  };

  public readonly approvalRepository: ApprovalRequestRepository = {
    create: (input) => this.createApproval(input),
    findById: (identity) =>
      Promise.resolve(this.approvals.find(({ id }) => id === identity) ?? null),
    list: (conversationId) =>
      Promise.resolve(
        this.approvals.filter(
          (approval) => approval.conversationId === conversationId,
        ),
      ),
    resolve: (identity, input) => this.resolveApproval(identity, input),
  };

  private id(prefix: string): string {
    const identity = `${prefix}-${String(this.nextIdentity).padStart(4, "0")}`;
    this.nextIdentity += 1;
    return identity;
  }

  private time(): Date {
    return new Date(baseTime + this.nextIdentity * 1_000);
  }

  private createConversation(
    input: CreateConversationRecordInput,
  ): Promise<Conversation> {
    const now = this.time();
    const conversation: Conversation = {
      id: this.id("conversation"),
      ...input,
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
      latestMessageSequence: 0,
    };
    this.conversations.push(conversation);
    return Promise.resolve(conversation);
  }

  private findConversation(identity: string): Promise<Conversation | null> {
    return Promise.resolve(
      this.conversations.find(({ id }) => id === identity) ?? null,
    );
  }

  private findConversationByActiveExperimentReference(
    activeExperimentReference: string,
  ): Promise<Conversation | null> {
    const conversation =
      this.conversations.find(
        (candidate) =>
          candidate.activeExperimentReference === activeExperimentReference &&
          candidate.archivedAt === null,
      ) ?? null;

    return Promise.resolve(conversation);
  }

  private getOrCreateConversationByActiveExperimentReference(
    input: GetOrCreateConversationByReferenceInput,
  ): Promise<Conversation> {
    const existing = this.conversations.find(
      (candidate) =>
        candidate.activeExperimentReference ===
          input.activeExperimentReference && candidate.archivedAt === null,
    );

    if (existing !== undefined) {
      return Promise.resolve(existing);
    }

    return this.createConversation({
      title: input.title,
      activeExperimentReference: input.activeExperimentReference,
    });
  }

  private listConversations(
    includeArchived: boolean,
  ): Promise<readonly Conversation[]> {
    return Promise.resolve(
      this.conversations.filter(
        ({ archivedAt }) => includeArchived || archivedAt === null,
      ),
    );
  }

  private archiveConversation(identity: string): Promise<Conversation | null> {
    const index = this.conversations.findIndex(({ id }) => id === identity);
    const current = this.conversations[index];
    if (current === undefined) return Promise.resolve(null);
    const archived = {
      ...current,
      archivedAt: this.time(),
      updatedAt: this.time(),
    };
    this.conversations[index] = archived;
    return Promise.resolve(archived);
  }

  private appendMessage(
    input: AppendMessageRecordInput,
  ): Promise<ConversationMessage> {
    const index = this.conversations.findIndex(
      ({ id }) => id === input.conversationId,
    );
    const conversation = this.conversations[index];
    if (conversation === undefined) {
      return Promise.reject(new ChatNotFoundError("Conversation not found."));
    }
    const sequence = conversation.latestMessageSequence + 1;
    const message: ConversationMessage = {
      id: this.id("message"),
      conversationId: input.conversationId,
      sequence,
      role: input.role,
      content: input.content,
      metadata: input.metadata,
      createdAt: this.time(),
    };
    this.conversations[index] = {
      ...conversation,
      latestMessageSequence: sequence,
      updatedAt: message.createdAt,
    };
    this.messages.push(message);
    return Promise.resolve(message);
  }

  private findMessage(identity: string): Promise<ConversationMessage | null> {
    return Promise.resolve(
      this.messages.find(({ id }) => id === identity) ?? null,
    );
  }

  private listMessagesBefore(
    conversationId: string,
    beforeSequence: number | null,
    limit: number,
  ): Promise<MessagePage> {
    const matching = this.messages
      .filter(
        (message) =>
          message.conversationId === conversationId &&
          (beforeSequence === null || message.sequence < beforeSequence),
      )
      .sort((left, right) => right.sequence - left.sequence);
    const page = matching.slice(0, limit).reverse();
    return Promise.resolve({
      messages: page,
      nextBeforeSequence:
        matching.length > limit ? (page[0]?.sequence ?? null) : null,
    });
  }

  private listRecentMessages(
    conversationId: string,
    limit: number,
  ): Promise<readonly ConversationMessage[]> {
    return Promise.resolve(
      this.messages
        .filter((message) => message.conversationId === conversationId)
        .slice(-limit),
    );
  }

  private findMessageRange(
    conversationId: string,
    afterSequence: number,
    throughSequence: number,
  ): Promise<readonly ConversationMessage[]> {
    return Promise.resolve(
      this.messages.filter(
        (message) =>
          message.conversationId === conversationId &&
          message.sequence > afterSequence &&
          message.sequence <= throughSequence,
      ),
    );
  }

  private searchMessages(
    conversationId: string,
    query: string,
    limit: number,
  ): Promise<readonly HistoricalMessageMatch[]> {
    const normalizedTerms = query
      .toLocaleLowerCase()
      .split(/\s+/)
      .filter((term) => term.length > 0);
    return Promise.resolve(
      this.messages
        .filter(
          (message) =>
            message.conversationId === conversationId &&
            normalizedTerms.every((term) =>
              message.content.toLocaleLowerCase().includes(term),
            ),
        )
        .sort((left, right) => right.sequence - left.sequence)
        .slice(0, limit)
        .map(({ id, sequence, role, content, createdAt }) => ({
          messageId: id,
          sequence,
          role,
          content,
          createdAt,
        })),
    );
  }

  private findLatestSummary(
    conversationId: string,
  ): Promise<ConversationSummary | null> {
    return Promise.resolve(
      this.summaries
        .filter((summary) => summary.conversationId === conversationId)
        .sort(
          (left, right) =>
            right.throughMessageSequence - left.throughMessageSequence,
        )[0] ?? null,
    );
  }

  private createSummary(
    input: CreateConversationSummaryRecordInput,
  ): Promise<ConversationSummary> {
    const summary: ConversationSummary = {
      id: this.id("summary"),
      ...input,
      createdAt: this.time(),
    };
    this.summaries.push(summary);
    return Promise.resolve(summary);
  }

  private createPinnedContext(
    input: CreatePinnedContextRecordInput,
  ): Promise<PinnedConversationContext> {
    const pinned: PinnedConversationContext = {
      id: this.id("pin"),
      ...input,
      createdAt: this.time(),
    };
    this.pinnedContext.push(pinned);
    return Promise.resolve(pinned);
  }

  private createToolCall(
    input: CreateToolCallRecordInput,
  ): Promise<ToolCallRecord> {
    const toolCall: ToolCallRecord = {
      id: this.id("tool"),
      ...input,
      resultReference: null,
      compactResultSnapshot: null,
      status: "requested",
      errorCode: null,
      startedAt: this.time(),
      completedAt: null,
    };
    this.toolCalls.push(toolCall);
    return Promise.resolve(toolCall);
  }

  private findToolCall(identity: string): Promise<ToolCallRecord | null> {
    return Promise.resolve(
      this.toolCalls.find(({ id }) => id === identity) ?? null,
    );
  }

  private updateToolCall(
    identity: string,
    input: UpdateToolCallRecordInput,
  ): Promise<ToolCallRecord | null> {
    const index = this.toolCalls.findIndex(({ id }) => id === identity);
    const current = this.toolCalls[index];
    if (current === undefined) return Promise.resolve(null);
    const updated: ToolCallRecord = {
      ...current,
      status: input.status,
      resultReference: input.resultReference ?? current.resultReference,
      compactResultSnapshot:
        input.compactResultSnapshot ?? current.compactResultSnapshot,
      errorCode: input.errorCode ?? current.errorCode,
      completedAt: ["completed", "failed", "cancelled"].includes(input.status)
        ? this.time()
        : null,
    };
    this.toolCalls[index] = updated;
    return Promise.resolve(updated);
  }

  private createArtifact(
    input: CreateArtifactRecordInput,
  ): Promise<ArtifactRecord> {
    const id = this.id("artifact");
    const artifactGroupId = input.artifactGroupId ?? id;
    const artifact: ArtifactRecord = {
      id,
      artifactGroupId,
      conversationId: input.conversationId,
      sourceMessageId: input.sourceMessageId,
      type: input.type,
      title: input.title,
      version:
        Math.max(
          0,
          ...this.artifacts
            .filter((entry) => entry.artifactGroupId === artifactGroupId)
            .map(({ version }) => version),
        ) + 1,
      contentReference: input.contentReference ?? `artifact:${id}`,
      content: cloneJsonValue(input.content),
      metadata: input.metadata === null ? null : cloneJsonValue(input.metadata),
      createdAt: this.time(),
    };
    this.artifacts.push(artifact);
    return Promise.resolve(artifact);
  }

  private createApproval(
    input: CreateApprovalRequestRecordInput,
  ): Promise<ApprovalRequest> {
    const approval: ApprovalRequest = {
      id: this.id("approval"),
      ...input,
      validatedArguments: cloneJsonValue(input.validatedArguments),
      status: "pending",
      createdAt: this.time(),
      resolvedAt: null,
      resolutionMessage: null,
    };
    this.approvals.push(approval);
    return Promise.resolve({
      ...approval,
      validatedArguments: cloneJsonValue(approval.validatedArguments),
    });
  }

  private resolveApproval(
    identity: string,
    input: ResolveApprovalRequestRecordInput,
  ): Promise<ApprovalRequest | null> {
    const index = this.approvals.findIndex(({ id }) => id === identity);
    const current = this.approvals[index];
    if (current === undefined) return Promise.resolve(null);
    if (current.status !== "pending") return Promise.resolve(current);
    const resolved: ApprovalRequest = {
      ...current,
      status: input.status,
      resolutionMessage: input.resolutionMessage,
      resolvedAt: this.time(),
    };
    this.approvals[index] = resolved;
    return Promise.resolve(resolved);
  }
}
