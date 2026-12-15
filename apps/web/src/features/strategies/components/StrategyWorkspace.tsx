// free signals: https://194-242-56-10.sslip.io/m/gh
import { EmptyState, StatusBadge } from '@/components';
import { isRecord } from '@/api/validation';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useDeployQualifiedStrategy, usePaperDeployments } from '@/features/paper/api';
import { routePaths } from '@/router';
import { Button, CircularProgress, Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useStrategy, useStrategyRegimes, useStrategyValidation } from '../api';
import { EquityCurveChart } from './EquityCurveChart';
import { PerformanceEvidence } from './PerformanceEvidence';

interface StrategyWorkspaceProps {
  readonly strategyId: string | undefined;
}

interface CandidateValidationView {
  readonly passed: boolean;
  readonly failureReasons: readonly string[];
  readonly degradation: {
    readonly drawdownChange: number;
    readonly expectancyChange: number;
    readonly returnDegradation: number | null;
  };
}

interface RegimePerformanceView {
  readonly regime: string;
  readonly sampleStatus: string;
  readonly tradeCount: number;
  readonly netPnl: number;
  readonly expectancyCurrencyPerTrade: number;
  readonly positivePnlDependencyFraction: number;
}

interface RegimeRobustnessView {
  readonly passed: boolean;
  readonly failureReasons: readonly string[];
  readonly summary: {
    readonly observedRegimes: number;
    readonly sufficientlySampledRegimes: number;
    readonly losingRegimeFraction: number;
    readonly maximumSingleRegimeDependencyFraction: number;
  };
  readonly trendRegimes: readonly RegimePerformanceView[];
  readonly volatilityRegimes: readonly RegimePerformanceView[];
}

type PipelineStageState = 'passed' | 'failed' | 'not_reached';

const Surface = styled('section')(({ theme }) => ({
  backgroundColor: 'rgba(17,21,28,0.72)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2.5),
}));

const JsonBlock = styled('pre')(({ theme }) => ({
  backgroundColor: theme.palette.action.hover,
  borderRadius: theme.shape.borderRadius,
  overflowX: 'auto',
  padding: theme.spacing(1.5),
  whiteSpace: 'pre-wrap',
}));

const StrategyHero = styled(Surface)(({ theme }) => ({
  background: 'transparent',
  border: `1px solid ${theme.palette.secondary.main}`,
  borderRadius: 10,
  padding: theme.spacing(3),
}));

const StrategyHeroTop = styled('div')(({ theme }) => ({
  alignItems: 'end',
  display: 'grid',
  gap: theme.spacing(4),
  gridTemplateColumns: 'minmax(0, 1.2fr) minmax(460px, 1fr)',

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: '1fr',
  },
}));

const StrategyIdentity = styled('div')({
  minWidth: 0,
});

const StrategyBadges = styled(Stack)(({ theme }) => ({
  marginTop: theme.spacing(1.5),
}));

const StrategyMetrics = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const StrategyMetric = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(1.2),
}));

const StrategyMetricLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
}));

const StrategyMetricValue = styled(Typography)({
  fontSize: '1.05rem',
  fontWeight: 650,
  lineHeight: 1.2,
  marginTop: 4,
});

const StrategyHeroFooter = styled('div')(({ theme }) => ({
  alignItems: 'center',
  borderTop: `1px solid ${theme.palette.divider}`,
  display: 'flex',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2.5),
  paddingTop: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
  },
}));

/* Genome architecture */

const GenomeSurface = styled(Surface)(({ theme }) => ({
  background:
    'linear-gradient(135deg, rgba(215,168,70,0.035), transparent 42%), rgba(17,21,28,0.72)',
  padding: theme.spacing(2.75),
}));

const GenomeHeader = styled('div')(({ theme }) => ({
  alignItems: 'end',
  display: 'flex',
  gap: theme.spacing(3),
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    gap: theme.spacing(1.5),
  },
}));

const GenomeHeaderCopy = styled('div')({
  minWidth: 0,
});

const GenomeBadge = styled('span')(({ theme }) => ({
  border: `1px solid rgba(215,168,70,0.36)`,
  borderRadius: 999,
  color: theme.palette.secondary.main,
  flexShrink: 0,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  padding: theme.spacing(0.7, 1.1),
  textTransform: 'uppercase',
}));

const GenomeGroups = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 1fr)',
  marginTop: theme.spacing(2.5),

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: '1fr',
  },
}));

const GenomeGroup = styled('section')(({ theme }) => ({
  backgroundColor: 'rgba(255,255,255,0.018)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  minWidth: 0,
  padding: theme.spacing(1.7, 1.8),
}));

const GenomeGroupLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.62rem',
  fontWeight: 750,
  letterSpacing: '0.11em',
  textTransform: 'uppercase',
}));

const GeneList = styled('div')(({ theme }) => ({
  marginTop: theme.spacing(1.1),

  '& > div + div': {
    borderTop: `1px solid ${theme.palette.divider}`,
  },
}));

