// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError } from "../domain/chat-errors";
import type { ApprovalRequest } from "../domain/approval-request";
import type { ArtifactRecord, ToolCallRecord } from "../domain/chat-model";
import type {
  ApprovalRequestRepository,
  ArtifactRepository,
  ConversationRepository,
  ToolCallRepository,
} from "./ports/chat-repositories";

export class ListToolCallsUseCase {
  public constructor(
    private readonly conversations: ConversationRepository,
    private readonly toolCalls: ToolCallRepository,
  ) {}

  public async execute(
    conversationId: string,
  ): Promise<readonly ToolCallRecord[]> {
    if ((await this.conversations.findById(conversationId)) === null)
      throw new ChatNotFoundError("Conversation not found.");
    return this.toolCalls.list(conversationId);
  }
}

export class ListApprovalRequestsUseCase {
  public constructor(
    private readonly conversations: ConversationRepository,
    private readonly approvals: ApprovalRequestRepository,
  ) {}
  public async execute(
    conversationId: string,
  ): Promise<readonly ApprovalRequest[]> {
    if ((await this.conversations.findById(conversationId)) === null)
      throw new ChatNotFoundError("Conversation not found.");
    return this.approvals.list(conversationId);
  }
}

export class GetApprovalRequestUseCase {
  public constructor(private readonly approvals: ApprovalRequestRepository) {}
  public async execute(approvalId: string): Promise<ApprovalRequest> {
    const approval = await this.approvals.findById(approvalId);
    if (approval === null)
      throw new ChatNotFoundError("Approval request not found.");
    return approval;
  }
}

export class ListArtifactsUseCase {
  public constructor(
    private readonly conversations: ConversationRepository,
    private readonly artifacts: ArtifactRepository,
  ) {}
  public async execute(
    conversationId: string,
  ): Promise<readonly ArtifactRecord[]> {
    if ((await this.conversations.findById(conversationId)) === null)
      throw new ChatNotFoundError("Conversation not found.");
    return this.artifacts.list(conversationId);
  }
}

export class GetArtifactUseCase {
  public constructor(private readonly artifacts: ArtifactRepository) {}
  public async execute(artifactId: string): Promise<ArtifactRecord> {
    const artifact = await this.artifacts.findById(artifactId);
    if (artifact === null) throw new ChatNotFoundError("Artifact not found.");
    return artifact;
  }
}
