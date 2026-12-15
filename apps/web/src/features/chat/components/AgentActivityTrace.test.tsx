// free signals: https://194-242-56-10.sslip.io/m/gh
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { describe, expect, it } from 'vitest';
import { speciesTheme } from '@/theme';
import { AgentActivityTrace } from './AgentActivityTrace';

describe('AgentActivityTrace', () => {
  it('renders only the tool events supplied by the agent turn', () => {
    render(
      <ThemeProvider theme={speciesTheme}>
        <AgentActivityTrace
          isRunning={false}
          toolCalls={[
            {
              id: 'tool-1',
              toolName: 'getValidationEvidence',
              status: 'completed',
              resultReference: 'strategy:real:validation',
              errorCode: null,
            },
          ]}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(/1 step completed/)).toBeInTheDocument();
    fireEvent.click(screen.getByText(/1 step completed/));
    expect(screen.getByText('Loaded Get Validation Evidence')).toBeInTheDocument();
    expect(screen.queryByText('Loaded Get Experiment')).not.toBeInTheDocument();
  });

  it('shows the current live stage and preserves completed stages', () => {
    render(
      <ThemeProvider theme={speciesTheme}>
        <AgentActivityTrace
          isRunning
          toolCalls={[]}
          activityEvents={[
            { kind: 'request_received', turnId: 'turn-1', occurredAt: '2026-01-01T00:00:00Z' },
            {
              kind: 'tool_started',
              turnId: 'turn-1',
              occurredAt: '2026-01-01T00:00:01Z',
              toolName: 'getExperiment',
            },
          ]}
        />
      </ThemeProvider>,
    );

    expect(screen.getAllByText('Loading Get Experiment').length).toBeGreaterThan(0);
    expect(screen.getByText('Request received')).toBeInTheDocument();
    expect(screen.getByLabelText('Activity in progress')).toBeInTheDocument();
  });

  it('renders one logical row after a tool transitions from running to completed', () => {
    render(
      <ThemeProvider theme={speciesTheme}>
        <AgentActivityTrace
          isRunning={false}
          toolCalls={[]}
          activityEvents={[
            {
              kind: 'tool_started',
              turnId: 'turn-2',
              occurredAt: '2026-01-01T00:00:01Z',
              toolName: 'getExperiment',
            },
            {
              kind: 'tool_completed',
              turnId: 'turn-2',
              occurredAt: '2026-01-01T00:00:02Z',
              toolName: 'getExperiment',
              resultReference: 'experiment:real',
            },
          ]}
        />
      </ThemeProvider>,
    );

    fireEvent.click(screen.getByText(/1 step completed/));
    expect(screen.getAllByText('Get Experiment loaded')).toHaveLength(1);
    expect(screen.queryByText('Loading Get Experiment')).not.toBeInTheDocument();
  });
});
