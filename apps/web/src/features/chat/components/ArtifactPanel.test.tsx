// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { describe, expect, it } from 'vitest';
import { speciesTheme } from '@/theme';
import type { ArtifactResponse } from '../api';
import { ArtifactPanel } from './ArtifactPanel';

const artifact = (id: string, version: number): ArtifactResponse => ({
  id,
  artifactGroupId: 'report-group',
  conversationId: 'conversation-1',
  sourceMessageId: 'assistant-1',
  type: 'research_report',
  title: 'Champion Validation',
  version,
  contentReference: `artifact:${id}`,
  content: {
    reportType: 'champion_validation',
    executiveSummary: 'A structured research report.',
    conclusion: 'Qualification remains owned by deterministic engines.',
    performance: [
      {
        key: 'drawdown',
        label: 'Maximum Drawdown',
        value: '-6.4%',
        sourceReference: 'strategy:strategy-real',
      },
    ],
    validation: [],
    regimeRobustness: [],
    evolution: [],
    risksAndLimitations: ['Historical research evidence only.'],
  },
  metadata: null,
  createdAt: `2026-08-${20 + version}T10:00:00.000Z`,
});

describe('research report artifact UI', () => {
  it('keeps every report version accessible and marks only the newest', () => {
    render(
      <MemoryRouter>
        <ThemeProvider theme={speciesTheme}>
          <ArtifactPanel artifacts={[artifact('artifact-1', 1), artifact('artifact-2', 2)]} />
        </ThemeProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(screen.getAllByText('Latest')).toHaveLength(1);
    fireEvent.click(
      screen.getByRole('button', { name: /View report Champion Validation version 1/ }),
    );
    expect(screen.getByText('Version 1', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('-6.4%')).toBeInTheDocument();
    expect(screen.getByText(/Historical research evidence only/)).toBeInTheDocument();
  });
});
