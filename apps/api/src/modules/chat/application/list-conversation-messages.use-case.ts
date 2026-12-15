import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type {
  ConversationRepository,
  MessagePage,
  MessageRepository,
} from "./ports/chat-repositories";

export interface ListConversationMessagesInput {
  readonly conversationId: string;
  readonly beforeSequence?: number;
  readonly limit?: number;
}

export class ListConversationMessagesUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
  ) {}

  public async execute(
    input: ListConversationMessagesInput,
  ): Promise<MessagePage> {
    const limit = input.limit ?? 50;
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new ChatValidationError(
        "Message page limit must be between 1 and 100.",
      );
    }
    if (
      input.beforeSequence !== undefined &&
      (!Number.isInteger(input.beforeSequence) || input.beforeSequence < 1)
    ) {
      throw new ChatValidationError(
        "beforeSequence must be a positive integer.",
      );
    }
    if (
      (await this.conversationRepository.findById(input.conversationId)) ===
      null
    ) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    return this.messageRepository.listBefore(
      input.conversationId,
      input.beforeSequence ?? null,
      limit,
    );
  }
}
