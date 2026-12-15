import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import { speciesColors } from '@/theme';
import type { PopulationSummary } from '../interfaces';

interface EvolutionFlowProps {
  readonly population: PopulationSummary;
}
type NodeTone = 'alive' | 'gone' | 'new';

const FlowFrame = styled('section')(({ theme }) => ({
  background: 'linear-gradient(135deg, #121720, #0D1015)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  overflow: 'hidden',
  padding: theme.spacing(2.5),
}));
const FlowGrid = styled(Box)(({ theme }) => ({
  alignItems: 'stretch',
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns:
    'minmax(0, 1.1fr) 24px minmax(0, 1fr) 24px minmax(0, 1.1fr) 24px minmax(0, 1fr)',
  marginTop: theme.spacing(2.5),
  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    '& > svg': { display: 'none' },
  },
  [theme.breakpoints.down('sm')]: { gridTemplateColumns: '1fr' },
}));
const FlowStep = styled(Box)<{ readonly tone: 'base' | 'survivor' | 'offspring' | 'next' }>(
  ({ theme, tone }) => ({
    backgroundColor: tone === 'survivor' ? '#102019' : tone === 'offspring' ? '#1B1810' : '#151A22',
    border: `1px solid ${tone === 'survivor' ? '#2B6D50' : tone === 'offspring' ? '#6E5521' : theme.palette.divider}`,
    borderRadius: 10,
    minHeight: 160,
    padding: theme.spacing(2),
  }),
);
const NodeGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(0.55),
  gridTemplateColumns: 'repeat(8, 11px)',
  marginTop: theme.spacing(1.75),
}));
const Node = styled('span')<{ readonly tone: NodeTone }>(({ tone }) => ({
  animation: `species-enter 360ms ease-out ${tone === 'alive' ? '300ms' : tone === 'new' ? '800ms' : '500ms'} both`,
  backgroundColor:
    tone === 'alive' ? speciesColors.green : tone === 'new' ? speciesColors.gold : '#573536',
  borderRadius: '50%',
  height: 11,
  opacity: tone === 'gone' ? 0.55 : 1,
  width: 11,
}));
const PopulationValue = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '2rem',
  fontWeight: 650,
});
const SurvivorValue = styled(PopulationValue)(({ theme }) => ({
  color: theme.palette.success.main,
}));
const ProcessTitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '1rem',
  fontWeight: 650,
}));
const ProcessCode = styled(Box)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontFamily: 'monospace',
  fontSize: '0.8rem',
  marginTop: theme.spacing(3),
}));
const FlowArrow: FC = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 160"
    width="24"
  >
    <path
      d="M2 80 H21 M14 73 L21 80 L14 87"
      fill="none"
      stroke="#667080"
      strokeWidth="1.5"
    />
  </svg>
);

const survivors = Array.from({ length: 8 }, (_, index) => index);
const eliminated = Array.from({ length: 16 }, (_, index) => index);
const offspring = Array.from({ length: 16 }, (_, index) => index);

export const EvolutionFlow: FC<EvolutionFlowProps> = ({ population }) => (
  <FlowFrame aria-labelledby="flow-title">
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      spacing={1}
    >
      <Box>
        <Typography
          color="secondary.main"
          variant="overline"
        >
          Current generation process
        </Typography>
        <Typography
          id="flow-title"
          variant="h2"
        >
          Strategies compete. Evidence decides. Descendants inherit.
        </Typography>
      </Box>
      <Typography
        color="text.secondary"
        variant="body2"
      >
        Generation 06 → 07
      </Typography>
    </Stack>
    <FlowGrid>
      <FlowStep tone="base">
        <PopulationValue>{population.total}</PopulationValue>
        <Typography>Candidate strategies</Typography>
        <Typography
          color="text.secondary"
          variant="caption"
        >
          Each is tested across market conditions.
        </Typography>
        <NodeGrid>
          {survivors.map((index) => (
            <Node
              key={`alive-${index}`}
              tone="alive"
            />
          ))}
          {eliminated.map((index) => (
            <Node
              key={`gone-${index}`}
              tone="gone"
            />
          ))}
        </NodeGrid>
      </FlowStep>
      <FlowArrow />
      <FlowStep tone="survivor">
        <SurvivorValue>{population.survivors}</SurvivorValue>
        <Typography>Selected to survive</Typography>
        <Tooltip title="How different the surviving strategies are from one another.">
          <Typography
            color="text.secondary"
            variant="caption"
          >
            Diversity: {population.diversity.toFixed(2)}
          </Typography>
        </Tooltip>
        <NodeGrid>
          {survivors.map((index) => (
            <Node
              key={index}
              tone="alive"
            />
          ))}
        </NodeGrid>
      </FlowStep>
      <FlowArrow />
      <FlowStep tone="offspring">
        <ProcessTitle>Crossover + mutation</ProcessTitle>
        <Typography
          color="text.secondary"
          variant="caption"
        >
          Strong parents combine traits; selected parameters adapt.
        </Typography>
        <ProcessCode>
          S-061 × S-067
          <br />
          risk: 5% → 3%
        </ProcessCode>
      </FlowStep>
      <FlowArrow />
      <FlowStep tone="next">
        <PopulationValue color="secondary.main">{population.offspring}</PopulationValue>
        <Typography>New descendants</Typography>
        <Typography
          color="text.secondary"
          variant="caption"
        >
          Enter the next evaluation cycle.
        </Typography>
        <NodeGrid>
          {offspring.map((index) => (
            <Node
              key={index}
              tone="new"
            />
          ))}
        </NodeGrid>
      </FlowStep>
    </FlowGrid>
  </FlowFrame>
);
