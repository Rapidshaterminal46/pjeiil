// free signals: https://194-242-56-10.sslip.io/m/gh
import { useQuery } from '@tanstack/react-query';
import { httpRequest } from '@/api';
import { isRecord, readString } from '@/api/validation';
import { healthKeys } from '@/query';

export interface HealthResponse {
  readonly status: string;
  readonly service: string;
}
const decodeHealth = (value: unknown): HealthResponse => {
  if (!isRecord(value)) throw new Error('Expected health response.');
  return { status: readString(value, 'status'), service: readString(value, 'service') };
};
export const getHealth = (signal?: AbortSignal): Promise<HealthResponse> =>
  httpRequest('health', decodeHealth, signal === undefined ? {} : { signal });
export const useHealth = () =>
  useQuery({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) => getHealth(signal),
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
  });
