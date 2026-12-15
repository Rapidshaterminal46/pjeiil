// free signals: https://194-242-56-10.sslip.io/m/gh
import { useQuery } from '@tanstack/react-query';
import { generationKeys } from '@/query';
import { getGeneration, getRunGenerations } from './evolutionApi';

export const useRunGenerations = (
  experimentId: string | undefined,
  runId: string | undefined,
  offset = 0,
  limit = 20,
  live = false,
  expectedGenerationCount?: number,
) =>
  useQuery({
    queryKey: generationKeys.list(experimentId ?? '', runId ?? '', offset, limit),

    queryFn: ({ signal }) =>
      getRunGenerations(experimentId ?? '', runId ?? '', offset, limit, signal),

    enabled: experimentId !== undefined && runId !== undefined,

    refetchInterval: (query) => {
      if (live) {
        return 1_000;
      }

      const total = query.state.data?.total ?? 0;

      if (expectedGenerationCount !== undefined && total < expectedGenerationCount) {
        return 1_000;
      }

      return false;
    },
  });

export const useGeneration = (
  experimentId: string | undefined,
  runId: string | undefined,
  generationNumber: number | undefined,
  offset = 0,
  limit = 20,
) =>
  useQuery({
    queryKey: generationKeys.detail(
      experimentId ?? '',
      runId ?? '',
      generationNumber ?? -1,
      offset,
      limit,
    ),

    queryFn: ({ signal }) =>
      getGeneration(experimentId ?? '', runId ?? '', generationNumber ?? -1, offset, limit, signal),

    enabled: experimentId !== undefined && runId !== undefined && generationNumber !== undefined,
  });