const GeneRow = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'minmax(92px, 0.42fr) minmax(0, 1fr)',
  paddingBlock: theme.spacing(1.15),

  [theme.breakpoints.down('sm')]: {
    gap: theme.spacing(0.45),
    gridTemplateColumns: '1fr',
  },
}));

const GeneLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
}));

const GeneValue = styled(Typography)({
  fontSize: '0.92rem',
  fontWeight: 650,
  lineHeight: 1.35,
  minWidth: 0,
});

const GeneHint = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.68rem',
  lineHeight: 1.45,
  marginTop: 3,
}));

/* Evidence */

const EvidenceSummaryGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'minmax(0, 0.82fr) minmax(0, 1.08fr) minmax(360px, 1.3fr)',

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr',
  },
}));

const EvidenceCard = styled('section')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  minHeight: 112,
  padding: theme.spacing(2),
}));

const EvidenceLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.65rem',
  fontWeight: 750,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
}));

const EvidenceValue = styled(Typography)({
  fontSize: '1.05rem',
  fontWeight: 650,
  lineHeight: 1.25,
});

const ValidationContent = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
  marginTop: theme.spacing(1.5),
}));

const ValidationSummary = styled('div')(({ theme }) => ({
  borderLeft: `2px solid ${theme.palette.divider}`,
  paddingLeft: theme.spacing(1.25),
}));

const ValidationMetrics = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const ValidationMetric = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  padding: theme.spacing(1.2),
}));

const ValidationMetricLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
}));

const ValidationMetricValue = styled(Typography)({
  fontSize: '0.95rem',
  fontWeight: 650,
  marginTop: 4,
});

const FailureReasons = styled('div')(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  gap: theme.spacing(0.75),
}));

const FailureReason = styled('span')(({ theme }) => ({
  backgroundColor: 'rgba(211,107,100,0.08)',
  border: '1px solid rgba(211,107,100,0.28)',
  borderRadius: 8,
  color: theme.palette.error.main,
  fontSize: '0.72rem',
  padding: theme.spacing(0.55, 0.8),
}));

/* Regime evidence */

const RegimeContent = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.6),
  marginTop: theme.spacing(1.5),
}));

const RegimeStatus = styled('div')(({ theme }) => ({
  borderLeft: `2px solid ${theme.palette.divider}`,
  paddingLeft: theme.spacing(1.25),
}));

const RegimeStatusTitle = styled(Typography)({
  fontSize: '1rem',
  fontWeight: 700,
  lineHeight: 1.25,
});

const RegimeStatusCopy = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.76rem',
  lineHeight: 1.55,
  marginTop: theme.spacing(0.45),
}));

const RegimeMetrics = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(0.9),
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
}));

const RegimeMetric = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(1),
}));

const RegimeMetricLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.58rem',
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
}));

const RegimeMetricValue = styled(Typography)({
  fontSize: '0.94rem',
  fontWeight: 700,
  marginTop: 4,
});

const RegimeBreakdown = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const RegimeGroup = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
  paddingTop: theme.spacing(1.25),
}));

const RegimeGroupTitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.61rem',
  fontWeight: 750,
  letterSpacing: '0.1em',
  marginBottom: theme.spacing(0.7),
  textTransform: 'uppercase',
}));

const RegimeRow = styled('div')(({ theme }) => ({
  alignItems: 'center',
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'minmax(70px, 0.75fr) minmax(0, 1fr) auto',
  minHeight: 34,

  '& + &': {
    borderTop: `1px solid rgba(255,255,255,0.045)`,
  },
}));

const RegimeName = styled(Typography)({
  fontSize: '0.74rem',
  fontWeight: 650,
  textTransform: 'capitalize',
});

const RegimeMeta = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.66rem',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
}));

const RegimeValue = styled(Typography)({
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.69rem',
  fontWeight: 700,
  textAlign: 'right',
});

/* Qualification */

const QualificationSurface = styled(Surface)(({ theme }) => ({
  backgroundColor: 'transparent',
  borderColor: 'rgba(215,168,70,0.32)',
  borderRadius: 10,
  padding: theme.spacing(2.5),
}));

const QualificationHeader = styled('div')(({ theme }) => ({
  alignItems: 'flex-start',
  display: 'flex',
  gap: theme.spacing(2),
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    flexDirection: 'column',
  },
}));

const QualificationStatus = styled(Typography)({
  fontSize: '1.45rem',
  fontWeight: 650,
  letterSpacing: '-0.025em',
  lineHeight: 1.1,
});

const Pipeline = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  marginTop: theme.spacing(2),

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const PipelineStage = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  minHeight: 78,
  padding: theme.spacing(1.35),
}));

const PipelineStageLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.64rem',
  letterSpacing: '0.05em',
  textTransform: 'uppercase',
}));

const PipelineStageValue = styled(Typography)({
  fontSize: '0.88rem',
  fontWeight: 700,
  marginTop: 5,
});

