import type {
  ConversationContext,
  DomainEvidenceReference,
} from "../domain/conversation-context";
import type { ConversationMemoryPolicy } from "../domain/conversation-memory-policy";
import { validateConversationMemoryPolicy } from "../domain/conversation-memory-policy";
import type {
  ConversationMemorySummary,
  ConversationMessage,
  PinnedConversationContext,
} from "../domain/chat-model";
import type {
  ConversationSummaryRepository,
  MessageRepository,
  PinnedContextRepository,
} from "./ports/chat-repositories";
import type { TokenEstimator } from "./ports/token-estimator";

export interface BuildConversationContextInput {
  readonly conversationId: string;
  readonly currentMessage: ConversationMessage;
  readonly policy: ConversationMemoryPolicy;
  readonly relevantHistoricalMessages?: readonly ConversationMessage[];
  readonly additionalPinnedContext?: readonly PinnedConversationContext[];
  readonly domainEvidenceReferences?: readonly DomainEvidenceReference[];
}

interface MutableContextParts {
  summary: ConversationMemorySummary | null;
  pinnedContext: PinnedConversationContext[];
  relevantHistoricalMessages: ConversationMessage[];
  recentMessages: ConversationMessage[];
  domainEvidenceReferences: DomainEvidenceReference[];
}

export class BuildConversationContextUseCase {
  public constructor(
    private readonly messageRepository: MessageRepository,
    private readonly summaryRepository: ConversationSummaryRepository,
    private readonly pinnedContextRepository: PinnedContextRepository,
    private readonly tokenEstimator: TokenEstimator,
  ) {}

  private estimate(
    parts: MutableContextParts,
    currentMessage: ConversationMessage,
  ): number {
    const texts = [
      currentMessage.content,
      ...(parts.summary === null ? [] : [JSON.stringify(parts.summary)]),
      ...parts.domainEvidenceReferences.map(
        ({ reference, description }) => `${reference} ${description}`,
      ),
      ...parts.pinnedContext.map(({ label, content }) => `${label} ${content}`),
      ...parts.relevantHistoricalMessages.map(({ content }) => content),
      ...parts.recentMessages.map(({ content }) => content),
    ];
    return texts.reduce(
      (total, text) => total + this.tokenEstimator.estimate(text),
      0,
    );
  }

  private enforceBudget(
    parts: MutableContextParts,
    currentMessage: ConversationMessage,
    maximumTokens: number,
  ): number {
    let estimatedTokens = this.estimate(parts, currentMessage);
    while (estimatedTokens > maximumTokens) {
      if (parts.relevantHistoricalMessages.length > 0) {
        parts.relevantHistoricalMessages.pop();
      } else if (parts.recentMessages.length > 0) {
        parts.recentMessages.shift();
      } else if (parts.summary !== null) {
        parts.summary = null;
      } else if (parts.pinnedContext.length > 0) {
        parts.pinnedContext.pop();
      } else if (parts.domainEvidenceReferences.length > 0) {
        parts.domainEvidenceReferences.pop();
      } else {
        break;
      }
      estimatedTokens = this.estimate(parts, currentMessage);
    }
    return estimatedTokens;
  }

  public async execute(
    input: BuildConversationContextInput,
  ): Promise<ConversationContext> {
    validateConversationMemoryPolicy(input.policy);
    const [latestSummary, recentMessages, storedPinnedContext] =
      await Promise.all([
        this.summaryRepository.findLatest(input.conversationId),
        this.messageRepository.listRecent(
          input.conversationId,
          input.policy.recentMessageCount,
        ),
        this.pinnedContextRepository.list(input.conversationId),
      ]);
    const recent = recentMessages.filter(
      (message) =>
        message.id !== input.currentMessage.id &&
        message.sequence !== input.currentMessage.sequence &&
        message.sequence > (latestSummary?.throughMessageSequence ?? 0),
    );
    const recentIds = new Set(recent.map(({ id }) => id));
    const relevant = (input.relevantHistoricalMessages ?? [])
      .filter(
        (message) =>
          message.id !== input.currentMessage.id && !recentIds.has(message.id),
      )
      .slice(0, input.policy.historicalSearchLimit);
    const pinnedById = new Map<string, PinnedConversationContext>();
    [...storedPinnedContext, ...(input.additionalPinnedContext ?? [])].forEach(
      (entry) => pinnedById.set(entry.id, entry),
    );
    const parts: MutableContextParts = {
      summary: latestSummary?.content ?? null,
      pinnedContext: [...pinnedById.values()],
      relevantHistoricalMessages: [...relevant],
      recentMessages: [...recent],
      domainEvidenceReferences: [...(input.domainEvidenceReferences ?? [])],
    };
    const estimatedTokens = this.enforceBudget(
      parts,
      input.currentMessage,
      input.policy.maxContextTokens,
    );
    return {
      summary: parts.summary,
      summaryThroughMessageSequence:
        parts.summary === null
          ? null
          : (latestSummary?.throughMessageSequence ?? null),
      domainEvidenceReferences: parts.domainEvidenceReferences,
      pinnedContext: parts.pinnedContext,
      relevantHistoricalMessages: parts.relevantHistoricalMessages,
      recentMessages: parts.recentMessages,
      currentMessage: input.currentMessage,
      estimatedTokens,
    };
  }
}
