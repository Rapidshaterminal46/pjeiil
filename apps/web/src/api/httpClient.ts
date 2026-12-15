// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { apiConfig } from '@/config/apiConfig';
import { ApiRequestError, createHttpError } from './apiError';
import { isRecord } from './validation';

export interface HttpRequestOptions {
  readonly method?: 'GET' | 'POST';
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number | null;
}

export type ResponseDecoder<Response> = (value: unknown) => Response;

const parseErrorMessage = (body: unknown, fallback: string): string => {
  if (!isRecord(body)) return fallback;
  const message = body.message;
  if (typeof message === 'string' && message.trim().length > 0) return message;
  return fallback;
};

const parseResponseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (text.trim().length === 0) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiRequestError({
      code: 'server_error',
      status: response.status,
      message: 'The API returned an invalid JSON response.',
    });
  }
};

export const createApiUrl = (path: string): string =>
  `${apiConfig.baseUrl}/${path.replace(/^\/+/, '')}`;

export const httpRequest = async <Response>(
  path: string,
  decode: ResponseDecoder<Response>,
  options: HttpRequestOptions = {},
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutId =
    options.timeoutMs === null
      ? undefined
      : window.setTimeout(
          () => controller.abort('timeout'),
          options.timeoutMs ?? apiConfig.timeoutMs,
        );
  const handleExternalAbort = (): void => controller.abort('external');
  options.signal?.addEventListener('abort', handleExternalAbort, { once: true });

  try {
    const requestInit: RequestInit = {
      method: options.method ?? 'GET',
      signal: controller.signal,
      ...(options.body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(options.body) }),
    };
    const response = await fetch(createApiUrl(path), requestInit);
    const responseBody = await parseResponseBody(response);
    if (!response.ok) {
      throw createHttpError(
        response.status,
        parseErrorMessage(responseBody, `Request failed with status ${response.status}.`),
      );
    }
    try {
      return decode(responseBody);
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : 'Unknown response shape.';
      throw new ApiRequestError({
        code: 'server_error',
        status: response.status,
        message: `The API response did not match its contract. ${detail}`,
      });
    }
  } catch (error: unknown) {
    if (error instanceof ApiRequestError) throw error;
    if (controller.signal.aborted) {
      const wasTimeout = !options.signal?.aborted;
      throw new ApiRequestError({
        code: wasTimeout ? 'timeout' : 'network_error',
        message: wasTimeout ? 'The API request timed out.' : 'The API request was cancelled.',
      });
    }
    throw new ApiRequestError({
      code: 'network_error',
      message: 'Unable to reach the SPECIES API.',
    });
  } finally {
    if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', handleExternalAbort);
  }
};

export const decodeEmpty = (value: unknown): null => {
  if (value !== null) throw new Error('Expected an empty response.');
  return null;
};
