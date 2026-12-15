// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type { HistoricalMessageMatch } from "../domain/chat-model";
import type {
  ConversationRepository,
  MessageRepository,
} from "./ports/chat-repositories";

export interface SearchConversationHistoryInput {
  readonly conversationId: string;
  readonly query: string;
  readonly limit: number;
}

export class SearchConversationHistoryUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
  ) {}

  public async execute(
    input: SearchConversationHistoryInput,
  ): Promise<readonly HistoricalMessageMatch[]> {
    const query = input.query.trim();
    if (query.length < 2 || query.length > 200) {
      throw new ChatValidationError(
        "History search query must contain between 2 and 200 characters.",
      );
    }
    if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50) {
      throw new ChatValidationError(
        "History search limit must be between 1 and 50.",
      );
    }
    if (
      (await this.conversationRepository.findById(input.conversationId)) ===
      null
    ) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    return this.messageRepository.search(
      input.conversationId,
      query,
      input.limit,
    );
  }
}
