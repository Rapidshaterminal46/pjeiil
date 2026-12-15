// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from '@/api';

const shouldRetryRead = (failureCount: number, error: Error): boolean => {
  if (failureCount >= 1) return false;
  if (!(error instanceof ApiRequestError)) return false;
  return (
    error.code === 'network_error' || error.code === 'timeout' || error.code === 'server_error'
  );
};

export const createSpeciesQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        retry: shouldRetryRead,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
      },
      mutations: { retry: false },
    },
  });

export const queryClient = createSpeciesQueryClient();
