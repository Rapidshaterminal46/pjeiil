import { httpRequest } from '@/api';
import {
  decodeExperimentDetail,
  decodeExperimentList,
  decodeExperimentSummary,
  decodeResearchRun,
} from './contracts';
import type {
  CreateExperimentRequest,
  ExperimentDetailResponse,
  ExperimentListFilters,
  ExperimentListResponse,
  ExperimentSummaryResponse,
  ResearchRunResponse,
  RunExperimentRequest,
} from './contracts';

const toSearch = (filters: ExperimentListFilters): string => {
  const search = new URLSearchParams();
  if (filters.offset !== undefined) search.set('offset', String(filters.offset));
  if (filters.limit !== undefined) search.set('limit', String(filters.limit));
  if (filters.status !== undefined) search.set('status', filters.status);
  if (filters.symbol !== undefined) search.set('symbol', filters.symbol);
  const query = search.toString();
  return query.length === 0 ? '' : `?${query}`;
};

export const listExperiments = (
  filters: ExperimentListFilters = {},
  signal?: AbortSignal,
): Promise<ExperimentListResponse> =>
  httpRequest(
    `experiments${toSearch(filters)}`,
    decodeExperimentList,
    signal === undefined ? {} : { signal },
  );

export const getExperiment = (
  experimentId: string,
  signal?: AbortSignal,
): Promise<ExperimentDetailResponse> =>
  httpRequest(
    `experiments/${encodeURIComponent(experimentId)}`,
    decodeExperimentDetail,
    signal === undefined ? {} : { signal },
  );

export const createExperiment = (
  request: CreateExperimentRequest,
): Promise<ExperimentSummaryResponse> =>
  httpRequest('experiments', decodeExperimentSummary, { method: 'POST', body: request });

export const runExperiment = (
  experimentId: string,
  request: RunExperimentRequest,
): Promise<ResearchRunResponse> =>
  httpRequest(`experiments/${encodeURIComponent(experimentId)}/runs`, decodeResearchRun, {
    method: 'POST',
    body: request,
  });

export const getExperimentRun = (
  experimentId: string,
  runId: string,
  signal?: AbortSignal,
): Promise<ResearchRunResponse> =>
  httpRequest(
    `experiments/${encodeURIComponent(experimentId)}/runs/${encodeURIComponent(runId)}`,
    decodeResearchRun,
    signal === undefined ? {} : { signal },
  );