const QualificationMessage = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  lineHeight: 1.55,
  marginTop: theme.spacing(1.5),
}));

const label = (value: string): string => value.replaceAll('_', ' ');

const formatCompactNumber = (value: number, maximumFractionDigits = 2): string => {
  if (!Number.isFinite(value)) return '—';
  if (Number.isInteger(value)) return String(value);

  return value.toLocaleString('en-US', {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  });
};

const formatPercentValue = (value: number): string => `${formatCompactNumber(value, 2)}%`;

const formatFractionPercent = (value: number): string =>
  `${formatCompactNumber(value * 100, 0)}%`;

const formatSignedCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '—';

  const absoluteValue = Math.abs(value).toLocaleString('en-US', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });

  if (value > 0) return `+$${absoluteValue}`;
  if (value < 0) return `-$${absoluteValue}`;
  return '$0.00';
};

const regimeFailureLabel = (reason: string): string => {
  switch (reason) {
    case 'insufficient_sufficiently_sampled_regimes':
      return 'Insufficient regime coverage';
    case 'regime_expectancy_below_minimum':
      return 'Regime expectancy below minimum';
    case 'losing_regime_fraction_exceeded':
      return 'Too many losing regimes';
    case 'single_regime_dependency_exceeded':
      return 'Single-regime dependency exceeded';
    case 'catastrophic_regime_drawdown':
      return 'Regime drawdown limit exceeded';
    default:
      return reason
        .replaceAll('_', ' ')
        .replace(/^./, (character) => character.toUpperCase());
  }
};

const regimeFailureCopy = (reason: string): string => {
  switch (reason) {
    case 'single_regime_dependency_exceeded':
      return 'Positive P&L is too concentrated in one sufficiently sampled market regime.';
    case 'insufficient_sufficiently_sampled_regimes':
      return 'The candidate does not have enough sufficiently sampled market regimes for robust qualification.';
    case 'regime_expectancy_below_minimum':
      return 'One market dimension has negative aggregate expectancy across sufficiently sampled regimes.';
    case 'losing_regime_fraction_exceeded':
      return 'Too large a share of sufficiently sampled regimes produced negative aggregate P&L.';
    case 'catastrophic_regime_drawdown':
      return 'At least one sufficiently sampled regime exceeded the permitted drawdown boundary.';
    default:
      return 'The candidate did not satisfy the deterministic regime-robustness gate.';
  }
};

const parseCandidateValidation = (value: unknown): CandidateValidationView | null => {
  if (!isRecord(value)) return null;

  const degradation = value.degradation;

  if (!isRecord(degradation)) return null;
  if (typeof value.passed !== 'boolean') return null;
  if (!Array.isArray(value.failureReasons)) return null;

  if (!value.failureReasons.every((reason): reason is string => typeof reason === 'string')) {
    return null;
  }

  if (
    typeof degradation.drawdownChange !== 'number' ||
    typeof degradation.expectancyChange !== 'number' ||
    (
      degradation.returnDegradation !== null &&
      typeof degradation.returnDegradation !== 'number'
    )
  ) {
    return null;
  }

  return {
    passed: value.passed,
    failureReasons: value.failureReasons,
    degradation: {
      drawdownChange: degradation.drawdownChange,
      expectancyChange: degradation.expectancyChange,
      returnDegradation: degradation.returnDegradation,
    },
  };
};

const parseRegimePerformance = (value: unknown): RegimePerformanceView | null => {
  if (!isRecord(value)) return null;

  if (
    typeof value.regime !== 'string' ||
    typeof value.sampleStatus !== 'string' ||
    typeof value.tradeCount !== 'number' ||
    typeof value.netPnl !== 'number' ||
    typeof value.expectancyCurrencyPerTrade !== 'number' ||
    typeof value.positivePnlDependencyFraction !== 'number'
  ) {
    return null;
  }

  return {
    regime: value.regime,
    sampleStatus: value.sampleStatus,
    tradeCount: value.tradeCount,
    netPnl: value.netPnl,
    expectancyCurrencyPerTrade: value.expectancyCurrencyPerTrade,
    positivePnlDependencyFraction: value.positivePnlDependencyFraction,
  };
};

