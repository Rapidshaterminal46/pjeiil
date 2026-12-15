// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError } from "../domain/chat-errors";
import type { Conversation } from "../domain/chat-model";
import type { ConversationRepository } from "./ports/chat-repositories";

export class GetConversationUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
  ) {}

  public async execute(conversationId: string): Promise<Conversation> {
    const conversation =
      await this.conversationRepository.findById(conversationId);
    if (conversation === null) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    return conversation;
  }
}
