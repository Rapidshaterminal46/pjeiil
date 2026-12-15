// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { httpRequest } from '@/api';
import { decodeJsonEvidence, decodeQualification, decodeStrategyDetail } from './contracts';
import type { JsonValue } from '@/api';
import type { QualificationEvidenceResponse, StrategyDetailResponse } from './contracts';

export const getStrategy = (
  strategyId: string,
  signal?: AbortSignal,
): Promise<StrategyDetailResponse> =>
  httpRequest(
    `research/strategies/${encodeURIComponent(strategyId)}`,
    decodeStrategyDetail,
    signal === undefined ? {} : { signal },
  );

export const getStrategyValidation = (
  strategyId: string,
  signal?: AbortSignal,
): Promise<QualificationEvidenceResponse> =>
  httpRequest(
    `research/strategies/${encodeURIComponent(strategyId)}/validation`,
    decodeQualification,
    signal === undefined ? {} : { signal },
  );

export const getStrategyRegimes = (
  strategyId: string,
  signal?: AbortSignal,
): Promise<QualificationEvidenceResponse> =>
  httpRequest(
    `research/strategies/${encodeURIComponent(strategyId)}/regimes`,
    decodeQualification,
    signal === undefined ? {} : { signal },
  );

export const getRunChampion = (
  experimentId: string,
  runId: string,
  signal?: AbortSignal,
): Promise<QualificationEvidenceResponse> =>
  httpRequest(
    `experiments/${encodeURIComponent(experimentId)}/runs/${encodeURIComponent(runId)}/champion`,
    decodeQualification,
    signal === undefined ? {} : { signal },
  );

export const decodeResearchEvidence = (value: unknown): JsonValue => decodeJsonEvidence(value);
