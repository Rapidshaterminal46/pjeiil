// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ConversationMemorySummary,
  ConversationMessage,
  PinnedConversationContext,
} from "./chat-model";

export interface DomainEvidenceReference {
  readonly reference: string;
  readonly description: string;
}

export interface ConversationContext {
  readonly summary: ConversationMemorySummary | null;
  readonly summaryThroughMessageSequence: number | null;
  readonly domainEvidenceReferences: readonly DomainEvidenceReference[];
  readonly pinnedContext: readonly PinnedConversationContext[];
  readonly relevantHistoricalMessages: readonly ConversationMessage[];
  readonly recentMessages: readonly ConversationMessage[];
  readonly currentMessage: ConversationMessage;
  readonly estimatedTokens: number;
}
