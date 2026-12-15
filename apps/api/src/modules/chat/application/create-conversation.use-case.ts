// free signals: https://194-242-56-10.sslip.io/m/gh
import type { ConversationRepository } from "./ports/chat-repositories";
import type { Conversation } from "../domain/chat-model";
import { ChatValidationError } from "../domain/chat-errors";

const PAPER_DEPLOYMENT_REFERENCE_PREFIX = "paper-deployment:";

export interface CreateConversationInput {
  readonly title?: string;
  readonly activeExperimentReference?: string;
}

export class CreateConversationUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
  ) {}

  public execute(input: CreateConversationInput): Promise<Conversation> {
    const title = input.title?.trim() || "New conversation";
    if (title.length > 120) {
      throw new ChatValidationError("Conversation title is too long.");
    }
    const activeExperimentReference =
      input.activeExperimentReference?.trim() || null;

    if (
      activeExperimentReference?.startsWith(PAPER_DEPLOYMENT_REFERENCE_PREFIX)
    ) {
      throw new ChatValidationError(
        "Paper deployment references are reserved for the execution workflow.",
      );
    }
    if (
      activeExperimentReference !== null &&
      activeExperimentReference.length > 200
    ) {
      throw new ChatValidationError("Active experiment reference is too long.");
    }
    return this.conversationRepository.create({
      title,
      activeExperimentReference,
    });
  }
}
