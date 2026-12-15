import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FC } from 'react';
import { speciesTheme } from '@/theme';
import { OverviewDashboard } from './OverviewDashboard';
import { AiCopilotProvider, useAiCopilot } from '@/features/chat';

interface OverviewTestState {
  mode: 'populated' | 'empty' | 'not-qualified' | 'unavailable';
}
const state = vi.hoisted<OverviewTestState>(() => ({ mode: 'populated' }));
const refetch = vi.hoisted(() => vi.fn());

vi.mock('@/features/health/api', () => ({
  useHealth: () => ({
    isPending: false,
    isError: state.mode === 'unavailable',
    data: state.mode === 'unavailable' ? undefined : { status: 'ok', service: 'species-api' },
    refetch,
  }),
}));
vi.mock('@/features/experiments', () => ({
  useExperiments: () => ({
    isPending: false,
    isError: false,
    data: {
      items:
        state.mode === 'empty'
          ? []
          : [
              {
                id: 'exp-real',
                name: 'Persisted Nova Research',
                description: 'Real API experiment',
                symbol: 'SPY',
                status: 'completed',
                configurationVersion: 1,
                populationSize: 8,
                generationCount: 2,
                seed: 42,
                latestRunId: 'run-real',
                createdAt: '2026-08-21T10:00:00.000Z',
                updatedAt: '2026-08-21T10:00:00.000Z',
              },
            ],
      total: state.mode === 'empty' ? 0 : 1,
      offset: 0,
      limit: 1,
    },
    refetch,
  }),
  useExperiment: () => ({
    data: {
      latestRun: {
        id: 'run-real',
        experimentId: 'exp-real',
        status: 'completed',
        requestedGenerationCount: 2,
        completedGenerationCount: 2,
        populationSize: 8,
        provisionalChampionStrategyId: 'strategy-real',
        qualifiedChampionStrategyId: state.mode === 'not-qualified' ? null : 'strategy-real',
        qualificationStatus:
          state.mode === 'not-qualified' ? 'walk_forward_failed' : 'qualified_research_champion',
        datasetFingerprint: 'fingerprint',
        startedAt: '2026-08-21T10:00:00.000Z',
        completedAt: '2026-08-21T10:10:00.000Z',
      },
    },
  }),
}));
vi.mock('@/features/strategies', () => ({
  useStrategy: () => ({
    isPending: false,
    isError: false,
    data:
      state.mode === 'not-qualified'
        ? undefined
        : {
            id: 'strategy-real',
            sourceStrategyReference: 'S-REAL',
            generationNumber: 2,
            fitness: 0.88,
            qualificationStatus: 'qualified_research_champion',
            genome: { thesis: { family: 'momentum' } },
            evaluation: { metrics: { totalReturnDecimal: 0.182, maximumDrawdownDecimal: -0.064 } },
          },
  }),
}));
vi.mock('@/features/paper/api', () => ({
  usePaperBrokerStatus: () => ({ data: { connected: true } }),
  usePaperAccount: () => ({
    isError: false,
    data: { equity: 100000, buyingPower: 400000, timestamp: '2026-08-21T10:00:00.000Z' },
  }),
  usePaperDeployments: () => ({ isError: false, data: [] }),
}));

const renderDashboard = (): void => {
  const ContextProbe: FC = () => {
    const { activeAiContext, isCopilotOpen } = useAiCopilot();
    return (
      <output data-testid="ai-context-probe">
        {activeAiContext.kind === 'strategy'
          ? `${activeAiContext.strategyId}:${String(isCopilotOpen)}`
          : activeAiContext.kind}
      </output>
    );
  };
  render(
    <ThemeProvider theme={speciesTheme}>
      <AiCopilotProvider>
        <OverviewDashboard />
        <ContextProbe />
      </AiCopilotProvider>
    </ThemeProvider>,
  );
};

describe('OverviewDashboard real API integration', () => {
  beforeEach(() => {
    state.mode = 'populated';
    refetch.mockClear();
  });

  it('renders persisted experiment, champion, and paper state without the fixture champion', () => {
    renderDashboard();
    expect(screen.getByText('Persisted Nova Research')).toBeInTheDocument();
    expect(screen.getByText('S-REAL')).toBeInTheDocument();
    expect(screen.getByText('Alpaca Paper connected')).toBeInTheDocument();
    expect(screen.queryByText('S-061')).not.toBeInTheDocument();
  });

  it('renders a real empty state without a fake champion', () => {
    state.mode = 'empty';
    renderDashboard();
    expect(screen.getByText('No experiments yet')).toBeInTheDocument();
    expect(screen.queryByText('S-061')).not.toBeInTheDocument();
  });

  it('presents deterministic qualification failure as a research result', () => {
    state.mode = 'not-qualified';
    renderDashboard();
    expect(screen.getByText('Not qualified')).toBeInTheDocument();
    expect(
      screen.getByText('Deterministic qualification result: walk forward failed.'),
    ).toBeInTheDocument();
  });

  it('keeps the shell usable when the backend is unavailable', () => {
    state.mode = 'unavailable';
    renderDashboard();
    expect(screen.getByRole('alert')).toHaveTextContent('SPECIES API unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('opens contextual AI with the stable persisted champion identifier', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('button', { name: 'Explain qualified champion: strategy' }));
    expect(screen.getByTestId('ai-context-probe')).toHaveTextContent('strategy-real:true');
  });
});
