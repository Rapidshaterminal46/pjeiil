// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { speciesTheme } from '@/theme';
import { ExperimentsPage } from './ExperimentsPage';

interface ExperimentListState {
  isEmpty: boolean;
}

const state = vi.hoisted<ExperimentListState>(() => ({ isEmpty: false }));

vi.mock('@/features/experiments/api', () => ({
  useExperiments: () => ({
    isPending: false,
    isError: false,
    data: state.isEmpty
      ? { items: [], total: 0, offset: 0, limit: 50 }
      : {
          items: [
            {
              id: 'experiment-real',
              name: 'Persisted research',
              symbol: 'SPY',
              status: 'ready',
              configurationVersion: 1,
              populationSize: 8,
              generationCount: 2,
              seed: 42,
              latestRunId: null,
              createdAt: '2026-08-22T00:00:00.000Z',
              updatedAt: '2026-08-22T00:00:00.000Z',
            },
          ],
          total: 1,
          offset: 0,
          limit: 50,
        },
  }),
  useExperiment: () => ({ isPending: false, isError: false, data: undefined, refetch: vi.fn() }),
  useExperimentRun: () => ({ isPending: false, isError: false, data: undefined }),
  useRunExperiment: () => ({ isPending: false, mutate: vi.fn() }),
}));

vi.mock('@/features/evolution/api', () => ({
  useRunGenerations: () => ({ isPending: false, isError: false, data: undefined }),
}));

const renderAtExperiments = (): void => {
  render(
    <ThemeProvider theme={speciesTheme}>
      <MemoryRouter initialEntries={['/experiments']}>
        <Routes>
          <Route
            path="/experiments"
            element={<ExperimentsPage />}
          />
          <Route
            path="/experiments/new"
            element={<div>Builder route</div>}
          />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );
};

describe('ExperimentsPage builder entry point', () => {
  beforeEach(() => {
    state.isEmpty = false;
  });

  it('renders a New Experiment CTA that navigates to the builder route', () => {
    renderAtExperiments();
    fireEvent.click(screen.getByRole('link', { name: '+ New Experiment' }));
    expect(screen.getByText('Builder route')).toBeInTheDocument();
  });

  it('renders a first-experiment CTA from the empty state', () => {
    state.isEmpty = true;
    renderAtExperiments();
    fireEvent.click(screen.getByRole('link', { name: 'Create your first experiment' }));
    expect(screen.getByText('Builder route')).toBeInTheDocument();
  });
});
