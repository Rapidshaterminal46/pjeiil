// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { ChatNotFoundError, ChatValidationError } from "../domain/chat-errors";
import type { ApprovalRequest } from "../domain/approval-request";
import type { ApprovalRequestRepository } from "./ports/chat-repositories";

const resolve = async (
  repository: ApprovalRequestRepository,
  approvalId: string,
  status: "approved" | "rejected",
  resolutionMessage: string | null,
): Promise<ApprovalRequest> => {
  const current = await repository.findById(approvalId);
  if (current === null)
    throw new ChatNotFoundError("Approval request not found.");
  if (current.status === status) return current;
  if (current.status !== "pending") {
    throw new ChatValidationError(
      `Approval request is already ${current.status}.`,
    );
  }
  if (current.expiresAt !== null && current.expiresAt.getTime() <= Date.now()) {
    throw new ChatValidationError("Approval request has expired.");
  }
  const resolved = await repository.resolve(approvalId, {
    status,
    resolutionMessage,
  });
  if (resolved === null)
    throw new ChatNotFoundError("Approval request not found.");
  return resolved;
};

export class ApproveActionRequestUseCase {
  public constructor(private readonly repository: ApprovalRequestRepository) {}
  public execute(approvalId: string): Promise<ApprovalRequest> {
    return resolve(this.repository, approvalId, "approved", null);
  }
}

export class RejectActionRequestUseCase {
  public constructor(private readonly repository: ApprovalRequestRepository) {}
  public execute(
    approvalId: string,
    reason?: string,
  ): Promise<ApprovalRequest> {
    const resolutionMessage = reason?.trim() || null;
    if (resolutionMessage !== null && resolutionMessage.length > 500) {
      throw new ChatValidationError("Rejection reason is too long.");
    }
    return resolve(this.repository, approvalId, "rejected", resolutionMessage);
  }
}
