// free signals: https://194-242-56-10.sslip.io/m/gh
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useApprovals } from '@/features/approvals';
import { useExperiments } from '@/features/experiments';
import { usePaperAccount } from '@/features/paper/api';
import { useStrategy } from '@/features/strategies';
import { useSendAgentTurn } from '@/features/chat';
import { createQueryTestProvider, jsonResponse } from '@/test/queryTestUtils';

const experiment = {
  id: 'exp-1',
  name: 'Real persisted experiment',
  description: null,
  symbol: 'SPY',
  status: 'completed',
  configurationVersion: 1,
  populationSize: 8,
  generationCount: 2,
  seed: 42,
  latestRunId: 'run-1',
  createdAt: '2026-08-21T10:00:00.000Z',
  updatedAt: '2026-08-21T10:05:00.000Z',
};
const metrics = {
  initialCapital: 100000,
  finalEquity: 118200,
  netPnl: 18200,
  totalReturnDecimal: 0.182,
  maximumDrawdownDecimal: -0.064,
  tradeCount: 12,
  winningTrades: 8,
  losingTrades: 4,
  winRate: 0.667,
  averageWin: 3000,
  averageLoss: -1450,
  expectancyCurrencyPerTrade: 1516,
  grossProfit: 24000,
  grossLoss: -5800,
  profitFactor: 4.13,
  averageHoldingBars: 3,
  exposureDecimal: 0.3,
  turnover: 2.1,
};
const genome = {
  schemaVersion: 1,
  underlying: 'SPY',
  thesis: { family: 'momentum', direction: 'bullish' },
  regime: { trend: 'any', volatility: 'normal' },
  entry: {
    rsi: { enabled: true, period: 14, min: 30, max: 70 },
    movingAverage: { enabled: true, type: 'ema', fastPeriod: 10, slowPeriod: 30 },
    momentum: { enabled: true, lookback: 10, minimumReturnPct: 1 },
    breakout: { enabled: false, lookback: 20 },
    volume: { enabled: true, lookback: 10, minimumMultiplier: 1.2 },
    volatility: { atrPeriod: 14 },
  },
  option: {
    structure: 'long_call',
    minDte: 14,
    maxDte: 30,
    targetDelta: 0.3,
    maxBidAskSpreadPct: 0.1,
  },
  risk: { maxCapitalPct: 2, maxLossPct: 1, stopLossPct: 5, takeProfitPct: 10, maxOpenPositions: 3 },
  exit: { maxHoldingDays: 10, exitDte: 7 },
};
const strategy = {
  id: 'strategy-1',
  sourceStrategyReference: 'S-101',
  genomeFingerprint: 'a'.repeat(64),
  generationNumber: 2,
  origin: 'mutation',
  selectionStatus: 'elite',
  eligible: true,
  fitness: 0.8,
  rank: 1,
  totalReturnDecimal: 0.182,
  maximumDrawdownDecimal: -0.064,
  tradeCount: 12,
  genome,
  parentIds: ['strategy-0'],
  eligibilityReasons: [],
  evaluation: {
    evaluationMode: 'underlying_signal',
    period: { startTimestamp: '2026-01-01', endTimestamp: '2026-06-01', barCount: 100 },
    metrics,
    benchmark: { totalReturnDecimal: 0.1, maximumDrawdownDecimal: -0.1 },
    riskViolations: [],
  },
  rawFitness: null,
  normalizedFitness: null,
  qualificationStatus: 'qualified_research_champion',
};

afterEach(() => vi.unstubAllGlobals());

describe('representative query hooks', () => {
  it('loads experiments through TanStack Query', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse({ items: [experiment], total: 1, offset: 0, limit: 20 })),
      ),
    );
    const { result } = renderHook(() => useExperiments(), { wrapper: createQueryTestProvider() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items[0]?.name).toBe('Real persisted experiment');
  });

  it('loads authoritative strategy evidence', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(strategy))),
    );
    const { result } = renderHook(() => useStrategy('strategy-1'), {
      wrapper: createQueryTestProvider(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.evaluation.metrics.maximumDrawdownDecimal).toBe(-0.064);
  });

  it('persists an AI agent turn through its mutation hook', async () => {
    const turn = {
      status: 'completed',
      assistantMessage: {
        id: 'msg-2',
        conversationId: 'conversation-1',
        sequence: 2,
        role: 'assistant',
        content: 'Evidence-backed response',
        metadata: null,
        createdAt: '2026-08-21T10:00:00.000Z',
      },
      toolCalls: [],
      decisionTrace: {
        intent: 'research_chat',
        toolsUsed: [],
        evidenceReferences: [],
        conclusion: 'Safe conclusion',
      },
      failureCode: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(turn, 201))),
    );
    const { result } = renderHook(() => useSendAgentTurn('conversation-1'), {
      wrapper: createQueryTestProvider(),
    });
    await act(async () => result.current.mutateAsync({ message: 'Explain SPECIES.' }));
    expect(result.current.data?.assistantMessage.content).toBe('Evidence-backed response');
  });

  it('loads the paper account without broker credentials in the browser', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            accountMode: 'paper',
            equity: 100000,
            buyingPower: 400000,
            currentDailyPnl: 0,
            totalExposure: 0,
            openPositionCount: 0,
            timestamp: '2026-08-21T10:00:00.000Z',
          }),
        ),
      ),
    );
    const { result } = renderHook(() => usePaperAccount(), { wrapper: createQueryTestProvider() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.accountMode).toBe('paper');
  });

  it('loads exact approval requests by conversation', async () => {
    const approval = {
      id: 'approval-1',
      conversationId: 'conversation-1',
      sourceMessageId: null,
      toolCallId: null,
      actionType: 'broker',
      toolName: 'submitPaperOrder',
      validatedArguments: { orderIntentFingerprint: 'abc' },
      humanReadableSummary: 'Submit exact paper action.',
      status: 'pending',
      requestedByAgent: false,
      createdAt: '2026-08-21T10:00:00.000Z',
      resolvedAt: null,
      resolutionMessage: null,
      expiresAt: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse([approval]))),
    );
    const { result } = renderHook(() => useApprovals('conversation-1'), {
      wrapper: createQueryTestProvider(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0]?.status).toBe('pending');
  });
});
