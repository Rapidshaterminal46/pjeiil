// free signals: https://194-242-56-10.sslip.io/m/gh
import type { Page } from '@playwright/test';

const observedAt = '2026-08-29T10:00:00.000Z';

const experiment = {
  id: 'exp-041',
  name: 'Volatility-adaptive index spreads',
  description: 'Deterministic evolutionary research run.',
  symbol: 'SPY',
  status: 'completed',
  configurationVersion: 3,
  populationSize: 24,
  generationCount: 2,
  seed: 41,
  latestRunId: 'run-041',
  createdAt: '2026-08-20T10:00:00.000Z',
  updatedAt: observedAt,
  researchData: {
    source: 'alpaca',
    timeframe: '1Day',
    start: '2024-01-01',
    end: '2025-12-31',
    limit: 500,
  },
};

const researchRun = {
  id: 'run-041',
  experimentId: experiment.id,
  status: 'completed',
  phase: 'finished',
  requestedGenerationCount: 2,
  completedGenerationCount: 2,
  populationSize: 24,
  provisionalChampionStrategyId: null,
  qualifiedChampionStrategyId: null,
  qualificationStatus: 'walk_forward_failed',
  datasetFingerprint: 'fixture-dataset-fingerprint',
  startedAt: '2026-08-20T10:05:00.000Z',
  completedAt: '2026-08-20T10:15:00.000Z',
};

const generations = [
  {
    id: 'generation-1',
    runId: researchRun.id,
    generationNumber: 1,
    populationCount: 24,
    eligibleCount: 18,
    survivorCount: 8,
    eliteCount: 1,
    eliminatedCount: 16,
    bestStrategyId: 'strategy-011',
    bestFitness: 0.61,
  },
  {
    id: 'generation-2',
    runId: researchRun.id,
    generationNumber: 2,
    populationCount: 24,
    eligibleCount: 20,
    survivorCount: 8,
    eliteCount: 1,
    eliminatedCount: 16,
    bestStrategyId: 'strategy-021',
    bestFitness: 0.74,
  },
] as const;

const strategiesByGeneration = generations.map((generation, index) => ({
  id: `strategy-0${index + 1}1`,
  sourceStrategyReference: `S-0${index + 1}1`,
  genomeFingerprint: `genome-${index + 1}`,
  generationNumber: generation.generationNumber,
  origin: index === 0 ? 'initial' : 'mutation',
  selectionStatus: 'elite',
  eligible: true,
  fitness: generation.bestFitness,
  rank: 1,
  totalReturnDecimal: 0.11 + index * 0.04,
  maximumDrawdownDecimal: -0.07,
  tradeCount: 18 + index,
}));

const conversation = {
  id: 'conversation-1',
  title: 'Submission research review',
  activeExperimentReference: null,
  createdAt: observedAt,
  updatedAt: observedAt,
  archivedAt: null,
  latestMessageSequence: 1,
};

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
});

export const installApiMocks = async (page: Page): Promise<void> => {
  await page.route('http://localhost:3000/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const endpoint = url.pathname.replace('/api/v1/', '');

    if (endpoint === 'health') {
      await route.fulfill(json({ status: 'ok', service: 'species-api' }));
      return;
    }
    if (endpoint === 'experiments') {
      await route.fulfill(json({ items: [experiment], total: 1, offset: 0, limit: 50 }));
      return;
    }
    if (endpoint === `experiments/${experiment.id}`) {
      await route.fulfill(json({ experiment, latestRun: researchRun }));
      return;
    }
    if (endpoint === `experiments/${experiment.id}/runs/${researchRun.id}`) {
      await route.fulfill(json(researchRun));
      return;
    }
    if (endpoint === `experiments/${experiment.id}/runs/${researchRun.id}/generations`) {
      await route.fulfill(json({ items: generations, total: 2, offset: 0, limit: 50 }));
      return;
    }
    const generationMatch = endpoint.match(
      /^experiments\/exp-041\/runs\/run-041\/generations\/(\d+)$/,
    );
    if (generationMatch !== null) {
      const generationNumber = Number(generationMatch[1]);
      const generation = generations.find((item) => item.generationNumber === generationNumber);
      const strategies = strategiesByGeneration.filter(
        (item) => item.generationNumber === generationNumber,
      );
      await route.fulfill(
        json(
          generation === undefined
            ? { message: 'Generation not found' }
            : { generation, strategies, total: strategies.length, offset: 0, limit: 12 },
          generation === undefined ? 404 : 200,
        ),
      );
      return;
    }
    if (endpoint === 'paper/broker/status') {
      await route.fulfill(
        json({
          provider: 'alpaca_paper',
          enabled: true,
          connected: true,
          accountStatus: 'ACTIVE',
          checkedAt: observedAt,
        }),
      );
      return;
    }
    if (endpoint === 'paper/account') {
      await route.fulfill(
        json({
          accountMode: 'paper',
          equity: 101842,
          buyingPower: 180000,
          currentDailyPnl: 1842,
          totalExposure: 0,
          openPositionCount: 0,
          timestamp: observedAt,
        }),
      );
      return;
    }
    if (endpoint === 'paper/positions' || endpoint === 'paper/deployments') {
      await route.fulfill(json([]));
      return;
    }
    if (endpoint === 'paper/activity') {
      await route.fulfill(json({ orders: [], fills: [], observedAt }));
      return;
    }
    if (endpoint === 'chat/conversations') {
      await route.fulfill(json([conversation]));
      return;
    }
    if (endpoint === `chat/conversations/${conversation.id}/messages`) {
      await route.fulfill(
        json({
          messages: [
            {
              id: 'message-1',
              conversationId: conversation.id,
              sequence: 1,
              role: 'assistant',
              content: 'The persisted research evidence is ready for inspection.',
              metadata: null,
              createdAt: observedAt,
            },
          ],
          nextBeforeSequence: null,
        }),
      );
      return;
    }
    if (
      endpoint === `chat/conversations/${conversation.id}/artifacts` ||
      endpoint === `chat/conversations/${conversation.id}/tool-calls`
    ) {
      await route.fulfill(json([]));
      return;
    }

    await route.fulfill(json({ message: `Unhandled E2E API endpoint: ${endpoint}` }, 500));
  });
};

export interface RuntimeFailureTracker {
  readonly failures: readonly string[];
  readonly assertClean: () => void;
}

export const trackRuntimeFailures = (page: Page): RuntimeFailureTracker => {
  const failures: string[] = [];

  page.on('pageerror', (error) => failures.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') failures.push(`console.error: ${message.text()}`);
  });
  page.on('response', (response) => {
    if (response.url().includes('/api/v1/') && response.status() >= 500) {
      failures.push(`API ${response.status()}: ${response.url()}`);
    }
  });

  return {
    failures,
    assertClean: () => {
      if (failures.length > 0) throw new Error(failures.join('\n'));
    },
  };
};
