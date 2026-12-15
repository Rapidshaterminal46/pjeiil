// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { experimentKeys } from '@/query';
import {
  createExperiment,
  getExperiment,
  getExperimentRun,
  listExperiments,
  runExperiment,
} from './experimentsApi';
import type {
  CreateExperimentRequest,
  ExperimentListFilters,
  RunExperimentRequest,
} from './contracts';

export const useExperiments = (filters: ExperimentListFilters = {}) =>
  useQuery({
    queryKey: experimentKeys.list(filters),
    queryFn: ({ signal }) => listExperiments(filters, signal),
  });
export const useExperiment = (experimentId: string | undefined) =>
  useQuery({
    queryKey: experimentKeys.detail(experimentId ?? ''),
    queryFn: ({ signal }) => getExperiment(experimentId ?? '', signal),
    enabled: experimentId !== undefined,
  });
export const useCreateExperiment = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateExperimentRequest) => createExperiment(request),
    onSuccess: () => client.invalidateQueries({ queryKey: experimentKeys.lists() }),
  });
};
export const useRunExperiment = (experimentId: string) => {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (request: RunExperimentRequest) => runExperiment(experimentId, request),

    retry: false,

    onSuccess: async (run) => {
      client.setQueryData(experimentKeys.run(experimentId, run.id), run);

      await Promise.all([
        client.invalidateQueries({
          queryKey: experimentKeys.detail(experimentId),
        }),

        client.invalidateQueries({
          queryKey: experimentKeys.run(experimentId, run.id),
        }),
      ]);
    },
  });
};
export const useExperimentRun = (experimentId: string | undefined, runId: string | undefined) =>
  useQuery({
    queryKey: experimentKeys.run(experimentId ?? '', runId ?? ''),

    queryFn: ({ signal }) => getExperimentRun(experimentId ?? '', runId ?? '', signal),

    enabled: experimentId !== undefined && runId !== undefined,

    refetchInterval: (query) => {
      const status = query.state.data?.status;

      return status === 'queued' || status === 'running' ? 1_000 : false;
    },
  });
