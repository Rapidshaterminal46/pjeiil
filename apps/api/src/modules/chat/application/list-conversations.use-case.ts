// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { Conversation } from "../domain/chat-model";
import type { ConversationRepository } from "./ports/chat-repositories";

export class ListConversationsUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
  ) {}

  public execute(includeArchived = false): Promise<readonly Conversation[]> {
    return this.conversationRepository.list(includeArchived);
  }
}
