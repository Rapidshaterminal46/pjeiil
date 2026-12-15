// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { httpRequest } from '@/api';
import {
  decodeAudits,
  decodeBrokerStatus,
  decodeDeployment,
  decodeDeployments,
  decodePaperAccount,
  decodePaperActivity,
  decodePositions,
  decodeReconciliation,
  decodeRuntime,
  PaperBrokerActivityResponse,
} from './contracts';
import type {
  PaperAccountResponse,
  PaperBrokerStatusResponse,
  PaperDeploymentAuditsResponse,
  PaperDeploymentResponse,
  PaperPositionResponse,
  PaperReconciliationResponse,
  PaperRuntimeResponse,
} from './contracts';

export const getPaperBrokerStatus = (signal?: AbortSignal): Promise<PaperBrokerStatusResponse> =>
  httpRequest('paper/broker/status', decodeBrokerStatus, signal === undefined ? {} : { signal });

export const getPaperAccount = (signal?: AbortSignal): Promise<PaperAccountResponse> =>
  httpRequest('paper/account', decodePaperAccount, signal === undefined ? {} : { signal });

export const getPaperPositions = (
  signal?: AbortSignal,
): Promise<readonly PaperPositionResponse[]> =>
  httpRequest('paper/positions', decodePositions, signal === undefined ? {} : { signal });

export const listPaperDeployments = (
  signal?: AbortSignal,
): Promise<readonly PaperDeploymentResponse[]> =>
  httpRequest('paper/deployments', decodeDeployments, signal === undefined ? {} : { signal });

export const createPaperDeploymentFromResearch = (
  strategyId: string,
): Promise<PaperDeploymentResponse> =>
  httpRequest(
    `paper/deployments/from-research/${encodeURIComponent(strategyId)}`,
    decodeDeployment,
    {
      method: 'POST',
    },
  );

export const activatePaperDeployment = (deploymentId: string): Promise<PaperDeploymentResponse> =>
  httpRequest(`paper/deployments/${encodeURIComponent(deploymentId)}/activate`, decodeDeployment, {
    method: 'POST',
  });

export const getPaperDeployment = (
  deploymentId: string,
  signal?: AbortSignal,
): Promise<PaperDeploymentResponse> =>
  httpRequest(
    `paper/deployments/${encodeURIComponent(deploymentId)}`,
    decodeDeployment,
    signal === undefined ? {} : { signal },
  );

export const getPaperDeploymentAudits = (
  deploymentId: string,
  signal?: AbortSignal,
): Promise<PaperDeploymentAuditsResponse> =>
  httpRequest(
    `paper/deployments/${encodeURIComponent(deploymentId)}/audits`,
    decodeAudits,
    signal === undefined ? {} : { signal },
  );

export const runPaperDeploymentCycle = (
  deploymentId: string,
  approvalConversationId?: string,
): Promise<PaperRuntimeResponse> =>
  httpRequest(`paper/deployments/${encodeURIComponent(deploymentId)}/run-cycle`, decodeRuntime, {
    method: 'POST',
    body: approvalConversationId === undefined ? {} : { approvalConversationId },
  });

export const executeApprovedPaperAction = (approvalId: string): Promise<PaperRuntimeResponse> =>
  httpRequest(
    `paper/deployments/approvals/${encodeURIComponent(approvalId)}/execute`,
    decodeRuntime,
    { method: 'POST' },
  );

export const reconcilePaperOrder = (orderAuditId: string): Promise<PaperReconciliationResponse> =>
  httpRequest(
    `paper/deployments/orders/${encodeURIComponent(orderAuditId)}/reconcile`,
    decodeReconciliation,
    { method: 'POST' },
  );

export const getPaperActivity = (signal?: AbortSignal): Promise<PaperBrokerActivityResponse> =>
  httpRequest('paper/activity', decodePaperActivity, signal === undefined ? {} : { signal });
