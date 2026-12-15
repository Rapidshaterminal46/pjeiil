import ArrowOutwardRoundedIcon from '@mui/icons-material/ArrowOutwardRounded';
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import { AppButton, Metric, StatusBadge } from '@/components';
import { speciesColors } from '@/theme';
import type { ChampionSummary } from '../interfaces';

interface ChampionFocusProps {
  readonly champion: ChampionSummary;
}

const FocusFrame = styled('section')(({ theme }) => ({
  animation: 'species-enter 450ms ease-out both, species-pulse 3.2s ease-in-out 1s infinite',
  background: 'linear-gradient(135deg, #181813 0%, #11161D 64%)',
  borderBlock: `1px solid ${speciesColors.gold}`,
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 5fr)',
  overflow: 'hidden',
  [theme.breakpoints.down('lg')]: { gridTemplateColumns: '1fr' },
}));
const FocusColumn = styled(Box)(({ theme }) => ({
  minWidth: 0,
  padding: theme.spacing(3),
  [theme.breakpoints.up('md')]: { padding: theme.spacing(3.5) },
}));
const EvidenceColumn = styled(FocusColumn)(({ theme }) => ({
  backgroundColor: 'rgba(10, 13, 18, 0.38)',
  borderLeft: `1px solid ${theme.palette.divider}`,
  [theme.breakpoints.down('lg')]: {
    borderLeft: 0,
    borderTop: `1px solid ${theme.palette.divider}`,
  },
}));
const ChampionCode = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontFeatureSettings: '"tnum" 1',
  fontSize: 'clamp(2.4rem, 4vw, 3.6rem)',
  fontWeight: 650,
  letterSpacing: '-0.075em',
  lineHeight: 0.9,
}));
const MetricRow = styled(Stack)(({ theme }) => ({
  borderBlock: `1px solid #45391E`,
  marginTop: theme.spacing(2.5),
  paddingBlock: theme.spacing(2),
}));
const ChampionTitle = styled(ChampionCode)(({ theme }) => ({ marginTop: theme.spacing(1.5) }));
const FamilyName = styled(Typography)(({ theme }) => ({ marginTop: theme.spacing(0.75) }));
const WrappedMetricRow = styled(MetricRow)({ flexWrap: 'wrap' });
const ParentIds = styled(Typography)(({ theme }) => ({
  fontFeatureSettings: '"tnum" 1',
  marginTop: theme.spacing(0.5),
}));
const SectionLabel = styled(Typography)(({ theme }) => ({ marginTop: theme.spacing(2) }));
const Reasons = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(0.5) }));
const EvolutionDiagram = styled(Box)(({ theme }) => ({
  marginTop: theme.spacing(1.5),
  overflow: 'hidden',
}));
const EvidenceList = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(1.25) }));
const AnimatedPath = styled('g')({ animation: 'species-draw 700ms ease-out 250ms forwards' });

export const ChampionFocus: FC<ChampionFocusProps> = ({ champion }) => (
  <FocusFrame aria-labelledby="champion-title">
    <FocusColumn>
      <Stack
        direction="row"
        justifyContent="space-between"
        spacing={2}
      >
        <Box>
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
          >
            <StatusBadge
              label="Current champion"
              tone="complete"
            />
            <Typography
              color="text.secondary"
              variant="caption"
            >
              Generation {champion.generation}
            </Typography>
          </Stack>
          <ChampionTitle id="champion-title">{champion.strategyId}</ChampionTitle>
          <FamilyName>{champion.family}</FamilyName>
          <Typography
            color="text.secondary"
            variant="body2"
          >
            {champion.structure}
          </Typography>
        </Box>
        <AppButton
          endIcon={<ArrowOutwardRoundedIcon />}
          size="small"
          variant="text"
          color="secondary"
          href={`/strategies/${champion.strategyId}`}
        >
          Inspect strategy
        </AppButton>
      </Stack>
      <WrappedMetricRow
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 2, sm: 4 }}
      >
        <Metric
          label="Robust fitness"
          tone="champion"
          value={champion.fitness.toFixed(3)}
        />
        <Metric
          label="Backtest return"
          tone="positive"
          value={`+${champion.returnPct.toFixed(1)}%`}
        />
        <Metric
          label="Max drawdown"
          value={`${champion.maxDrawdownPct.toFixed(1)}%`}
        />
        <Box>
          <Typography
            color="text.secondary"
            variant="overline"
          >
            Parents
          </Typography>
          <ParentIds>{champion.parentIds.join(' × ')}</ParentIds>
        </Box>
      </WrappedMetricRow>
      <SectionLabel
        color="secondary.main"
        variant="overline"
      >
        Why it won
      </SectionLabel>
      <Reasons spacing={0.4}>
        <Typography variant="body2">+ Strongest risk-adjusted fitness</Typography>
        <Typography variant="body2">+ Lower drawdown than population median</Typography>
        <Typography variant="body2">+ Stable across 3 market regimes</Typography>
      </Reasons>
    </FocusColumn>
    <EvidenceColumn>
      <Typography
        color="secondary.main"
        variant="overline"
      >
        Champion evolution
      </Typography>
      <Typography variant="h2">How the champion evolved</Typography>
      <EvolutionDiagram>
        <svg
          viewBox="0 0 420 125"
          role="img"
          aria-label="S-048 and S-053 converge into champion S-061"
          width="100%"
        >
          <g
            fill="none"
            stroke="#39424E"
            strokeWidth="2"
          >
            <path d="M72 22 H148 L216 62" />
            <path d="M72 105 H148 L216 62" />
          </g>
          <AnimatedPath
            fill="none"
            stroke={speciesColors.gold}
            strokeDasharray="260"
            strokeDashoffset="260"
            strokeWidth="3"
          >
            <path d="M72 22 H148 L216 62" />
            <path d="M72 105 H148 L216 62" />
          </AnimatedPath>
          {[
            ['S-048', 46, 22],
            ['S-053', 46, 105],
            ['S-061 ★', 255, 62],
          ].map(([label, x, y]) => (
            <g
              key={String(label)}
              transform={`translate(${x} ${y})`}
            >
              <circle
                fill={label === 'S-061 ★' ? '#342A15' : '#171C24'}
                r={label === 'S-061 ★' ? 23 : 18}
                stroke={label === 'S-061 ★' ? speciesColors.gold : '#536070'}
                strokeWidth="2"
              />
              <text
                fill={label === 'S-061 ★' ? speciesColors.gold : '#C6CBD4'}
                fontSize="10"
                textAnchor="middle"
                x="0"
                y="4"
              >
                {label}
              </text>
            </g>
          ))}
        </svg>
      </EvolutionDiagram>
      <EvidenceList spacing={1.25}>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            INHERITED
          </Typography>
          <Typography variant="body2">Defined-risk structure</Typography>
        </Box>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            MUTATION
          </Typography>
          <Typography
            color="secondary.main"
            variant="body2"
          >
            Max capital 5% → 3%
          </Typography>
        </Box>
      </EvidenceList>
    </EvidenceColumn>
  </FocusFrame>
);