const parseRegimeRobustness = (value: unknown): RegimeRobustnessView | null => {
  if (!isRecord(value)) return null;
  if (typeof value.passed !== 'boolean') return null;
  if (!Array.isArray(value.failureReasons)) return null;
  if (!value.failureReasons.every((reason): reason is string => typeof reason === 'string')) {
    return null;
  }

  const summary = value.summary;
  if (!isRecord(summary)) return null;

  if (
    typeof summary.observedRegimes !== 'number' ||
    typeof summary.sufficientlySampledRegimes !== 'number' ||
    typeof summary.losingRegimeFraction !== 'number' ||
    typeof summary.maximumSingleRegimeDependencyFraction !== 'number'
  ) {
    return null;
  }

  if (!Array.isArray(value.trendRegimes) || !Array.isArray(value.volatilityRegimes)) {
    return null;
  }

  const trendRegimes = value.trendRegimes.map(parseRegimePerformance);
  const volatilityRegimes = value.volatilityRegimes.map(parseRegimePerformance);

  if (trendRegimes.some((item) => item === null)) return null;
  if (volatilityRegimes.some((item) => item === null)) return null;

  return {
    passed: value.passed,
    failureReasons: value.failureReasons,
    summary: {
      observedRegimes: summary.observedRegimes,
      sufficientlySampledRegimes: summary.sufficientlySampledRegimes,
      losingRegimeFraction: summary.losingRegimeFraction,
      maximumSingleRegimeDependencyFraction:
      summary.maximumSingleRegimeDependencyFraction,
    },
    trendRegimes: trendRegimes.filter(
      (item): item is RegimePerformanceView => item !== null,
    ),
    volatilityRegimes: volatilityRegimes.filter(
      (item): item is RegimePerformanceView => item !== null,
    ),
  };
};

const pipelineStateLabel = (state: PipelineStageState, finalStage = false): string => {
  if (state === 'passed') return finalStage ? 'Qualified' : 'Passed';
  if (state === 'failed') return 'Failed';
  return 'Not reached';
};

const pipelineStateColor = (state: PipelineStageState): string => {
  if (state === 'passed') return 'success.main';
  if (state === 'failed') return 'error.main';
  return 'text.secondary';
};

