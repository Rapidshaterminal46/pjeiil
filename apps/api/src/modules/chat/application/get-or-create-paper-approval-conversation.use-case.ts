// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { Conversation } from "../domain/chat-model";
import type { ConversationRepository } from "./ports/chat-repositories";

export interface GetOrCreatePaperApprovalConversationInput {
  readonly deploymentId: string;
  readonly strategyId: string;
  readonly symbol: string;
}

const PAPER_DEPLOYMENT_REFERENCE_PREFIX = "paper-deployment:";

export class GetOrCreatePaperApprovalConversationUseCase {
  public constructor(
    private readonly conversationRepository: ConversationRepository,
  ) {}

  public execute(
    input: GetOrCreatePaperApprovalConversationInput,
  ): Promise<Conversation> {
    const reference = `${PAPER_DEPLOYMENT_REFERENCE_PREFIX}${input.deploymentId}`;

    const strategyReference = input.strategyId.slice(0, 8);

    return this.conversationRepository.getOrCreateByActiveExperimentReference({
      title: `Paper approval · ${input.symbol} · ${strategyReference}`,
      activeExperimentReference: reference,
    });
  }
}
