// free signals: https://194-242-56-10.sslip.io/m/gh
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approvalKeys, paperKeys } from '@/query';
import { approveRequest, getApproval, listApprovals, rejectRequest } from './approvalsApi';

const invalidateApprovalState = (
  client: ReturnType<typeof useQueryClient>,
  conversationId: string,
  approvalId: string,
) =>
  Promise.all([
    client.invalidateQueries({ queryKey: approvalKeys.detail(approvalId) }),
    client.invalidateQueries({ queryKey: approvalKeys.list(conversationId) }),
    client.invalidateQueries({ queryKey: paperKeys.deployments() }),
  ]);

export const useApprovals = (conversationId: string | undefined) =>
  useQuery({
    queryKey: approvalKeys.list(conversationId ?? ''),
    queryFn: ({ signal }) => listApprovals(conversationId ?? '', signal),
    enabled: conversationId !== undefined,
  });
export const useApproval = (approvalId: string | undefined) =>
  useQuery({
    queryKey: approvalKeys.detail(approvalId ?? ''),
    queryFn: ({ signal }) => getApproval(approvalId ?? '', signal),
    enabled: approvalId !== undefined,
  });
export const useApproveRequest = (conversationId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (approvalId: string) => approveRequest(approvalId),
    onSuccess: (approval) => invalidateApprovalState(client, conversationId, approval.id),
  });
};
export const useRejectRequest = (conversationId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      approvalId,
      reason,
    }: {
      readonly approvalId: string;
      readonly reason?: string;
    }) => rejectRequest(approvalId, reason),
    onSuccess: (approval) => invalidateApprovalState(client, conversationId, approval.id),
  });
};
