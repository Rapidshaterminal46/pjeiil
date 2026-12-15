// free signals: https://194-242-56-10.sslip.io/m/gh
import { Metric } from '@/components';
import { formatCurrency, formatInteger, formatPercentage } from '@/utils/formatters';
import type { FC } from 'react';
import type { EvaluationEvidenceResponse } from '../api';
import { styled } from '@mui/material/styles';
import { Stack, Typography } from '@mui/material';

const EvidenceGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2.5, 3),
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  marginTop: theme.spacing(2.5),

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const Verdict = styled(Stack)(({ theme }) => ({
  backgroundColor: 'transparent',
  border: '1px solid rgba(215,168,70,0.32)',
  borderRadius: 10,
  marginTop: theme.spacing(2),
  padding: theme.spacing(1.5, 1.75),
}));

const VerdictTitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.warning.main,
  fontSize: '1.45rem',
  fontWeight: 600,
  letterSpacing: '-0.025em',
  lineHeight: 1.15,
}));

interface PerformanceEvidenceProps {
  readonly evaluation: EvaluationEvidenceResponse;
  readonly compact?: boolean;
}

export const PerformanceEvidence: FC<PerformanceEvidenceProps> = ({
  evaluation,
  compact = false,
}) => {
  const metrics = evaluation.metrics;
  const excessReturn = metrics.totalReturnDecimal - evaluation.benchmark.totalReturnDecimal;
  const verdict =
    metrics.tradeCount < 5
      ? 'LOW TRADE SAMPLE'
      : excessReturn < 0
        ? 'UNDERPERFORMED BENCHMARK'
        : metrics.totalReturnDecimal < 0
          ? 'NEGATIVE RETURN'
          : 'POSITIVE RETURN';
  return (
    <>
      <EvidenceGrid>
        <Metric
          compact
          label="Initial equity"
          value={formatCurrency(metrics.initialCapital)}
        />
        <Metric
          compact
          label="Final equity"
          value={formatCurrency(metrics.finalEquity)}
        />
        <Metric
          compact
          label="Net historical P&L"
          value={formatCurrency(metrics.finalEquity - metrics.initialCapital)}
          tone={metrics.finalEquity >= metrics.initialCapital ? 'positive' : 'default'}
        />
        <Metric
          compact
          label="Return"
          value={formatPercentage(metrics.totalReturnDecimal, 2)}
        />
        <Metric
          compact
          label="SPY benchmark"
          value={formatPercentage(evaluation.benchmark.totalReturnDecimal, 2)}
        />
        <Metric
          compact
          label="Vs benchmark"
          value={`${excessReturn >= 0 ? '+' : ''}${(excessReturn * 100).toFixed(2)} pp`}
        />
        <Metric
          compact
          label="Max drawdown"
          value={formatPercentage(metrics.maximumDrawdownDecimal, 2)}
        />
        <Metric
          compact
          label="Trades"
          value={formatInteger(metrics.tradeCount)}
        />
        {!compact ? (
          <Metric
            compact
            label="Win rate"
            value={formatPercentage(metrics.winRate, 2)}
          />
        ) : null}
        {!compact ? (
          <Metric
            compact
            label="Profit factor"
            value={metrics.profitFactor?.toFixed(2) ?? '—'}
          />
        ) : null}
      </EvidenceGrid>
      <Verdict spacing={0.35}>
        <Typography variant="overline">HISTORICAL RESULT</Typography>
        <VerdictTitle>{verdict}</VerdictTitle>
        <Typography
          color="text.secondary"
          variant="body2"
        >
          Relative result: {excessReturn < 0 ? 'underperformed' : 'outperformed or matched'} the
          benchmark by {Math.abs(excessReturn * 100).toFixed(2)} percentage points.
        </Typography>
      </Verdict>
    </>
  );
};
