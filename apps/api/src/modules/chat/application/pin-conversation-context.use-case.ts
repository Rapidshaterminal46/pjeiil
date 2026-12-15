import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type { PinnedConversationContext } from "../domain/chat-model";
import type {
  ConversationRepository,
  PinnedContextRepository,
} from "./ports/chat-repositories";

export interface PinConversationContextInput {
  readonly conversationId: string;
  readonly label: string;
  readonly content: string;
}

export class PinConversationContextUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly pinnedContextRepository: PinnedContextRepository,
  ) {}

  public async execute(
    input: PinConversationContextInput,
  ): Promise<PinnedConversationContext> {
    if (input.label.trim() === "" || input.label.length > 120) {
      throw new ChatValidationError("Pinned context label is invalid.");
    }
    if (input.content.trim() === "" || input.content.length > 2_000) {
      throw new ChatValidationError("Pinned context content is invalid.");
    }
    if (
      (await this.conversationRepository.findById(input.conversationId)) ===
      null
    ) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    return this.pinnedContextRepository.create({
      conversationId: input.conversationId,
      label: input.label,
      content: input.content,
    });
  }
}
