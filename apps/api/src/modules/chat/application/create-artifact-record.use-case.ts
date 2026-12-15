// free signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type {
  ArtifactRecord,
  ArtifactType,
  JsonValue,
} from "../domain/chat-model";
import type {
  ArtifactRepository,
  ConversationRepository,
  MessageRepository,
} from "./ports/chat-repositories";

export interface CreateArtifactInput {
  readonly artifactGroupId?: string;
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly type: ArtifactType;
  readonly title: string;
  readonly contentReference: string;
  readonly content?: JsonValue;
  readonly metadata?: JsonValue;
}

export class CreateArtifactRecordUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
    private readonly messageRepository: MessageRepository,
    private readonly artifactRepository: ArtifactRepository,
  ) {}

  public async execute(input: CreateArtifactInput): Promise<ArtifactRecord> {
    if (input.title.trim() === "" || input.title.length > 200) {
      throw new ChatValidationError("Artifact title is invalid.");
    }
    if (
      input.contentReference.trim() === "" ||
      input.contentReference.length > 500
    ) {
      throw new ChatValidationError("Artifact content reference is invalid.");
    }
    const [conversation, sourceMessage] = await Promise.all([
      this.conversationRepository.findById(input.conversationId),
      this.messageRepository.findById(input.sourceMessageId),
    ]);
    if (
      conversation === null ||
      sourceMessage === null ||
      sourceMessage.conversationId !== input.conversationId
    ) {
      throw new ChatNotFoundError(
        "Artifact conversation or source message not found.",
      );
    }
    return this.artifactRepository.createNextVersion({
      artifactGroupId: input.artifactGroupId ?? null,
      conversationId: input.conversationId,
      sourceMessageId: input.sourceMessageId,
      type: input.type,
      title: input.title,
      contentReference: input.contentReference,
      content: input.content ?? {},
      metadata: input.metadata ?? null,
    });
  }
}
