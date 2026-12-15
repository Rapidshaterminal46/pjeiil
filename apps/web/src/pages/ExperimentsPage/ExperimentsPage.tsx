// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { AppPagination, EmptyState } from '@/components';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useRunGenerations } from '@/features/evolution/api';
import {
  useExperiment,
  useExperimentRun,
  useExperiments,
  useRunExperiment,
} from '@/features/experiments/api';
import { routePaths } from '@/router';
import { Button, CircularProgress, LinearProgress, Stack, Typography, styled } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { FC } from 'react';
import { useState, useEffect } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';

const EXPERIMENTS_PAGE_SIZE = 4;

const LIVE_PIPELINE_STEPS = [
  {
    phase: 'preparing',
    label: 'Preparing research',
    description: 'Resolve and fingerprint the historical dataset.',
  },
  {
    phase: 'evolution',
    label: 'Evolution',
    description: 'Evaluate, select, reproduce, and persist each generation.',
  },
  {
    phase: 'stability_selection',
    label: 'Nested holdout selection',
    description: 'Screen final candidates on research data never exposed to evolution.',
  },
  {
    phase: 'candidate_validation',
    label: 'Candidate validation',
    description: 'Test the provisional champion on unseen validation data.',
  },
  {
    phase: 'walk_forward',
    label: 'Walk-forward',
    description: 'Run robustness folds inside the validation partition.',
  },
  {
    phase: 'sealed_test',
    label: 'Sealed test',
    description: 'Evaluate the untouched sealed test partition.',
  },
  {
    phase: 'regime_robustness',
    label: 'Regime robustness',
    description: 'Test the candidate across persisted market regimes.',
  },
  {
    phase: 'qualification',
    label: 'Qualification',
    description: 'Apply the final research qualification gate.',
  },
] as const;

type PipelineState = 'complete' | 'active' | 'failed' | 'skipped' | 'waiting';

const Surface = styled('section')(({ theme }) => ({
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2.5),
}));

const Grid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
}));

const ExperimentList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.5),
  width: '100%',
}));

const Metric = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(1),
}));

const ExperimentRow = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  gap: theme.spacing(3),
  alignItems: 'start',

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr',
  },
}));

const ExperimentMeta = styled(Stack)({
  alignItems: 'flex-end',
  minWidth: 220,
});

const NewExperimentAction = styled('div')(({ theme }) => ({
  alignSelf: 'flex-end',

  '& .MuiButton-root': {
    minHeight: 36,
    height: 36,
    padding: theme.spacing(0.5, 1.5),
    borderRadius: 8,
    fontSize: '0.78rem',
    lineHeight: 1,
    whiteSpace: 'nowrap',
    width: 'fit-content',
  },
}));

const DetailSections = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'minmax(0, 1.45fr) minmax(310px, 0.55fr)',

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr',
  },
}));

const LiveResearchPanel = styled('div')(({ theme }) => ({
  border: `1px solid ${alpha(theme.palette.secondary.main, 0.42)}`,
  borderRadius: 10,
  marginTop: theme.spacing(2),
  padding: theme.spacing(2),
  backgroundColor: alpha(theme.palette.secondary.main, 0.025),
}));

const LiveHeader = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  alignItems: 'start',
  gap: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: '1fr',
  },
}));

const LiveStatusLine = styled('div')(({ theme }) => ({
  display: 'flex',
  gap: theme.spacing(1),
  alignItems: 'center',
  minWidth: 0,
}));

const LiveDot = styled('span')(({ theme }) => ({
  display: 'inline-block',
  width: 8,
  height: 8,
  flexShrink: 0,
  borderRadius: '50%',
  backgroundColor: theme.palette.secondary.main,
  boxShadow: `0 0 0 4px ${alpha(theme.palette.secondary.main, 0.12)}`,
  animation: 'speciesLivePulse 1.6s ease-in-out infinite',

  '@keyframes speciesLivePulse': {
    '0%, 100%': {
      opacity: 0.55,
      transform: 'scale(0.9)',
    },
    '50%': {
      opacity: 1,
      transform: 'scale(1.08)',
    },
  },

  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
  },
}));

