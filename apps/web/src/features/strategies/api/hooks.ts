import { useQuery } from '@tanstack/react-query';
import { strategyKeys } from '@/query';
import {
  getRunChampion,
  getStrategy,
  getStrategyRegimes,
  getStrategyValidation,
} from './strategiesApi';

export const useStrategy = (strategyId: string | undefined) =>
  useQuery({
    queryKey: strategyKeys.detail(strategyId ?? ''),
    queryFn: ({ signal }) => getStrategy(strategyId ?? '', signal),
    enabled: strategyId !== undefined,
  });
export const useStrategyValidation = (strategyId: string | undefined) =>
  useQuery({
    queryKey: strategyKeys.validation(strategyId ?? ''),
    queryFn: ({ signal }) => getStrategyValidation(strategyId ?? '', signal),
    enabled: strategyId !== undefined,
  });
export const useStrategyRegimes = (strategyId: string | undefined) =>
  useQuery({
    queryKey: strategyKeys.regimes(strategyId ?? ''),
    queryFn: ({ signal }) => getStrategyRegimes(strategyId ?? '', signal),
    enabled: strategyId !== undefined,
  });
export const useRunChampion = (experimentId: string | undefined, runId: string | undefined) =>
  useQuery({
    queryKey: strategyKeys.champion(experimentId ?? '', runId ?? ''),
    queryFn: ({ signal }) => getRunChampion(experimentId ?? '', runId ?? '', signal),
    enabled: experimentId !== undefined && runId !== undefined,
    retry: false,
  });
