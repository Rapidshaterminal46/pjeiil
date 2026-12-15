// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { httpRequest } from '@/api';
import { decodeApproval, decodeApprovals } from './contracts';
import type { ApprovalRequestResponse } from './contracts';

export const listApprovals = (
  conversationId: string,
  signal?: AbortSignal,
): Promise<readonly ApprovalRequestResponse[]> =>
  httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}/approvals`,
    decodeApprovals,
    signal === undefined ? {} : { signal },
  );
export const getApproval = (
  approvalId: string,
  signal?: AbortSignal,
): Promise<ApprovalRequestResponse> =>
  httpRequest(
    `chat/approvals/${encodeURIComponent(approvalId)}`,
    decodeApproval,
    signal === undefined ? {} : { signal },
  );
export const approveRequest = (approvalId: string): Promise<ApprovalRequestResponse> =>
  httpRequest(`chat/approvals/${encodeURIComponent(approvalId)}/approve`, decodeApproval, {
    method: 'POST',
  });
export const rejectRequest = (
  approvalId: string,
  reason?: string,
): Promise<ApprovalRequestResponse> =>
  httpRequest(`chat/approvals/${encodeURIComponent(approvalId)}/reject`, decodeApproval, {
    method: 'POST',
    body: reason === undefined ? {} : { reason },
  });
