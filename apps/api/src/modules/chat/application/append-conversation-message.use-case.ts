// free signals: https://194-242-56-10.sslip.io/m/gh
import { ChatValidationError } from "../domain/chat-errors";
import type {
  ConversationMessage,
  ConversationMessageRole,
  JsonValue,
} from "../domain/chat-model";
import type { MessageRepository } from "./ports/chat-repositories";

const maximumMessageLength = 20_000;

export interface AppendConversationMessageInput {
  readonly conversationId: string;
  readonly role: ConversationMessageRole;
  readonly content: string;
  readonly metadata?: JsonValue;
}

export class AppendConversationMessageUseCase {
  public constructor(private readonly messageRepository: MessageRepository) {}

  public execute(
    input: AppendConversationMessageInput,
  ): Promise<ConversationMessage> {
    if (input.content.trim() === "") {
      throw new ChatValidationError("Message content must not be blank.");
    }
    if (input.content.length > maximumMessageLength) {
      throw new ChatValidationError("Message content is too long.");
    }
    return this.messageRepository.appendAtomic({
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      metadata: input.metadata ?? null,
    });
  }
}
