// free signals: https://194-242-56-10.sslip.io/m/gh
import { describe, expect, it } from 'vitest';
import { apiConfig } from './apiConfig';

describe('API timeout policy', () => {
  it('keeps normal REST requests short', () => {
    expect(apiConfig.timeoutMs).toBe(10_000);
  });
});
