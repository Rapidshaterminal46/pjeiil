// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendAgentTurn } from './chatApi';

describe('chat API timeout policy', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does not impose a frontend wall-clock deadline on an agent turn', async () => {
    vi.useFakeTimers();
    let isAborted = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              isAborted = true;
              reject(new DOMException('aborted', 'AbortError'));
            });
            window.setTimeout(
              () =>
                resolve(
                  new Response(
                    JSON.stringify({
                      status: 'completed',
                      assistantMessage: {
                        id: 'assistant-1',
                        conversationId: 'conversation-1',
                        sequence: 2,
                        role: 'assistant',
                        content: 'Ready.',
                        metadata: null,
                        createdAt: '2026-01-01T00:00:00Z',
                      },
                      toolCalls: [],
                      decisionTrace: {
                        intent: 'GENERAL_CAPABILITY',
                        toolsUsed: [],
                        evidenceReferences: [],
                        conclusion: 'Ready.',
                      },
                      reasoning: {
                        intent: 'GENERAL_CAPABILITY',
                        toolsUsed: [],
                        evidenceReferences: [],
                        conclusion: 'Ready.',
                        evidence: [],
                        limitations: [],
                      },
                      failureCode: null,
                    }),
                    { status: 201, headers: { 'Content-Type': 'application/json' } },
                  ),
                ),
              300_001,
            );
          }),
      ),
    );

    const request = sendAgentTurn('conversation-1', { message: 'Hi' });
    await vi.advanceTimersByTimeAsync(300_000);
    expect(isAborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(request).resolves.toMatchObject({ status: 'completed' });
  });
});