const PhaseBadge = styled('div')(({ theme }) => ({
  width: 'fit-content',
  border: `1px solid ${alpha(theme.palette.secondary.main, 0.5)}`,
  borderRadius: 999,
  padding: theme.spacing(0.4, 1),
  color: theme.palette.secondary.main,
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
}));

const ProgressHeader = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'space-between',
  gap: theme.spacing(2),
  marginTop: theme.spacing(2),
  marginBottom: theme.spacing(0.75),
}));

const ResearchProgressBar = styled(LinearProgress)(({ theme }) => ({
  height: 5,
  borderRadius: 999,
  backgroundColor: alpha(theme.palette.secondary.main, 0.09),

  '& .MuiLinearProgress-bar': {
    borderRadius: 999,
    backgroundColor: theme.palette.secondary.main,
    transition: 'transform 300ms ease',
  },
}));

const LiveMetrics = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: theme.spacing(1),
  marginTop: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
}));

const LiveMetric = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${alpha(theme.palette.secondary.main, 0.28)}`,
  paddingTop: theme.spacing(1),
  minWidth: 0,
}));

const GenerationProgress = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
  marginTop: theme.spacing(2),
}));

const GenerationPoint = styled('div')(({ theme }) => ({
  position: 'relative',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  padding: theme.spacing(1.25),
  minHeight: 92,
  transition: 'border-color 180ms ease, background-color 180ms ease, transform 180ms ease',

  '&[data-current="true"]': {
    borderColor: alpha(theme.palette.secondary.main, 0.75),
    backgroundColor: alpha(theme.palette.secondary.main, 0.055),
    animation: 'generationPulse 1.8s ease-in-out infinite',
  },

  '@keyframes generationPulse': {
    '0%, 100%': {
      boxShadow: `0 0 0 0 ${alpha(theme.palette.secondary.main, 0)}`,
    },
    '50%': {
      boxShadow: `0 0 0 3px ${alpha(theme.palette.secondary.main, 0.08)}`,
    },
  },

  '@media (prefers-reduced-motion: reduce)': {
    '&[data-current="true"]': {
      animation: 'none',
    },
  },
}));

const GenerationValue = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '1.1rem',
  fontWeight: 700,
}));

const Pipeline = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0),
  marginTop: theme.spacing(2),
}));

const PipelineRow = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: '18px minmax(0, 1fr)',
  columnGap: theme.spacing(1.25),
  minHeight: 74,
}));

const PipelineRail = styled('div')(({ theme }) => ({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',

  '&::after': {
    content: '""',
    width: 1,
    flex: 1,
    marginTop: theme.spacing(0.75),
    backgroundColor: alpha(theme.palette.secondary.main, 0.2),
  },

  '[data-last="true"] &::after': {
    display: 'none',
  },
}));

const PipelineMarker = styled('span')(({ theme }) => ({
  display: 'block',
  width: 11,
  height: 11,
  marginTop: 4,
  borderRadius: '50%',
  border: `1px solid ${alpha(theme.palette.text.secondary, 0.45)}`,
  backgroundColor: 'transparent',
  transition: 'all 180ms ease',

  '&[data-state="complete"]': {
    borderColor: alpha(theme.palette.secondary.main, 0.75),
    backgroundColor: alpha(theme.palette.secondary.main, 0.68),
  },

  '&[data-state="active"]': {
    borderColor: theme.palette.secondary.main,
    backgroundColor: theme.palette.secondary.main,
    boxShadow: `0 0 0 5px ${alpha(theme.palette.secondary.main, 0.1)}`,
    animation: 'pipelinePulse 1.6s ease-in-out infinite',
  },

  '&[data-state="failed"]': {
    borderColor: theme.palette.error.main,
    backgroundColor: alpha(theme.palette.error.main, 0.18),
    boxShadow: `0 0 0 4px ${alpha(theme.palette.error.main, 0.07)}`,
  },

  '&[data-state="skipped"]': {
    borderColor: alpha(theme.palette.text.secondary, 0.28),
    backgroundColor: 'transparent',
    opacity: 0.55,
  },

  '@keyframes pipelinePulse': {
    '0%, 100%': {
      boxShadow: `0 0 0 3px ${alpha(theme.palette.secondary.main, 0.06)}`,
    },
    '50%': {
      boxShadow: `0 0 0 6px ${alpha(theme.palette.secondary.main, 0.12)}`,
    },
  },

  '@media (prefers-reduced-motion: reduce)': {
    '&[data-state="active"]': {
      animation: 'none',
    },
  },
}));

const PipelineContent = styled('div')(({ theme }) => ({
  paddingBottom: theme.spacing(1.5),
}));

const PipelineStateLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.68rem',
  letterSpacing: '0.05em',
  textTransform: 'uppercase',

  '&[data-state="failed"]': {
    color: theme.palette.error.main,
  },

  '&[data-state="complete"]': {
    color: theme.palette.secondary.main,
  },

  '&[data-state="skipped"]': {
    opacity: 0.6,
  },
}));

const PipelineTitle = styled(Typography)(({ theme }) => ({
  fontSize: '1.45rem',
  fontWeight: 400,
  lineHeight: 1.2,
  letterSpacing: '-0.015em',

  [theme.breakpoints.down('sm')]: {
    fontSize: '1.3rem',
  },
}));

const formatPhase = (phase: string | undefined): string => {
  if (phase === undefined) return 'Waiting';
  return phase.replaceAll('_', ' ');
};

const getRunActivity = (
  phase: string | undefined,
  status: string | undefined,
  completedGenerationCount: number,
  requestedGenerationCount: number,
): string => {
  if (status === 'completed') return 'Research run completed.';
  if (status === 'extinct') return 'Evolution stopped because the population became extinct.';
  if (status === 'failed') return 'Research pipeline failed safely.';
  if (status === 'cancelled') return 'Research run was cancelled.';

  switch (phase) {
    case 'preparing':
      return 'Preparing dataset and reproducibility metadata.';

    case 'evolution':
      if (completedGenerationCount >= requestedGenerationCount) {
        return 'Evolution complete. Finalizing the provisional champion.';
      }

      return `Evaluating generation G${completedGenerationCount}.`;

    case 'stability_selection':
      return 'Screening final candidates on the nested unseen research holdout.';

    case 'candidate_validation':
      return 'Testing the provisional champion on unseen validation data.';

    case 'walk_forward':
      return 'Running walk-forward robustness folds.';

    case 'sealed_test':
      return 'Evaluating the untouched sealed test partition.';

    case 'qualification':
      return 'Applying regime and qualification gates.';

    case 'finished':
      return 'Research pipeline finished.';

    default:
      return 'Waiting for research execution.';
  }
};

const getPipelineStateLabel = (state: PipelineState): string => {
  switch (state) {
    case 'complete':
      return 'Complete';

    case 'active':
      return 'Running';

    case 'failed':
      return 'Failed';

    case 'skipped':
      return 'Not reached';

    case 'waiting':
      return 'Waiting';
  }
};

export const ExperimentsPage: FC = () => {
  const { experimentId } = useParams();

  const [page, setPage] = useState(1);

  const list = useExperiments({
    offset: (page - 1) * EXPERIMENTS_PAGE_SIZE,
    limit: EXPERIMENTS_PAGE_SIZE,
  });

  const detail = useExperiment(experimentId);
  const { refetch: refetchExperimentDetail } = detail;
  const runExperiment = useRunExperiment(experimentId ?? '');

  const detailLatestRun = detail.data?.latestRun;

  const isStartingRun = runExperiment.isPending;

  const runId = isStartingRun ? undefined : (runExperiment.data?.id ?? detailLatestRun?.id);

  const run = useExperimentRun(experimentId, runId);

  const currentRun = isStartingRun
    ? null
    : (run.data ?? runExperiment.data ?? detailLatestRun ?? null);

  const isLiveRun = currentRun?.status === 'queued' || currentRun?.status === 'running';

  const shouldPollGenerations = isStartingRun || isLiveRun;

  const generations = useRunGenerations(
    experimentId,
    runId,
    0,
    50,
    shouldPollGenerations,
    currentRun?.completedGenerationCount,
  );

  useEffect(() => {
    const status = run.data?.status;

    const isTerminal =
      status === 'completed' ||
      status === 'extinct' ||
      status === 'failed' ||
      status === 'cancelled';

    if (!isTerminal) {
      return;
    }

    void refetchExperimentDetail();
  }, [run.data?.status, refetchExperimentDetail]);

  if (experimentId !== undefined) {
    if (detail.isPending) {
      return <CircularProgress aria-label="Loading experiment" />;
    }

    if (detail.isError || detail.data === undefined) {
      return (
        <EmptyState
          title="Experiment not found"
          description="No persisted experiment matches this ID."
        />
      );
    }

    const { experiment } = detail.data;

    const generationItems = generations.data?.items ?? [];

    const latestGeneration = generationItems.at(-1);

    const bestGeneration = generationItems
      .filter((generation) => generation.bestFitness !== null)
      .reduce<(typeof generationItems)[number] | undefined>((best, generation) => {
        if (best === undefined) {
          return generation;
        }

        return (generation.bestFitness ?? 0) > (best.bestFitness ?? 0) ? generation : best;
      }, undefined);

    const requestedGenerationCount =
      currentRun?.requestedGenerationCount ?? experiment.generationCount;

    const completedGenerationCount = currentRun?.completedGenerationCount ?? 0;

    const progressPercent =
      requestedGenerationCount <= 0
        ? 0
        : Math.min(100, Math.round((completedGenerationCount / requestedGenerationCount) * 100));

    const displayPhase = isStartingRun ? 'preparing' : currentRun?.phase;

    const pipelineIsLive = isStartingRun || isLiveRun;

    const activePhaseIndex = LIVE_PIPELINE_STEPS.findIndex((step) => step.phase === displayPhase);

    const qualificationStatus = currentRun?.qualificationStatus ?? null;

    const isTerminalRun =
      currentRun?.status === 'completed' ||
      currentRun?.status === 'extinct' ||
      currentRun?.status === 'failed' ||
      currentRun?.status === 'cancelled';

    const getPipelineState = (
      stepPhase: (typeof LIVE_PIPELINE_STEPS)[number]['phase'],
      index: number,
    ): PipelineState => {
      if (isStartingRun) {
        return stepPhase === 'preparing' ? 'active' : 'waiting';
      }

      if (isLiveRun) {
        if (index < activePhaseIndex) {
          return 'complete';
        }

        if (index === activePhaseIndex) {
          return 'active';
        }

        return 'waiting';
      }

      if (!isTerminalRun) {
        return 'waiting';
      }

      if (
        qualificationStatus === 'validation_failed' ||
        qualificationStatus === 'candidate_validation_failed'
      ) {
        if (
          stepPhase === 'preparing' ||
          stepPhase === 'evolution' ||
          stepPhase === 'stability_selection'
        ) {
          return 'complete';
        }

        if (stepPhase === 'candidate_validation') {
          return 'failed';
        }

        return 'skipped';
      }

      if (qualificationStatus === 'walk_forward_failed') {
        if (
          stepPhase === 'preparing' ||
          stepPhase === 'evolution' ||
          stepPhase === 'stability_selection' ||
          stepPhase === 'candidate_validation'
        ) {
          return 'complete';
        }

        if (stepPhase === 'walk_forward') {
          return 'failed';
        }

        return 'skipped';
      }

      if (
        qualificationStatus === 'regime_robustness_failed' ||
        qualificationStatus === 'regime_validation_failed'
      ) {
        if (
          stepPhase === 'preparing' ||
          stepPhase === 'evolution' ||
          stepPhase === 'stability_selection' ||
          stepPhase === 'candidate_validation' ||
          stepPhase === 'walk_forward' ||
          stepPhase === 'sealed_test'
        ) {
          return 'complete';
        }

        if (stepPhase === 'regime_robustness') {
          return 'failed';
        }

        return 'skipped';
      }

      if (
        currentRun?.qualifiedChampionStrategyId !== null &&
        currentRun?.qualifiedChampionStrategyId !== undefined
      ) {
        return 'complete';
      }

      return 'waiting';
    };

    const canRun =
      !isLiveRun &&
      (experiment.status === 'ready' ||
        experiment.status === 'completed' ||
        experiment.status === 'failed');

    const handleRun = (): void => {
      if (!canRun || runExperiment.isPending) {
        return;
      }

      runExperiment.mutate({});
    };

    const runActivity = isStartingRun
      ? 'Creating the research run and preparing the historical dataset.'
      : getRunActivity(
          currentRun?.phase,
          currentRun?.status,
          completedGenerationCount,
          requestedGenerationCount,
        );

    const experimentStatus = isStartingRun || isLiveRun ? 'running' : experiment.status;

    const latestRunStatus = isStartingRun ? 'starting' : (currentRun?.status ?? 'Not started');

    const shouldShowRunButton = canRun || isStartingRun || isLiveRun;

    return (
      <Stack spacing={3}>
        <Surface>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            EXPERIMENT · {experiment.symbol}
          </Typography>

          <Typography variant="h1">{experiment.name}</Typography>

          <Typography color="text.secondary">
            {experimentStatus} · configuration v{experiment.configurationVersion}
          </Typography>

          <Grid>
            <Metric>
              <Typography variant="caption">POPULATION</Typography>

              <Typography variant="h6">{experiment.populationSize}</Typography>
            </Metric>

            <Metric>
              <Typography variant="caption">GENERATIONS</Typography>

              <Typography variant="h6">{experiment.generationCount}</Typography>
            </Metric>

            <Metric>
              <Typography variant="caption">LATEST RUN</Typography>

              <Typography variant="h6">{latestRunStatus}</Typography>
            </Metric>

            <Metric>
              <Typography variant="caption">CREATED</Typography>

              <Typography variant="h6">
                {new Date(experiment.createdAt).toLocaleDateString()}
              </Typography>
            </Metric>

            <Metric>
              <Typography variant="caption">HISTORICAL DATA</Typography>

              <Typography variant="h6">
                {experiment.researchData?.timeframe ?? 'Not configured'}
              </Typography>
            </Metric>
          </Grid>

          <Stack
            direction="row"
            spacing={1}
            marginTop={3}
            flexWrap="wrap"
          >
            {shouldShowRunButton && (
              <Button
                onClick={handleRun}
                variant="contained"
                disabled={isStartingRun || isLiveRun}
              >
                {isStartingRun
                  ? 'Starting research…'
                  : isLiveRun
                    ? 'Research running…'
                    : 'Run Experiment'}
              </Button>
            )}

            {runId !== undefined && (
              <Button
                component={RouterLink}
                to={`${routePaths.evolution}?experiment=${experiment.id}&run=${runId}`}
                variant="outlined"
              >
                Open Evolution Lab
              </Button>
            )}

            <ExplainWithAiButton
              context={{
                kind: 'experiment',
                experimentId: experiment.id,
                label: experiment.name,
                origin: 'real-research',
              }}
            />
          </Stack>

          {runExperiment.isError && (
            <Typography
              color="error.main"
              role="alert"
              variant="body2"
              marginTop={2}
            >
              Historical research data is temporarily unavailable. The experiment remains saved.
            </Typography>
          )}
        </Surface>

        <DetailSections>
          <Surface>
            <Typography
              color="secondary.main"
              variant="overline"
            >
              EVOLUTION PROGRESS
            </Typography>

            <Typography variant="h4">
              {pipelineIsLive ? 'Live evolutionary research' : 'Generation-by-generation research'}
            </Typography>

            {pipelineIsLive && (
              <LiveResearchPanel>
                <LiveHeader>
                  <LiveStatusLine>
                    <LiveDot />

                    <div>
                      <Typography
                        fontWeight={700}
                        variant="body2"
                      >
                        {runActivity}
                      </Typography>

                      <Typography
                        color="text.secondary"
                        variant="caption"
                      >
                        Real persisted research evidence
                      </Typography>
                    </div>
                  </LiveStatusLine>

                  <PhaseBadge>{formatPhase(displayPhase)}</PhaseBadge>
                </LiveHeader>

                <ProgressHeader>
                  <div>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      COMPLETED GENERATIONS
                    </Typography>

                    <Typography variant="h6">
                      {completedGenerationCount} / {requestedGenerationCount}
                    </Typography>
                  </div>

                  <Typography
                    color="secondary.main"
                    fontWeight={700}
                    variant="body2"
                  >
                    {progressPercent}%
                  </Typography>
                </ProgressHeader>

                <ResearchProgressBar
                  variant="determinate"
                  value={progressPercent}
                  aria-label="Evolution progress"
                />

                <LiveMetrics>
                  <LiveMetric>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      POPULATION
                    </Typography>

                    <Typography variant="h6">
                      {currentRun?.populationSize ?? experiment.populationSize}
                    </Typography>
                  </LiveMetric>

                  <LiveMetric>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      LATEST FITNESS
                    </Typography>

                    <Typography variant="h6">
                      {latestGeneration?.bestFitness === null ||
                      latestGeneration?.bestFitness === undefined
                        ? '—'
                        : latestGeneration.bestFitness.toFixed(3)}
                    </Typography>
                  </LiveMetric>

                  <LiveMetric>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      ELIGIBLE
                    </Typography>

                    <Typography variant="h6">{latestGeneration?.eligibleCount ?? '—'}</Typography>
                  </LiveMetric>

                  <LiveMetric>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      CURRENT
                    </Typography>

                    <Typography variant="h6">
                      {displayPhase === 'evolution' &&
                      completedGenerationCount < requestedGenerationCount
                        ? `G${completedGenerationCount}`
                        : formatPhase(displayPhase)}
                    </Typography>
                  </LiveMetric>
                </LiveMetrics>
              </LiveResearchPanel>
            )}

            {isStartingRun ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                Waiting for the run ID and first persisted generation…
              </Typography>
            ) : runId === undefined ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                Run this experiment to begin evolutionary research.
              </Typography>
            ) : generations.isPending ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                Loading generation evidence…
              </Typography>
            ) : generationItems.length === 0 && isLiveRun ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                The first generation is being evaluated. It will appear here as soon as it is
                persisted.
              </Typography>
            ) : generationItems.length === 0 ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                No persisted generation evidence is available yet.
              </Typography>
            ) : (
              <>
                <GenerationProgress>
                  {generationItems.map((generation) => (
                    <GenerationPoint
                      key={generation.id}
                      data-current="false"
                    >
                      <Typography
                        color="text.secondary"
                        variant="caption"
                      >
                        G{generation.generationNumber}
                      </Typography>

                      <GenerationValue>
                        {generation.bestFitness === null ? '—' : generation.bestFitness.toFixed(3)}
                      </GenerationValue>

                      <Typography
                        color="text.secondary"
                        variant="caption"
                      >
                        best fitness
                      </Typography>

                      <Typography variant="body2">{generation.eligibleCount} eligible</Typography>
                    </GenerationPoint>
                  ))}

                  {isLiveRun &&
                    currentRun?.phase === 'evolution' &&
                    completedGenerationCount < requestedGenerationCount && (
                      <GenerationPoint data-current="true">
                        <Typography
                          color="secondary.main"
                          variant="caption"
                        >
                          G{completedGenerationCount}
                        </Typography>

                        <GenerationValue>•••</GenerationValue>

                        <Typography
                          color="text.secondary"
                          variant="caption"
                        >
                          evaluating now
                        </Typography>

                        <Typography variant="body2">
                          population {currentRun.populationSize}
                        </Typography>
                      </GenerationPoint>
                    )}
                </GenerationProgress>

                {bestGeneration !== undefined && (
                  <Typography
                    color="text.secondary"
                    marginTop={2}
                    variant="body2"
                  >
                    Best persisted generation: G{bestGeneration.generationNumber} · fitness{' '}
                    {bestGeneration.bestFitness?.toFixed(3)}
                  </Typography>
                )}
              </>
            )}
          </Surface>

          <Surface>
            <Typography
              color="secondary.main"
              variant="overline"
            >
              RESEARCH PIPELINE
            </Typography>

            <PipelineTitle>Research → Paper boundary</PipelineTitle>

            <Pipeline>
              {LIVE_PIPELINE_STEPS.map((step, index) => {
                const state = getPipelineState(step.phase, index);

                const isLast = index === LIVE_PIPELINE_STEPS.length - 1;

                return (
                  <PipelineRow
                    key={step.phase}
                    data-last={isLast ? 'true' : 'false'}
                  >
                    <PipelineRail>
                      <PipelineMarker data-state={state} />
                    </PipelineRail>

                    <PipelineContent>
                      <Typography
                        fontWeight={state === 'active' || state === 'failed' ? 700 : 500}
                        color={
                          state === 'active'
                            ? 'secondary.main'
                            : state === 'failed'
                              ? 'error.main'
                              : 'text.primary'
                        }
                        variant="body2"
                      >
                        {step.label}
                      </Typography>

                      <PipelineStateLabel data-state={state}>
                        {getPipelineStateLabel(state)}
                      </PipelineStateLabel>

                      <Typography
                        color="text.secondary"
                        variant="caption"
                      >
                        {state === 'skipped'
                          ? 'Previous qualification gate did not pass.'
                          : step.description}
                      </Typography>
                    </PipelineContent>
                  </PipelineRow>
                );
              })}
            </Pipeline>
          </Surface>
        </DetailSections>
      </Stack>
    );
  }

  if (list.isPending) {
    return <CircularProgress aria-label="Loading experiments" />;
  }

  if (list.isError) {
    return (
      <EmptyState
        title="Experiments unavailable"
        description="Research data could not be loaded."
      />
    );
  }

  if (list.data.items.length === 0) {
    return (
      <Stack spacing={2}>
        <EmptyState
          title="No persisted experiments"
          description="Create an experiment to begin deterministic research."
        />

        <Button
          component={RouterLink}
          size="small"
          to={routePaths.experimentBuilder}
          variant="contained"
        >
          Create your first experiment
        </Button>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Stack
        direction={{
          xs: 'column',
          sm: 'row',
        }}
        justifyContent="space-between"
        spacing={2}
      >
        <div>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            RESEARCH EXPERIMENTS
          </Typography>

          <Typography variant="h1">Experiments</Typography>
        </div>

        <NewExperimentAction>
          <Button
            component={RouterLink}
            to={routePaths.experimentBuilder}
            variant="contained"
            size="small"
          >
            + New Experiment
          </Button>
        </NewExperimentAction>
      </Stack>

      <ExperimentList>
        {list.data.items.map((experiment) => (
          <Surface key={experiment.id}>
            <ExperimentRow>
              <div>
                <Typography variant="h5">{experiment.name}</Typography>

                <Typography color="text.secondary">
                  {experiment.symbol} · {experiment.status}
                </Typography>
              </div>

              <ExperimentMeta spacing={0.5}>
                <Typography variant="body2">Population {experiment.populationSize}</Typography>

                <Typography variant="body2">
                  {experiment.generationCount} generations · v{experiment.configurationVersion}
                </Typography>

                <Typography variant="body2">
                  Created {new Date(experiment.createdAt).toLocaleDateString()}
                </Typography>

                <Button
                  component={RouterLink}
                  to={`/experiments/${experiment.id}`}
                  size="small"
                >
                  Open experiment
                </Button>
              </ExperimentMeta>
            </ExperimentRow>
          </Surface>
        ))}
      </ExperimentList>

      <AppPagination
        page={page}
        pageSize={EXPERIMENTS_PAGE_SIZE}
        totalItems={list.data.total}
        onPageChange={setPage}
      />
    </Stack>
  );
};
