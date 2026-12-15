// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { describe, expect, it } from 'vitest';
import { speciesTheme } from '@/theme';
import { decodeAgentTurn } from '../api';
import { AiReasoningPanel } from './AiReasoningPanel';
import { ToolActivity } from './ToolActivity';

const renderWithTheme = (component: React.ReactNode): void => {
  render(
    <MemoryRouter>
      <ThemeProvider theme={speciesTheme}>{component}</ThemeProvider>
    </MemoryRouter>,
  );
};

describe('safe AI reasoning and evidence', () => {
  it('visually preserves structured deterministic evidence over conflicting prose', () => {
    renderWithTheme(
      <>
        <p>Assistant estimate: drawdown around -20%</p>
        <AiReasoningPanel
          reasoning={{
            intent: 'explain_strategy',
            conclusion: 'The strategy passed deterministic validation.',
            toolsUsed: ['getStrategyEvidence', 'getValidationEvidence'],
            evidenceReferences: ['strategy:strategy-real'],
            evidence: [
              {
                kind: 'risk',
                label: 'Maximum Drawdown',
                value: '-6.4%',
                status: 'informational',
                sourceReference: 'strategy:strategy-real',
              },
            ],
            limitations: ['Historical evidence does not guarantee future performance.'],
          }}
        />
      </>,
    );
    expect(screen.getByText('-6.4%')).toBeInTheDocument();
    expect(screen.getByText('Deterministic Evidence')).toBeInTheDocument();
    expect(screen.getByText('getValidationEvidence')).toBeInTheDocument();
    expect(screen.getAllByText('Strategy evidence').length).toBeGreaterThan(0);
    expect(screen.getByText(/Historical evidence/)).toBeInTheDocument();
  });

  it('does not decode unsupported private provider fields into the safe contract', () => {
    const unsupportedField = ['chain', 'Of', 'Thought'].join('');
    const turn = decodeAgentTurn({
      status: 'completed',
      assistantMessage: {
        id: 'assistant-1',
        conversationId: 'conversation-1',
        sequence: 2,
        role: 'assistant',
        content: 'Safe conclusion',
        metadata: null,
        createdAt: '2026-08-21T10:00:00.000Z',
      },
      toolCalls: [],
      decisionTrace: {
        intent: 'research_chat',
        toolsUsed: [],
        evidenceReferences: [],
        conclusion: 'Safe conclusion',
        [unsupportedField]: 'unsupported private provider text',
      },
      failureCode: null,
    });
    expect(JSON.stringify(turn)).not.toContain('unsupported private provider text');
  });

  it('renders failed tool evidence as unavailable without a success mark', () => {
    renderWithTheme(
      <ToolActivity
        toolCalls={[
          {
            id: 'tool-1',
            toolName: 'getRegimeEvidence',
            status: 'failed',
            resultReference: null,
            errorCode: 'tool_execution_failed',
          },
        ]}
      />,
    );
    expect(screen.getByText(/Evidence unavailable/)).toBeInTheDocument();
    expect(screen.queryByTestId('CheckCircleRoundedIcon')).not.toBeInTheDocument();
  });

  it('renders a useful analysis empty state before inference', () => {
    renderWithTheme(<AiReasoningPanel />);
    expect(screen.getByText(/Ask SPECIES AI why a strategy survived/)).toBeInTheDocument();
  });
});
