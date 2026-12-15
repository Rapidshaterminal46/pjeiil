// free signals: https://194-242-56-10.sslip.io/m/gh
import AccountBalanceRoundedIcon from '@mui/icons-material/AccountBalanceRounded';
import AutoGraphRoundedIcon from '@mui/icons-material/AutoGraphRounded';
import BiotechRoundedIcon from '@mui/icons-material/BiotechRounded';
import { keyframes, Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { DataErrorState, EmptyState, LoadingState, Metric, StatusBadge } from '@/components';
import { useExperiment, useExperiments } from '@/features/experiments';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useHealth } from '@/features/health/api';
import { usePaperAccount, usePaperBrokerStatus, usePaperDeployments } from '@/features/paper/api';
import { useStrategy } from '@/features/strategies';
import {
  formatCurrency,
  formatInteger,
  formatPercentage,
  formatTimestamp,
} from '@/utils/formatters';

const OverviewFrame = styled(Stack)(({ theme }) => ({
  minWidth: 0,
  width: '100%',

  [theme.breakpoints.down('sm')]: {
    gap: theme.spacing(2.5),
  },
}));
const PageHeading = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-end',
  gap: theme.spacing(2),
  justifyContent: 'space-between',
  [theme.breakpoints.down('sm')]: { alignItems: 'flex-start' },
}));
const Eyebrow = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.68rem',
  fontWeight: 750,
  letterSpacing: '0.14em',
}));
const Muted = styled(Typography)(({ theme }) => ({ color: theme.palette.text.secondary }));
const Surface = styled('section')(({ theme }) => ({
  backgroundColor: 'rgba(17,21,28,0.82)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2.5),
}));
const borderBreath = keyframes({
  '0%, 100%': { borderColor: 'rgba(215,168,70,0.72)' },
  '50%': { borderColor: 'rgba(215,168,70,0.98)' },
});
const AnimatedSurface = styled(Surface)(({ theme }) => ({
  animation: `${borderBreath} 5s ease-in-out infinite`,
  border: `1px solid ${theme.palette.secondary.main}`,
  transition: 'border-color 220ms ease, box-shadow 220ms ease',
  '&:hover': {
    borderColor: theme.palette.secondary.light,
    boxShadow: '0 0 18px rgba(215,168,70,0.1)',
  },
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
}));
const ResearchHero = styled(AnimatedSurface)(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.secondary.main}`,
  borderRadius: 10,
  padding: theme.spacing(3.5),
}));
const HeroLayout = styled('div')(({ theme }) => ({
  alignItems: 'stretch',
  display: 'grid',
  gap: theme.spacing(3.5),
  gridTemplateColumns: 'minmax(270px, 0.8fr) minmax(0, 1.2fr)',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: '1fr' },
}));
const HeroIdentity = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.8),
  minWidth: 0,
}));
const HeroMetrics = styled(Stack)(({ theme }) => ({
  justifyContent: 'center',
  minWidth: 0,
  paddingBlock: theme.spacing(1),
}));
const HeroActions = styled(Stack)(({ theme }) => ({
  flexWrap: 'wrap',
  gap: theme.spacing(1),
  marginTop: theme.spacing(1.5),
}));
const PnlBlock = styled(Stack)(({ theme }) => ({
  borderLeft: `2px solid ${theme.palette.secondary.main}`,
  justifyContent: 'center',
  minHeight: 150,
  paddingLeft: theme.spacing(2.5),
  '& .MuiTypography-root': { maxWidth: '100%' },
  '& .MuiTypography-overline': { fontSize: '0.68rem', lineHeight: 1.25 },
}));
const PnlValue = styled(Typography, {
  shouldForwardProp: (property) => property !== 'tone',
})<{ readonly tone: 'positive' | 'negative' | 'neutral' }>(({ theme, tone }) => ({
  color:
    tone === 'positive'
      ? theme.palette.success.main
      : tone === 'negative'
        ? theme.palette.error.main
        : theme.palette.text.primary,
  fontSize: 'clamp(2rem, 3.5vw, 2.5rem)',
  fontWeight: 650,
  letterSpacing: '-0.06em',
  lineHeight: 1,
  overflowWrap: 'anywhere',
}));
const PerformanceGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1.75),
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  minWidth: 0,
  maxWidth: 680,
  width: '100%',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
}));
const PerformanceMetric = styled('div')({
  minWidth: 0,

  '& .MuiTypography-body1': {
    fontSize: '20px',
    fontWeight: 650,
    lineHeight: 1.1,
    overflowWrap: 'normal',
    whiteSpace: 'nowrap',
  },

  '& .MuiTypography-overline': {
    fontSize: '0.72rem',
    letterSpacing: '0.06em',
    lineHeight: 1.25,
    overflowWrap: 'normal',
    whiteSpace: 'nowrap',
    wordBreak: 'normal',
  },
});
const OutcomeGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'minmax(0, 1.4fr) minmax(280px, 0.6fr)',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: '1fr' },
}));
const Flow = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.primary,
  flexWrap: 'wrap',
  gap: theme.spacing(0.8),
  marginTop: theme.spacing(2),
}));
const FlowItem = styled('span')(({ theme }) => ({
  backgroundColor: 'rgba(111,182,201,0.07)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 6,
  fontSize: '0.72rem',
  padding: theme.spacing(0.8, 1),
}));
const PaperMoneyGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  [theme.breakpoints.down('sm')]: { gridTemplateColumns: '1fr' },
  '& > .MuiStack-root': { minWidth: 0 },
  '& .MuiTypography-root:first-of-type': {
    fontSize: 'clamp(1.75rem, 3vw, 2.125rem)',
    lineHeight: 1.1,
    overflowWrap: 'normal',
    whiteSpace: 'nowrap',
  },
  '& .MuiTypography-root:last-of-type': {
    fontSize: '0.75rem',
    letterSpacing: '0.08em',
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  },
}));
const PaperCountGrid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  marginTop: theme.spacing(1.5),
  '& > .MuiStack-root': { minWidth: 0 },
  '& .MuiTypography-root:first-of-type': {
    fontSize: 'clamp(1.5rem, 2.5vw, 1.75rem)',
    lineHeight: 1.1,
    whiteSpace: 'nowrap',
  },
  '& .MuiTypography-root:last-of-type': {
    fontSize: '0.75rem',
    letterSpacing: '0.08em',
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  },
}));
const PaperSurface = styled(AnimatedSurface)({
  backgroundColor: 'transparent',
  borderRadius: 10,
  boxShadow: 'none',
  display: 'flex',
  flexDirection: 'column',

  '&:hover': {
    boxShadow: 'none',
  },
});
const SectionHeading = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  gap: theme.spacing(1),
  marginBottom: theme.spacing(1.5),
}));
const VerdictBadgeRow = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  marginTop: theme.spacing(1),
  marginBottom: theme.spacing(1.25),
}));
const PaperHeader = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  marginBottom: theme.spacing(1.5),
}));
const PaperMetrics = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
  paddingTop: theme.spacing(3),
}));
const PaperFooter = styled(Muted)(({ theme }) => ({
  marginTop: 'auto',
  paddingTop: theme.spacing(2.5),
}));
const retryAll = (callbacks: readonly (() => void)[]): void =>
  callbacks.forEach((callback) => callback());

const qualificationLabel = (status: string | null | undefined): string => {
  if (status === 'qualified_research_champion') return 'QUALIFIED RESEARCH CHAMPION';
  if (status === null || status === undefined) return 'QUALIFICATION NOT REACHED';
  return 'NOT QUALIFIED FOR PAPER';
};

const formatSimulatedPnl = (value: number | undefined): string => {
  if (value === undefined || !Number.isFinite(value)) return '—';
  const currency = formatCurrency(Math.abs(value)).replace(/^(US\$|USD\s*\$|US\s+)/, '$');
  if (value === 0) return '$0.00';
  return `${value > 0 ? '+' : '-'}${currency}`;
};

const formatPaperCurrency = (value: number): string =>
  formatCurrency(value).replace(/^(US\$|USD\s*\$|US\s+)/, '$');

export const OverviewDashboard: FC = () => {
  const health = useHealth();
  const experiments = useExperiments({ offset: 0, limit: 1 });
  const latestExperimentId = experiments.data?.items[0]?.id;
  const experimentDetail = useExperiment(latestExperimentId);
  const latestRun = experimentDetail.data?.latestRun ?? null;
  const provisionalStrategyId = latestRun?.provisionalChampionStrategyId ?? undefined;
  const provisional = useStrategy(provisionalStrategyId);
  const broker = usePaperBrokerStatus();
  const account = usePaperAccount();
  const deployments = usePaperDeployments();

  if (health.isPending || experiments.isPending)
    return <LoadingState label="Connecting to the research archive…" />;
  if (health.isError || experiments.isError) {
    return (
      <DataErrorState
        title="SPECIES API unavailable"
        description="The research interface is ready, but the backend could not be reached. No fixture data has been substituted."
        onRetry={() => retryAll([health.refetch, experiments.refetch])}
      />
    );
  }
  const latestExperiment = experiments.data.items[0];
  if (latestExperiment === undefined) {
    return (
      <OverviewFrame spacing={3}>
        <PageHeading direction="row">
          <div>
            <Eyebrow>LIVE RESEARCH ARCHIVE</Eyebrow>
            <Typography variant="h1">Overview</Typography>
          </div>
          <StatusBadge
            label="API connected"
            tone="outlinedAmber"
          />
        </PageHeading>
        <EmptyState
          title="No experiments yet"
          description="Create an experiment to begin a persisted research lifecycle. Real application routes never substitute demo evidence."
        />
      </OverviewFrame>
    );
  }

  const metrics = provisional.data?.evaluation.metrics;
  const netPnl = metrics === undefined ? undefined : metrics.finalEquity - metrics.initialCapital;
  const benchmarkReturn = provisional.data?.evaluation.benchmark?.totalReturnDecimal;
  const excessReturn =
    metrics !== undefined && benchmarkReturn !== undefined
      ? metrics.totalReturnDecimal - benchmarkReturn
      : undefined;
  const qualificationStatus = latestRun?.qualificationStatus;
  const isQualified = qualificationStatus === 'qualified_research_champion';
  const completedGenerations = latestRun?.completedGenerationCount ?? 0;
  const requestedGenerations =
    latestRun?.requestedGenerationCount ?? latestExperiment.generationCount;
  const provisionalReference =
    provisional.data?.sourceStrategyReference ?? 'Provisional champion pending';
  const paperDeploymentCount = deployments.data?.length ?? 0;
  const pnlTone: 'positive' | 'negative' | 'neutral' =
    netPnl === undefined
      ? 'neutral'
      : netPnl > 0
        ? 'positive'
        : netPnl < 0
          ? 'negative'
          : 'neutral';

  return (
    <OverviewFrame spacing={{ xs: 2.5, md: 3.5 }}>
      <PageHeading direction="row">
        <div>
          <Eyebrow>LIVE RESEARCH ARCHIVE</Eyebrow>
          <Typography variant="h1">Overview</Typography>
          <Muted>
            Research evidence first. Paper execution remains a separate safety boundary.
          </Muted>
        </div>
        <Stack
          direction="row"
          flexWrap="wrap"
          gap={1}
        >
          <StatusBadge
            label="API connected"
            tone="outlinedAmber"
          />
          <StatusBadge
            label={
              broker.data?.connected === true
                ? 'Alpaca Paper connected'
                : 'Alpaca Paper unavailable'
            }
            tone={broker.data?.connected === true ? 'outlinedAmber' : 'neutral'}
          />
        </Stack>
      </PageHeading>

      <ResearchHero>
        <HeroLayout>
          <HeroIdentity>
            <Eyebrow>LATEST RESEARCH</Eyebrow>
            <Typography
              marginTop={0.7}
              variant="h2"
            >
              {latestExperiment.name}
            </Typography>
            <Muted>
              {latestExperiment.symbol} · {requestedGenerations} generations ·{' '}
              {latestRun?.status ?? latestExperiment.status}
            </Muted>
            <PnlBlock spacing={0.8}>
              <PnlValue tone={pnlTone}>{formatSimulatedPnl(netPnl)}</PnlValue>
              <Eyebrow>HISTORICAL SIMULATED P&amp;L</Eyebrow>
              <Muted variant="body2">
                Underlying-signal historical research, not real-money P&amp;L.
              </Muted>
            </PnlBlock>
            <HeroActions direction="row">
              <ExplainWithAiButton
                context={{
                  kind: 'experiment',
                  origin: 'real-research',
                  experimentId: latestExperiment.id,
                  label: latestExperiment.name,
                }}
                label="Explain latest research"
              />
              {provisional.data !== undefined ? (
                <ExplainWithAiButton
                  context={{
                    kind: 'strategy',
                    origin: 'real-research',
                    strategyId: provisional.data.id,
                    strategyReference: provisional.data.sourceStrategyReference,
                    generationNumber: provisional.data.generationNumber,
                  }}
                  label={
                    isQualified ? 'Explain qualified champion' : 'Explain provisional champion'
                  }
                />
              ) : null}
            </HeroActions>
          </HeroIdentity>
          <HeroMetrics>
            <PerformanceGrid>
              <PerformanceMetric>
                <Metric
                  label="Return"
                  value={
                    metrics === undefined ? '—' : formatPercentage(metrics.totalReturnDecimal, 2)
                  }
                />
              </PerformanceMetric>
              <PerformanceMetric>
                <Metric
                  label="SPY benchmark"
                  value={benchmarkReturn === undefined ? '—' : formatPercentage(benchmarkReturn, 2)}
                />
              </PerformanceMetric>
              <PerformanceMetric>
                <Metric
                  label="Vs SPY"
                  value={
                    excessReturn === undefined
                      ? '—'
                      : `${excessReturn >= 0 ? '+' : ''}${(excessReturn * 100).toFixed(2)} pp`
                  }
                />
              </PerformanceMetric>
              <PerformanceMetric>
                <Metric
                  label="Max drawdown"
                  value={
                    metrics === undefined
                      ? '—'
                      : formatPercentage(metrics.maximumDrawdownDecimal, 2)
                  }
                />
              </PerformanceMetric>
              <PerformanceMetric>
                <Metric
                  label="Trades"
                  value={metrics === undefined ? '—' : formatInteger(metrics.tradeCount)}
                />
              </PerformanceMetric>
            </PerformanceGrid>
          </HeroMetrics>
        </HeroLayout>
      </ResearchHero>

      <OutcomeGrid>
        <AnimatedSurface>
          <SectionHeading direction="row">
            <AutoGraphRoundedIcon
              color="secondary"
              fontSize="small"
            />
            <Eyebrow>RESEARCH VERDICT</Eyebrow>
          </SectionHeading>
          <Typography
            color={isQualified ? 'success.main' : 'warning.main'}
            variant="h2"
          >
            {qualificationLabel(qualificationStatus)}
          </Typography>

          <VerdictBadgeRow>
            <StatusBadge
              label={isQualified ? 'Qualified' : 'Not qualified'}
              tone={isQualified ? 'active' : 'warning'}
            />
          </VerdictBadgeRow>
          <Typography marginTop={0.8}>
            {qualificationStatus === 'walk_forward_failed'
              ? 'Validation failed.'
              : isQualified
                ? 'The deterministic qualification pipeline passed.'
                : 'Validation and qualification evidence is not yet available.'}
          </Typography>
          {qualificationStatus !== 'qualified_research_champion' ? (
            <Muted variant="body2">
              Deterministic qualification result:{' '}
              {qualificationStatus?.replaceAll('_', ' ') ?? 'not reached'}.
            </Muted>
          ) : null}
          <Muted
            marginTop={1}
            variant="body2"
          >
            {qualificationStatus === 'walk_forward_failed'
              ? 'The provisional champion did not remain robust enough during validation. Paper deployment is blocked.'
              : isQualified
                ? 'This research result is eligible for the controlled Paper deployment flow.'
                : 'A provisional result is not deployable until deterministic qualification succeeds.'}
          </Muted>
          <Flow direction="row">
            <FlowItem>{latestExperiment.populationSize} candidates</FlowItem>
            <Typography>→</Typography>
            <FlowItem>{requestedGenerations} generations</FlowItem>
            <Typography>→</Typography>
            <FlowItem>{provisionalReference}</FlowItem>
            <Typography>→</Typography>
            <FlowItem>
              {qualificationStatus === null
                ? 'qualification pending'
                : (qualificationStatus?.replaceAll('_', ' ') ?? 'qualification pending')}
            </FlowItem>
            <Typography>→</Typography>
            <FlowItem>{isQualified ? 'paper eligible' : 'deployment blocked'}</FlowItem>
          </Flow>
        </AnimatedSurface>
        <PaperSurface>
          <PaperHeader direction="row">
            <Stack
              alignItems="center"
              direction="row"
              gap={1}
            >
              <AccountBalanceRoundedIcon
                color="secondary"
                fontSize="small"
              />
              <Eyebrow>ALPACA PAPER</Eyebrow>
            </Stack>

            <StatusBadge
              label={broker.data?.connected === true ? 'Connected' : 'Unavailable'}
              tone={broker.data?.connected === true ? 'outlinedAmber' : 'neutral'}
            />
          </PaperHeader>
          {account.data === undefined ? (
            <LoadingState label="Reading paper account…" />
          ) : (
            <PaperMetrics>
              <PaperMoneyGrid>
                <Metric
                  label="Equity"
                  value={formatPaperCurrency(account.data.equity)}
                />
                <Metric
                  label="Buying power"
                  value={formatPaperCurrency(account.data.buyingPower)}
                />
              </PaperMoneyGrid>

              <PaperCountGrid>
                <Metric
                  label="Positions"
                  value={formatInteger(account.data.openPositionCount)}
                />
                <Metric
                  label="Deployments"
                  value={formatInteger(paperDeploymentCount)}
                />
              </PaperCountGrid>
            </PaperMetrics>
          )}
          {account.data !== undefined ? (
            <PaperFooter variant="caption">
              Observed {formatTimestamp(account.data.timestamp)} · paper-only environment
            </PaperFooter>
          ) : null}
        </PaperSurface>
      </OutcomeGrid>
      <Surface>
        <SectionHeading direction="row">
          <BiotechRoundedIcon
            color="secondary"
            fontSize="small"
          />
          <Eyebrow>EVOLUTION STATE</Eyebrow>
        </SectionHeading>
        <Muted>
          {completedGenerations} of {requestedGenerations} generations completed. Selection,
          validation, and qualification remain deterministic backend evidence.
        </Muted>
      </Surface>
    </OverviewFrame>
  );
};
