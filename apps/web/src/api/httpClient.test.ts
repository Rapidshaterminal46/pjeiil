// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from './apiError';
import { httpRequest } from './httpClient';
import { isRecord, readString } from './validation';
import { jsonResponse } from '@/test/queryTestUtils';

const decodeStatus = (value: unknown): string => {
  if (!isRecord(value)) throw new Error('Expected object.');
  return readString(value, 'status');
};

afterEach(() => vi.unstubAllGlobals());

describe('httpRequest', () => {
  it('decodes successful JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ status: 'ok' }))),
    );
    await expect(httpRequest('health', decodeStatus)).resolves.toBe('ok');
  });

  it.each([
    [404, 'not_found'],
    [500, 'server_error'],
  ] as const)('normalizes HTTP %s', async (status, code) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ message: 'Safe failure' }, status))),
    );
    await expect(httpRequest('missing', decodeStatus)).rejects.toMatchObject({
      code,
      status,
      message: 'Safe failure',
    });
  });

  it('normalizes network failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('connection refused'))),
    );
    await expect(httpRequest('health', decodeStatus)).rejects.toMatchObject({
      code: 'network_error',
    });
  });

  it('rejects malformed JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{broken', { status: 200 }))),
    );
    await expect(httpRequest('health', decodeStatus)).rejects.toBeInstanceOf(ApiRequestError);
  });

  it('honors an external AbortSignal', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ),
    );
    const request = httpRequest('health', decodeStatus, { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toMatchObject({ code: 'network_error' });
  });

  it('aborts requests after the configured timeout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('aborted', 'AbortError')),
            );
          }),
      ),
    );
    await expect(httpRequest('health', decodeStatus, { timeoutMs: 1 })).rejects.toMatchObject({
      code: 'timeout',
    });
  });
});
