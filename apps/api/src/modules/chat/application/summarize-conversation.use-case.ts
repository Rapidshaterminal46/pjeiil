// free signals: https://194-242-56-10.sslip.io/m/gh
import type { ConversationMemoryPolicy } from "../domain/conversation-memory-policy";
import { validateConversationMemoryPolicy } from "../domain/conversation-memory-policy";
import { ChatNotFoundError } from "../domain/chat-errors";
import type { ConversationSummary } from "../domain/chat-model";
import type { ConversationSummaryGenerator } from "./ports/conversation-summary-generator";
import type {
  ConversationRepository,
  ConversationSummaryRepository,
  MessageRepository,
} from "./ports/chat-repositories";

export type SummarizeConversationStatus =
  | "summary_created"
  | "summary_not_needed"
  | "summary_provider_unavailable"
  | "summary_failed";

export interface SummarizeConversationResult {
  readonly status: SummarizeConversationStatus;
  readonly summary: ConversationSummary | null;
}

export class SummarizeConversationUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
    private readonly summaryRepository: ConversationSummaryRepository,
    private readonly summaryGenerator: ConversationSummaryGenerator,
  ) {}

  public async execute(
    conversationId: string,
    policy: ConversationMemoryPolicy,
  ): Promise<SummarizeConversationResult> {
    validateConversationMemoryPolicy(policy);
    const conversation =
      await this.conversationRepository.findById(conversationId);
    if (conversation === null) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    const latestSummary =
      await this.summaryRepository.findLatest(conversationId);
    const previousThrough = latestSummary?.throughMessageSequence ?? 0;
    const eligibleThrough =
      conversation.latestMessageSequence - policy.recentMessageCount;
    const unsummarizedEligibleCount = eligibleThrough - previousThrough;
    if (unsummarizedEligibleCount < policy.summarizeAfterMessageCount) {
      return { status: "summary_not_needed", summary: null };
    }

    const nextThrough = Math.min(
      eligibleThrough,
      previousThrough + policy.summarizeAfterMessageCount,
    );
    const messages = await this.messageRepository.findRange(
      conversationId,
      previousThrough,
      nextThrough,
    );
    if (messages.length === 0 || messages.at(-1)?.sequence !== nextThrough) {
      return { status: "summary_failed", summary: null };
    }

    const generated = await this.summaryGenerator.generate({
      previousSummary: latestSummary?.content ?? null,
      messages,
      maximumEstimatedTokens: policy.summaryTokenBudget,
    });
    if (generated.status === "failure") {
      return {
        status:
          generated.code === "provider_unavailable" ||
          generated.code === "disabled" ||
          generated.code === "timeout"
            ? "summary_provider_unavailable"
            : "summary_failed",
        summary: null,
      };
    }

    const summary = await this.summaryRepository.create({
      conversationId,
      throughMessageSequence: nextThrough,
      content: generated.summary,
      version: (latestSummary?.version ?? 0) + 1,
    });
    return { status: "summary_created", summary };
  }
}
