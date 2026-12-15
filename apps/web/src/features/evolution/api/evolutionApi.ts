// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { httpRequest } from '@/api';
import { decodeGenerationDetail, decodeGenerationList } from './contracts';
import type { GenerationDetailResponse, GenerationListResponse } from './contracts';

export const getRunGenerations = (
  experimentId: string,
  runId: string,
  offset: number,
  limit: number,
  signal?: AbortSignal,
): Promise<GenerationListResponse> =>
  httpRequest(
    `experiments/${encodeURIComponent(experimentId)}/runs/${encodeURIComponent(runId)}/generations?offset=${offset}&limit=${limit}`,
    decodeGenerationList,
    signal === undefined ? {} : { signal },
  );

export const getGeneration = (
  experimentId: string,
  runId: string,
  generationNumber: number,
  offset: number,
  limit: number,
  signal?: AbortSignal,
): Promise<GenerationDetailResponse> =>
  httpRequest(
    `experiments/${encodeURIComponent(experimentId)}/runs/${encodeURIComponent(runId)}/generations/${generationNumber}?offset=${offset}&limit=${limit}`,
    decodeGenerationDetail,
    signal === undefined ? {} : { signal },
  );