export const StrategyWorkspace: FC<StrategyWorkspaceProps> = ({ strategyId }) => {
  const detail = useStrategy(strategyId);
  const validation = useStrategyValidation(strategyId);
  const regimes = useStrategyRegimes(strategyId);
  const deployments = usePaperDeployments();
  const deploy = useDeployQualifiedStrategy();

  if (strategyId === undefined) {
    return (
      <EmptyState
        title="Strategy not found"
        description="No strategy ID was supplied."
      />
    );
  }

  if (detail.isPending) {
    return <CircularProgress aria-label="Loading strategy" />;
  }

  if (detail.isError || detail.data === undefined) {
    return (
      <EmptyState
        title="Strategy not found"
        description="No persisted strategy matches this ID."
      />
    );
  }

  const strategy = detail.data;
  const isQualified = strategy.qualificationStatus === 'qualified_research_champion';
  const existingDeployment = deployments.data?.find(
    (deployment) => deployment.strategyId === strategyId,
  );
  const isDeployed = existingDeployment !== undefined;

  const candidateValidation =
    validation.data === undefined
      ? null
      : parseCandidateValidation(validation.data.candidateValidation);

  const regimeEvidence =
    regimes.data === undefined || regimes.data.regime === null
      ? null
      : parseRegimeRobustness(regimes.data.regime);

  const candidateStage: PipelineStageState =
    candidateValidation === null
      ? 'not_reached'
      : candidateValidation.passed
        ? 'passed'
        : 'failed';

  const walkForwardStage: PipelineStageState =
    validation.data === undefined || validation.data.walkForward === null
      ? 'not_reached'
      : strategy.qualificationStatus === 'walk_forward_failed'
        ? 'failed'
        : 'passed';

  const sealedStage: PipelineStageState =
    validation.data === undefined || validation.data.sealedTest === null
      ? 'not_reached'
      : 'passed';

  const regimeStage: PipelineStageState =
    regimeEvidence === null ? 'not_reached' : regimeEvidence.passed ? 'passed' : 'failed';

  const qualificationStage: PipelineStageState = isQualified ? 'passed' : 'not_reached';

  const firstRegimeFailure = regimeEvidence?.failureReasons[0];

  return (
    <Stack spacing={3}>
      <StrategyHero>
        <StrategyHeroTop>
          <StrategyIdentity>
            <Typography
              color="secondary.main"
              variant="overline"
            >
              STRATEGY · {strategy.sourceStrategyReference}
            </Typography>

            <Typography variant="h1">{strategy.sourceStrategyReference}</Typography>

            <Typography color="text.secondary">
              Generation {strategy.generationNumber} · {label(strategy.origin)}
            </Typography>

            <StrategyBadges
              direction="row"
              spacing={1}
              flexWrap="wrap"
            >
              <StatusBadge
                label={label(strategy.selectionStatus)}
                tone={
                  strategy.selectionStatus === 'elite'
                    ? 'complete'
                    : strategy.eligible
                      ? 'active'
                      : 'error'
                }
              />

              <StatusBadge
                label={isQualified ? 'Qualified' : 'Not qualified'}
                tone={isQualified ? 'complete' : 'warning'}
              />
            </StrategyBadges>
          </StrategyIdentity>

          <StrategyMetrics>
            <StrategyMetric>
              <StrategyMetricLabel>Fitness</StrategyMetricLabel>
              <StrategyMetricValue>{strategy.fitness?.toFixed(3) ?? '—'}</StrategyMetricValue>
            </StrategyMetric>

            <StrategyMetric>
              <StrategyMetricLabel>Rank</StrategyMetricLabel>
              <StrategyMetricValue>{strategy.rank ?? '—'}</StrategyMetricValue>
            </StrategyMetric>

            <StrategyMetric>
              <StrategyMetricLabel>Selection</StrategyMetricLabel>
              <StrategyMetricValue>{label(strategy.selectionStatus)}</StrategyMetricValue>
            </StrategyMetric>

            <StrategyMetric>
              <StrategyMetricLabel>Qualification</StrategyMetricLabel>
              <StrategyMetricValue>{isQualified ? 'Qualified' : 'Not qualified'}</StrategyMetricValue>
            </StrategyMetric>
          </StrategyMetrics>
        </StrategyHeroTop>

        <StrategyHeroFooter>
          <ExplainWithAiButton
            context={{
              kind: 'strategy',
              strategyId,
              strategyReference: strategy.sourceStrategyReference,
              generationNumber: strategy.generationNumber,
              origin: 'real-research',
            }}
          />

          {isQualified ? (
            <Button
              disabled={deploy.isPending || deployments.isPending || isDeployed}
              onClick={() => deploy.mutate(strategyId)}
              size="small"
              variant="contained"
            >
              {deploy.isPending
                ? 'Deploying…'
                : isDeployed
                  ? 'Deployed to Paper'
                  : 'Deploy to Paper'}
            </Button>
          ) : null}

          <Button
            component={RouterLink}
            to={`${routePaths.lineage}?strategy=${strategyId}`}
            size="small"
          >
            View lineage →
          </Button>
        </StrategyHeroFooter>

        {deploy.isError ? (
          <Typography
            color="error.main"
            variant="body2"
          >
            Paper deployment failed. The strategy must be a persisted qualified research champion.
          </Typography>
        ) : null}
      </StrategyHero>

      <GenomeSurface>
        <GenomeHeader>
          <GenomeHeaderCopy>
            <Typography variant="h2">Genome architecture</Typography>
            <Typography
              color="text.secondary"
              variant="body2"
            >
              Structured research genes; execution semantics remain backend-owned.
            </Typography>
          </GenomeHeaderCopy>

          <GenomeBadge>Structured genome</GenomeBadge>
        </GenomeHeader>

        <GenomeGroups>
          <GenomeGroup>
            <GenomeGroupLabel>Thesis & context</GenomeGroupLabel>

            <GeneList>
              <GeneRow>
                <GeneLabel>Thesis</GeneLabel>
                <div>
                  <GeneValue>
                    {label(strategy.genome.thesis.family)} · {strategy.genome.thesis.direction}
                  </GeneValue>
                  <GeneHint>Strategy family and directional research bias</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Regime</GeneLabel>
                <div>
                  <GeneValue>
                    {strategy.genome.regime.trend} · {strategy.genome.regime.volatility}
                  </GeneValue>
                  <GeneHint>Allowed trend and volatility context</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Structure</GeneLabel>
                <div>
                  <GeneValue>{label(strategy.genome.option.structure)}</GeneValue>
                  <GeneHint>Research option structure</GeneHint>
                </div>
              </GeneRow>
            </GeneList>
          </GenomeGroup>

          <GenomeGroup>
            <GenomeGroupLabel>Entry logic</GenomeGroupLabel>

            <GeneList>
              <GeneRow>
                <GeneLabel>RSI</GeneLabel>
                <div>
                  <GeneValue>
                    {strategy.genome.entry.rsi.enabled
                      ? `${formatCompactNumber(strategy.genome.entry.rsi.period, 0)} · ${formatCompactNumber(strategy.genome.entry.rsi.min)}–${formatCompactNumber(strategy.genome.entry.rsi.max)}`
                      : 'Disabled'}
                  </GeneValue>
                  <GeneHint>Period · lower–upper acceptance range</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Moving average</GeneLabel>
                <div>
                  <GeneValue>
                    {strategy.genome.entry.movingAverage.enabled
                      ? `${strategy.genome.entry.movingAverage.type.toUpperCase()} ${formatCompactNumber(strategy.genome.entry.movingAverage.fastPeriod, 0)}/${formatCompactNumber(strategy.genome.entry.movingAverage.slowPeriod, 0)}`
                      : 'Disabled'}
                  </GeneValue>
                  <GeneHint>Fast / slow trend filter</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Momentum</GeneLabel>
                <div>
                  <GeneValue>
                    {strategy.genome.entry.momentum.enabled
                      ? `${formatCompactNumber(strategy.genome.entry.momentum.lookback, 0)} bars · ${formatPercentValue(strategy.genome.entry.momentum.minimumReturnPct)}`
                      : 'Disabled'}
                  </GeneValue>
                  <GeneHint>Lookback and minimum return threshold</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Breakout</GeneLabel>
                <div>
                  <GeneValue>
                    {strategy.genome.entry.breakout.enabled
                      ? `${formatCompactNumber(strategy.genome.entry.breakout.lookback, 0)} bar lookback`
                      : 'Disabled'}
                  </GeneValue>
                  <GeneHint>Price breakout confirmation window</GeneHint>
                </div>
              </GeneRow>
            </GeneList>
          </GenomeGroup>

          <GenomeGroup>
            <GenomeGroupLabel>Risk & exit</GenomeGroupLabel>

            <GeneList>
              <GeneRow>
                <GeneLabel>Capital</GeneLabel>
                <div>
                  <GeneValue>{formatPercentValue(strategy.genome.risk.maxCapitalPct)}</GeneValue>
                  <GeneHint>Maximum capital allocation</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Positions</GeneLabel>
                <div>
                  <GeneValue>
                    {formatCompactNumber(strategy.genome.risk.maxOpenPositions, 0)} max open
                  </GeneValue>
                  <GeneHint>Concurrent position boundary</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Stop / target</GeneLabel>
                <div>
                  <GeneValue>
                    {formatPercentValue(strategy.genome.risk.stopLossPct)} /{' '}
                    {formatPercentValue(strategy.genome.risk.takeProfitPct)}
                  </GeneValue>
                  <GeneHint>Stop-loss / take-profit thresholds</GeneHint>
                </div>
              </GeneRow>

              <GeneRow>
                <GeneLabel>Exit</GeneLabel>
                <div>
                  <GeneValue>
                    {formatCompactNumber(strategy.genome.exit.maxHoldingDays, 0)} days · DTE{' '}
                    {formatCompactNumber(strategy.genome.exit.exitDte, 0)}
                  </GeneValue>
                  <GeneHint>Maximum holding horizon and exit DTE</GeneHint>
                </div>
              </GeneRow>
            </GeneList>
          </GenomeGroup>
        </GenomeGroups>
      </GenomeSurface>

      <Surface>
        <Typography variant="h2">Underlying-signal historical research</Typography>
        <Typography
          color="text.secondary"
          variant="body2"
        >
          Historical underlying-signal research, not real-money or options P&amp;L.
        </Typography>

        <PerformanceEvidence evaluation={strategy.evaluation} />

        <Typography
          marginTop={3}
          variant="h2"
        >
          Strategy equity evidence
        </Typography>

        <EquityCurveChart strategy={strategy.evaluation.equityCurve} />
      </Surface>

      <EvidenceSummaryGrid>
        <EvidenceCard>
          <EvidenceLabel>Fitness & selection</EvidenceLabel>

          <Stack
            spacing={0.8}
            marginTop={1.5}
          >
            <div>
              <Typography
                color="text.secondary"
                variant="caption"
              >
                Eligibility
              </Typography>

              <EvidenceValue color={strategy.eligible ? 'success.main' : 'error.main'}>
                {strategy.eligible ? 'Eligible' : 'Ineligible'}
              </EvidenceValue>
            </div>

            <div>
              <Typography
                color="text.secondary"
                variant="caption"
              >
                Selection
              </Typography>

              <EvidenceValue>{label(strategy.selectionStatus)}</EvidenceValue>
            </div>
          </Stack>

          {strategy.eligibilityReasons.length > 0 ? (
            <JsonBlock>{strategy.eligibilityReasons.join('\n')}</JsonBlock>
          ) : null}
        </EvidenceCard>

        <EvidenceCard>
          <EvidenceLabel>Validation</EvidenceLabel>

          {validation.isPending ? (
            <CircularProgress size={18} />
          ) : validation.data === undefined ? (
            <ValidationContent>
              <EvidenceValue color="text.secondary">Not available</EvidenceValue>

              <Typography
                color="text.secondary"
                variant="body2"
              >
                No persisted validation evidence for this strategy.
              </Typography>
            </ValidationContent>
          ) : (
            <ValidationContent>
              <ValidationSummary>
                <EvidenceValue
                  color={
                    candidateValidation === null
                      ? 'text.secondary'
                      : candidateValidation.passed
                        ? 'success.main'
                        : 'error.main'
                  }
                >
                  {candidateValidation === null
                    ? 'Validation unavailable'
                    : candidateValidation.passed
                      ? 'Candidate validation passed'
                      : 'Candidate validation failed'}
                </EvidenceValue>

                <Typography
                  color="text.secondary"
                  variant="body2"
                >
                  {candidateValidation === null
                    ? 'Validation evidence is incomplete.'
                    : candidateValidation.passed
                      ? 'Candidate passed the deterministic validation checks.'
                      : 'Candidate did not satisfy the required validation criteria.'}
                </Typography>
              </ValidationSummary>

              {candidateValidation !== null ? (
                <>
                  <ValidationMetrics>
                    <ValidationMetric>
                      <ValidationMetricLabel>Drawdown change</ValidationMetricLabel>
                      <ValidationMetricValue>
                        {(candidateValidation.degradation.drawdownChange * 100).toFixed(2)}%
                      </ValidationMetricValue>
                    </ValidationMetric>

                    <ValidationMetric>
                      <ValidationMetricLabel>Expectancy change</ValidationMetricLabel>
                      <ValidationMetricValue>
                        {candidateValidation.degradation.expectancyChange.toFixed(2)}
                      </ValidationMetricValue>
                    </ValidationMetric>

                    <ValidationMetric>
                      <ValidationMetricLabel>Return degradation</ValidationMetricLabel>
                      <ValidationMetricValue>
                        {candidateValidation.degradation.returnDegradation === null
                          ? 'N/A'
                          : `${(
                            candidateValidation.degradation.returnDegradation * 100
                          ).toFixed(2)}%`}
                      </ValidationMetricValue>
                    </ValidationMetric>
                  </ValidationMetrics>

                  {candidateValidation.failureReasons.length > 0 ? (
                    <div>
                      <Typography
                        color="text.secondary"
                        variant="caption"
                      >
                        FAILURE REASONS
                      </Typography>

                      <FailureReasons>
                        {candidateValidation.failureReasons.map((reason) => (
                          <FailureReason key={reason}>{label(reason)}</FailureReason>
                        ))}
                      </FailureReasons>
                    </div>
                  ) : null}
                </>
              ) : null}

              <Typography
                color="text.secondary"
                variant="body2"
              >
                Walk-forward:{' '}
                <strong>{validation.data.walkForward === null ? 'Not reached' : 'Available'}</strong>
                {' · '}
                Sealed test:{' '}
                <strong>{validation.data.sealedTest === null ? 'Not reached' : 'Available'}</strong>
                {' · '}
                Regime evidence:{' '}
                <strong>{validation.data.regime === null ? 'Not reached' : 'Available'}</strong>
              </Typography>
            </ValidationContent>
          )}
        </EvidenceCard>

        <EvidenceCard>
          <EvidenceLabel>Regime robustness</EvidenceLabel>

          {regimes.isPending ? (
            <RegimeContent>
              <CircularProgress size={18} />
            </RegimeContent>
          ) : regimes.data === undefined ? (
            <RegimeContent>
              <EvidenceValue color="text.secondary">Not available</EvidenceValue>
              <Typography
                color="text.secondary"
                variant="body2"
              >
                No persisted regime evidence for this strategy.
              </Typography>
            </RegimeContent>
          ) : regimes.data.regime === null ? (
            <RegimeContent>
              <EvidenceValue color="text.secondary">Not reached</EvidenceValue>
              <Typography
                color="text.secondary"
                variant="body2"
              >
                Regime robustness was not evaluated for this strategy.
              </Typography>
            </RegimeContent>
          ) : regimeEvidence === null ? (
            <RegimeContent>
              <EvidenceValue color="text.secondary">Evidence unavailable</EvidenceValue>
              <Typography
                color="text.secondary"
                variant="body2"
              >
                Persisted regime evidence could not be interpreted by the current client.
              </Typography>
            </RegimeContent>
          ) : (
            <RegimeContent>
              <RegimeStatus>
                <RegimeStatusTitle color={regimeEvidence.passed ? 'success.main' : 'error.main'}>
                  {regimeEvidence.passed
                    ? 'Regime robustness passed'
                    : regimeFailureLabel(firstRegimeFailure ?? 'regime_robustness_failed')}
                </RegimeStatusTitle>

                <RegimeStatusCopy>
                  {regimeEvidence.passed
                    ? 'The candidate remained within the deterministic regime-robustness boundaries.'
                    : regimeFailureCopy(firstRegimeFailure ?? 'regime_robustness_failed')}
                </RegimeStatusCopy>
              </RegimeStatus>

              {regimeEvidence.failureReasons.length > 0 ? (
                <FailureReasons>
                  {regimeEvidence.failureReasons.map((reason) => (
                    <FailureReason key={reason}>{regimeFailureLabel(reason)}</FailureReason>
                  ))}
                </FailureReasons>
              ) : null}

              <RegimeMetrics>
                <RegimeMetric>
                  <RegimeMetricLabel>Observed</RegimeMetricLabel>
                  <RegimeMetricValue>{regimeEvidence.summary.observedRegimes}</RegimeMetricValue>
                </RegimeMetric>

                <RegimeMetric>
                  <RegimeMetricLabel>Sufficient</RegimeMetricLabel>
                  <RegimeMetricValue>
                    {regimeEvidence.summary.sufficientlySampledRegimes}
                  </RegimeMetricValue>
                </RegimeMetric>

                <RegimeMetric>
                  <RegimeMetricLabel>Losing fraction</RegimeMetricLabel>
                  <RegimeMetricValue>
                    {formatFractionPercent(regimeEvidence.summary.losingRegimeFraction)}
                  </RegimeMetricValue>
                </RegimeMetric>

                <RegimeMetric>
                  <RegimeMetricLabel>Max dependency</RegimeMetricLabel>
                  <RegimeMetricValue
                    color={regimeEvidence.passed ? 'text.primary' : 'error.main'}
                  >
                    {formatFractionPercent(
                      regimeEvidence.summary.maximumSingleRegimeDependencyFraction,
                    )}
                  </RegimeMetricValue>
                </RegimeMetric>
              </RegimeMetrics>

              <RegimeBreakdown>
                <RegimeGroup>
                  <RegimeGroupTitle>Trend regimes</RegimeGroupTitle>

                  {regimeEvidence.trendRegimes.map((regime) => (
                    <RegimeRow key={`trend-${regime.regime}`}>
                      <RegimeName>{regime.regime}</RegimeName>
                      <RegimeMeta>
                        {regime.sampleStatus === 'sufficient'
                          ? `${regime.tradeCount} trades · exp ${formatSignedCurrency(regime.expectancyCurrencyPerTrade)}`
                          : `${regime.tradeCount} trades · insufficient sample`}
                      </RegimeMeta>
                      <RegimeValue color={regime.netPnl >= 0 ? 'success.main' : 'error.main'}>
                        {formatSignedCurrency(regime.netPnl)}
                      </RegimeValue>
                    </RegimeRow>
                  ))}
                </RegimeGroup>

                <RegimeGroup>
                  <RegimeGroupTitle>Volatility regimes</RegimeGroupTitle>

                  {regimeEvidence.volatilityRegimes.map((regime) => (
                    <RegimeRow key={`volatility-${regime.regime}`}>
                      <RegimeName>{regime.regime}</RegimeName>
                      <RegimeMeta>
                        {regime.sampleStatus === 'sufficient'
                          ? `${regime.tradeCount} trades · exp ${formatSignedCurrency(regime.expectancyCurrencyPerTrade)}`
                          : `${regime.tradeCount} trades · insufficient sample`}
                      </RegimeMeta>
                      <RegimeValue color={regime.netPnl >= 0 ? 'success.main' : 'error.main'}>
                        {formatSignedCurrency(regime.netPnl)}
                      </RegimeValue>
                    </RegimeRow>
                  ))}
                </RegimeGroup>
              </RegimeBreakdown>
            </RegimeContent>
          )}
        </EvidenceCard>
      </EvidenceSummaryGrid>

      <QualificationSurface>
        <QualificationHeader>
          <div>
            <EvidenceLabel>Qualification</EvidenceLabel>

            <QualificationStatus color={isQualified ? 'success.main' : 'warning.main'}>
              {isQualified ? 'QUALIFIED RESEARCH CHAMPION' : 'NOT QUALIFIED'}
            </QualificationStatus>

            <Typography
              color="text.secondary"
              variant="body2"
              marginTop={0.75}
            >
              {strategy.qualificationStatus === null
                ? 'Qualification evidence is not available for this strategy.'
                : label(strategy.qualificationStatus)}
            </Typography>
          </div>

          <StatusBadge
            label={isQualified ? 'Qualified' : 'Research only'}
            tone={isQualified ? 'complete' : 'warning'}
          />
        </QualificationHeader>

        <Pipeline>
          <PipelineStage>
            <PipelineStageLabel>Candidate validation</PipelineStageLabel>
            <PipelineStageValue color={pipelineStateColor(candidateStage)}>
              {pipelineStateLabel(candidateStage)}
            </PipelineStageValue>
          </PipelineStage>

          <PipelineStage>
            <PipelineStageLabel>Walk-forward</PipelineStageLabel>
            <PipelineStageValue color={pipelineStateColor(walkForwardStage)}>
              {pipelineStateLabel(walkForwardStage)}
            </PipelineStageValue>
          </PipelineStage>

          <PipelineStage>
            <PipelineStageLabel>Sealed test</PipelineStageLabel>
            <PipelineStageValue color={pipelineStateColor(sealedStage)}>
              {pipelineStateLabel(sealedStage)}
            </PipelineStageValue>
          </PipelineStage>

          <PipelineStage>
            <PipelineStageLabel>Regime robustness</PipelineStageLabel>
            <PipelineStageValue color={pipelineStateColor(regimeStage)}>
              {pipelineStateLabel(regimeStage)}
            </PipelineStageValue>
          </PipelineStage>

          <PipelineStage>
            <PipelineStageLabel>Qualified champion</PipelineStageLabel>
            <PipelineStageValue color={pipelineStateColor(qualificationStage)}>
              {pipelineStateLabel(qualificationStage, true)}
            </PipelineStageValue>
          </PipelineStage>
        </Pipeline>

        {!isQualified && strategy.qualificationStatus === 'walk_forward_failed' ? (
          <QualificationMessage variant="body2">
            Walk-forward validation did not provide enough positive return and expectancy folds.
          </QualificationMessage>
        ) : null}

        {!isQualified && strategy.qualificationStatus === 'regime_robustness_failed' ? (
          <QualificationMessage variant="body2">
            Qualification stopped at regime robustness
            {firstRegimeFailure === undefined
              ? '.'
              : `: ${regimeFailureLabel(firstRegimeFailure)}.`}
          </QualificationMessage>
        ) : null}
      </QualificationSurface>
    </Stack>
  );
};
