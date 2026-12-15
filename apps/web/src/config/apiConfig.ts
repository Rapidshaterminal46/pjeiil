const DEFAULT_API_BASE_URL = 'http://localhost:3000/api/v1';
const DEFAULT_API_TIMEOUT_MS = 10_000;

const normalizeBaseUrl = (value: string | undefined): string =>
  (value?.trim() || DEFAULT_API_BASE_URL).replace(/\/+$/, '');

const parseTimeout = (value: string | undefined): number => {
  if (value === undefined) return DEFAULT_API_TIMEOUT_MS;
  const timeout = Number(value);
  return Number.isInteger(timeout) && timeout > 0 ? timeout : DEFAULT_API_TIMEOUT_MS;
};

export interface ApiConfig {
  readonly baseUrl: string;
  readonly timeoutMs: number;
}

export const apiConfig: ApiConfig = {
  baseUrl: normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL),
  timeoutMs: parseTimeout(import.meta.env.VITE_API_TIMEOUT_MS),
};
