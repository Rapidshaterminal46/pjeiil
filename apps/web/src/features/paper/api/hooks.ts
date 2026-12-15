// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approvalKeys, paperKeys } from '@/query';
import {
  activatePaperDeployment,
  createPaperDeploymentFromResearch,
  executeApprovedPaperAction,
  getPaperAccount,
  getPaperActivity,
  getPaperBrokerStatus,
  getPaperDeployment,
  getPaperDeploymentAudits,
  getPaperPositions,
  listPaperDeployments,
  reconcilePaperOrder,
  runPaperDeploymentCycle,
} from './paperApi';

export const usePaperBrokerStatus = () =>
  useQuery({
    queryKey: paperKeys.brokerStatus(),
    queryFn: ({ signal }) => getPaperBrokerStatus(signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
export const usePaperAccount = () =>
  useQuery({
    queryKey: paperKeys.account(),
    queryFn: ({ signal }) => getPaperAccount(signal),
    staleTime: 4_000,
    refetchInterval: 5_000,
  });

export const usePaperPositions = () =>
  useQuery({
    queryKey: paperKeys.positions(),
    queryFn: ({ signal }) => getPaperPositions(signal),
    staleTime: 4_000,
    refetchInterval: 5_000,
  });
export const usePaperDeployments = () =>
  useQuery({
    queryKey: paperKeys.deployments(),
    queryFn: ({ signal }) => listPaperDeployments(signal),
  });
export const useDeployQualifiedStrategy = () => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (strategyId: string) => createPaperDeploymentFromResearch(strategyId),

    onSuccess: (deployment) =>
      Promise.all([
        client.invalidateQueries({
          queryKey: paperKeys.deployments(),
        }),
        client.invalidateQueries({
          queryKey: paperKeys.deployment(deployment.id),
        }),
      ]),
  });
};
export const useActivatePaperDeployment = (deploymentId: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: () => activatePaperDeployment(deploymentId),

    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({
          queryKey: paperKeys.deployments(),
        }),
        client.invalidateQueries({
          queryKey: paperKeys.deployment(deploymentId),
        }),
      ]),
  });
};
export const usePaperDeployment = (deploymentId: string | undefined) =>
  useQuery({
    queryKey: paperKeys.deployment(deploymentId ?? ''),
    queryFn: ({ signal }) => getPaperDeployment(deploymentId ?? '', signal),
    enabled: deploymentId !== undefined,
  });
export const usePaperDeploymentAudits = (deploymentId: string | undefined) =>
  useQuery({
    queryKey: paperKeys.audits(deploymentId ?? ''),
    queryFn: ({ signal }) => getPaperDeploymentAudits(deploymentId ?? '', signal),
    enabled: deploymentId !== undefined,
  });
export const useRunPaperDeploymentCycle = (deploymentId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (approvalConversationId?: string) =>
      runPaperDeploymentCycle(deploymentId, approvalConversationId),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: paperKeys.deployment(deploymentId) }),
        client.invalidateQueries({ queryKey: paperKeys.audits(deploymentId) }),
        client.invalidateQueries({ queryKey: approvalKeys.all }),
      ]),
  });
};
export const useExecuteApprovedPaperAction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (approvalId: string) => executeApprovedPaperAction(approvalId),
    onSuccess: (_runtime, approvalId) =>
      Promise.all([
        client.invalidateQueries({ queryKey: approvalKeys.detail(approvalId) }),
        client.invalidateQueries({ queryKey: paperKeys.all }),
      ]),
  });
};
export const useReconcilePaperOrder = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (orderAuditId: string) => reconcilePaperOrder(orderAuditId),
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: paperKeys.all,
      }),
  });
};
export const usePaperActivity = () =>
  useQuery({
    queryKey: paperKeys.activity(),
    queryFn: ({ signal }) => getPaperActivity(signal),
    staleTime: 4_000,
    refetchInterval: 5_000,
  });
