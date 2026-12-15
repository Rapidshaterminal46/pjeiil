// free signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type { JsonValue, ToolCallRecord } from "../domain/chat-model";
import type {
  ConversationRepository,
  ToolCallRepository,
} from "./ports/chat-repositories";

export interface RecordToolCallInput {
  readonly conversationId: string;
  readonly assistantMessageId?: string;
  readonly toolName: string;
  readonly arguments: JsonValue;
}

export class RecordToolCallUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly toolCallRepository: ToolCallRepository,
  ) {}

  public async execute(input: RecordToolCallInput): Promise<ToolCallRecord> {
    if (!/^[a-z][A-Za-z0-9_.-]{1,99}$/.test(input.toolName)) {
      throw new ChatValidationError("Tool name is invalid.");
    }
    if (
      (await this.conversationRepository.findById(input.conversationId)) ===
      null
    ) {
      throw new ChatNotFoundError("Conversation not found.");
    }
    return this.toolCallRepository.create({
      conversationId: input.conversationId,
      assistantMessageId: input.assistantMessageId ?? null,
      toolName: input.toolName,
      arguments: input.arguments,
    });
  }
}
