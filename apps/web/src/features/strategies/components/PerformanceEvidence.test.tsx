// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material';
import { describe, expect, it } from 'vitest';
import { speciesTheme } from '@/theme';
import { PerformanceEvidence } from './PerformanceEvidence';
import type { EvaluationEvidenceResponse } from '../api';

const evaluation: EvaluationEvidenceResponse = {
  evaluationMode: 'underlying_signal',
  period: null,
  metrics: {
    initialCapital: 100000,
    finalEquity: 100183.71,
    netPnl: 183.71,
    totalReturnDecimal: 0.0018371,
    maximumDrawdownDecimal: 0.0007,
    tradeCount: 3,
    winningTrades: 2,
    losingTrades: 1,
    winRate: 0.6667,
    averageWin: 100,
    averageLoss: -16,
    expectancyCurrencyPerTrade: 61,
    grossProfit: 200,
    grossLoss: 16,
    profitFactor: 15.33,
    averageHoldingBars: 4,
    exposureDecimal: 0.2,
    turnover: 0.1,
  },
  benchmark: { totalReturnDecimal: 0.3566, maximumDrawdownDecimal: 0.2 },
  trades: [],
  riskViolations: null,
  equityCurve: [],
};

describe('performance evidence presentation', () => {
  it('makes historical P&L and benchmark comparison first-class', () => {
    render(
      <ThemeProvider theme={speciesTheme}>
        <PerformanceEvidence evaluation={evaluation} />
      </ThemeProvider>,
    );
    expect(screen.getByText('US$183.71')).toBeInTheDocument();
    expect(screen.getByText('+0.18%')).toBeInTheDocument();
    expect(screen.getByText('+35.66%')).toBeInTheDocument();
    expect(screen.getByText('LOW TRADE SAMPLE')).toBeInTheDocument();
    expect(screen.getByText(/underperformed the benchmark by 35.48/)).toBeInTheDocument();
  });
});
