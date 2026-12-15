// free signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type {
  JsonValue,
  ToolCallRecord,
  ToolCallStatus,
} from "../domain/chat-model";
import type { ToolCallRepository } from "./ports/chat-repositories";

export interface UpdateToolCallInput {
  readonly toolCallId: string;
  readonly status: ToolCallStatus;
  readonly resultReference?: string;
  readonly compactResultSnapshot?: JsonValue;
  readonly errorCode?: string;
}

const allowedTransitions: Readonly<
  Record<ToolCallStatus, readonly ToolCallStatus[]>
> = {
  requested: ["running", "failed", "cancelled"],
  running: ["completed", "failed", "cancelled"],
  completed: [],
  failed: [],
  cancelled: [],
};

export class UpdateToolCallUseCase {
  public constructor(private readonly toolCallRepository: ToolCallRepository) {}

  public async execute(input: UpdateToolCallInput): Promise<ToolCallRecord> {
    const existing = await this.toolCallRepository.findById(input.toolCallId);
    if (existing === null) throw new ChatNotFoundError("Tool call not found.");
    if (!allowedTransitions[existing.status].includes(input.status)) {
      throw new ChatValidationError("Tool call status transition is invalid.");
    }
    if (input.status === "completed" && !input.resultReference) {
      throw new ChatValidationError(
        "Completed tool calls require a result reference.",
      );
    }
    const updated = await this.toolCallRepository.update(input.toolCallId, {
      status: input.status,
      resultReference: input.resultReference ?? null,
      compactResultSnapshot: input.compactResultSnapshot ?? null,
      errorCode: input.errorCode ?? null,
    });
    if (updated === null) throw new ChatNotFoundError("Tool call not found.");
    return updated;
  }
}
