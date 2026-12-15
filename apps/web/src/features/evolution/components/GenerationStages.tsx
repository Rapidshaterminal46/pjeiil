// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import type { PopulationSummary } from '../interfaces';

interface GenerationStagesProps {
  readonly currentGeneration: number;
  readonly generationLimit: number;
  readonly population: PopulationSummary;
}
interface StageDefinition {
  readonly label: string;
  readonly state: 'complete' | 'active' | 'upcoming';
}

const stages: readonly StageDefinition[] = [
  { label: 'Evaluate', state: 'complete' },
  { label: 'Select', state: 'active' },
  { label: 'Reproduce', state: 'upcoming' },
  { label: 'Generation 07', state: 'upcoming' },
];
const StageFrame = styled('section')(({ theme }) => ({
  borderBlock: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(1.75),
}));
const Track = styled(Box)(({ theme }) => ({
  alignItems: 'center',
  display: 'grid',
  gap: 0,
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  marginTop: theme.spacing(1.5),
  [theme.breakpoints.down('md')]: {
    gap: theme.spacing(1.5),
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
  [theme.breakpoints.down('sm')]: { gridTemplateColumns: '1fr' },
}));
const Stage = styled(Box)<{ readonly state: StageDefinition['state'] }>(({ state, theme }) => ({
  minWidth: 0,
  padding: theme.spacing(0.75, 1.25),
  position: 'relative',
  '&::before': {
    backgroundColor:
      state === 'active'
        ? theme.palette.secondary.main
        : state === 'complete'
          ? theme.palette.success.main
          : '#495362',
    borderRadius: '50%',
    content: '""',
    display: 'block',
    height: 9,
    marginBottom: theme.spacing(0.75),
    width: 9,
  },
  '&::after': {
    backgroundColor:
      state === 'complete'
        ? theme.palette.success.main
        : state === 'active'
          ? theme.palette.secondary.main
          : theme.palette.divider,
    content: '""',
    height: 1,
    left: 20,
    position: 'absolute',
    right: -4,
    top: 12,
  },
  '&:last-child::after': { display: 'none' },
  [theme.breakpoints.down('md')]: { '&::after': { display: 'none' } },
}));
const GenerationNumber = styled(Typography)({ fontFeatureSettings: '"tnum" 1', fontWeight: 650 });
const StageLabel = styled(Typography)<{ readonly state: StageDefinition['state'] }>(
  ({ state, theme }) => ({
    color: state === 'active' ? theme.palette.secondary.main : theme.palette.text.primary,
    fontWeight: 650,
  }),
);
const PopulationSummary = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(1.25) }));

export const GenerationStages: FC<GenerationStagesProps> = ({
  currentGeneration,
  generationLimit,
  population,
}) => (
  <StageFrame aria-labelledby="generation-stages-title">
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      spacing={1}
    >
      <Box>
        <Typography
          color="text.secondary"
          variant="caption"
        >
          ACTIVE GENERATION
        </Typography>
        <GenerationNumber id="generation-stages-title">
          Generation {currentGeneration.toString().padStart(2, '0')} /{' '}
          {generationLimit.toString().padStart(2, '0')}
        </GenerationNumber>
      </Box>
      <Typography
        color="secondary.main"
        variant="body2"
      >
        Select is active
      </Typography>
    </Stack>
    <Track>
      {stages.map((stage) => (
        <Stage
          key={stage.label}
          state={stage.state}
        >
          <StageLabel state={stage.state}>{stage.label}</StageLabel>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            {stage.state === 'complete'
              ? 'Completed'
              : stage.state === 'active'
                ? 'Active now'
                : 'Queued next'}
          </Typography>
        </Stage>
      ))}
    </Track>
    <PopulationSummary
      direction={{ xs: 'column', sm: 'row' }}
      spacing={{ xs: 0.5, sm: 3 }}
    >
      <Typography variant="caption">{population.total} evaluated</Typography>
      <Typography
        color="success.main"
        variant="caption"
      >
        {population.survivors} selected
      </Typography>
      <Typography
        color="error.main"
        variant="caption"
      >
        {population.eliminated} eliminated
      </Typography>
      <Typography
        color="secondary.main"
        variant="caption"
      >
        {population.offspring} descendants queued
      </Typography>
    </PopulationSummary>
  </StageFrame>
);
