// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { useQuery } from '@tanstack/react-query';
import { lineageKeys } from '@/query';
import { getLineage } from './lineageApi';

export const useLineage = (
  strategyId: string | undefined,
  ancestorDepth = 3,
  descendantDepth = 1,
) =>
  useQuery({
    queryKey: lineageKeys.detail(strategyId ?? '', ancestorDepth, descendantDepth),
    queryFn: ({ signal }) => getLineage(strategyId ?? '', ancestorDepth, descendantDepth, signal),
    enabled: strategyId !== undefined,
  });
