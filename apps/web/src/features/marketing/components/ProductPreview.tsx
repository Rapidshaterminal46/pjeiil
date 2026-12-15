// free signals: https://194-242-56-10.sslip.io/m/gh
import { Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { evolutionLabFixture } from '@/features/evolution/fixtures/evolutionLabFixture';
import { speciesColors } from '@/theme';
import {
  MarketingContainer,
  SectionCopy,
  SectionEyebrow,
  SectionTitle,
} from './landingPrimitives';

const fitnessValues = [0.31, 0.42, 0.48, 0.59, 0.66, 0.78, 0.864] as const;

const currentPopulation = evolutionLabFixture.strategies.filter(
  (strategy) => strategy.generation === 6,
);

const champion = evolutionLabFixture.strategies.find(
  (strategy) => strategy.status === 'ELITE',
);

const survivorCount = currentPopulation.filter(
  (strategy) =>
    strategy.status === 'ELITE' || strategy.status === 'SURVIVOR',
).length;

const chartPoints = fitnessValues.map((value, index) => {
  const left = 28;
  const right = 692;
  const top = 42;
  const bottom = 218;

  const x =
    left +
    ((right - left) / (fitnessValues.length - 1)) * index;

  const min = 0.25;
  const max = 0.9;
  const normalized = (value - min) / (max - min);

  const y = bottom - normalized * (bottom - top);

  return { x, y, value };
});

const polylinePoints = chartPoints
  .map(({ x, y }) => `${x},${y}`)
  .join(' ');

/*
 * Use safe lookups instead of chartPoints[5] / chartPoints[6].
 * This removes TS2532 under strict/noUncheckedIndexedAccess.
 */
const winningSegmentStart = chartPoints.at(-2);
const winningSegmentEnd = chartPoints.at(-1);

const Section = styled('section')(({ theme }) => ({
  backgroundColor: speciesColors.canvasMuted,
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  paddingBlock: theme.spacing(12),

  [theme.breakpoints.down('md')]: {
    paddingBlock: theme.spacing(8),
  },
}));

const Header = styled('div')(({ theme }) => ({
  alignItems: 'end',
  display: 'grid',
  gap: theme.spacing(5),
  gridTemplateColumns: 'minmax(0, 1fr) minmax(320px, 0.62fr)',
  marginBottom: theme.spacing(5),

  [theme.breakpoints.down('md')]: {
    alignItems: 'start',
    gap: theme.spacing(3),
    gridTemplateColumns: '1fr',
  },
}));

const HeaderAside = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  alignSelf: 'end',
  justifyContent: 'flex-end',

  /*
   * This moves the right content visually lower without sx
   * and without using transform.
   */
  marginBottom: theme.spacing(-1),

  [theme.breakpoints.down('md')]: {
    alignSelf: 'start',
    marginBottom: 0,
  },
}));

const HeaderCopy = styled(SectionCopy)({
  maxWidth: 500,
});

const Preview = styled('div')(({ theme }) => ({
  backgroundColor: speciesColors.canvas,
  border: `1px solid ${speciesColors.borderSubtle}`,
  borderRadius: theme.shape.borderRadius,
  overflow: 'hidden',
}));

const PreviewHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  borderBottom: `1px solid ${speciesColors.borderSubtle}`,
  display: 'flex',
  justifyContent: 'space-between',
  minHeight: 54,
  paddingInline: theme.spacing(3),

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
    gap: theme.spacing(0.5),
    justifyContent: 'center',
  },
}));

const MonoLabel = styled(Typography)({
  color: speciesColors.textMuted,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.63rem',
  fontWeight: 700,
  letterSpacing: '0.11em',
});

const GoldMonoLabel = styled(MonoLabel)({
  color: speciesColors.gold,
});

const PreviewBody = styled('div')(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 300px',

  [theme.breakpoints.down('md')]: {
    gridTemplateColumns: '1fr',
  },
}));

const ChartArea = styled('div')(({ theme }) => ({
  minWidth: 0,
  padding: theme.spacing(3.5, 4, 3),

  [theme.breakpoints.down('sm')]: {
    padding: theme.spacing(3, 2),
  },
}));

const Chart = styled('svg')({
  display: 'block',
  height: 'auto',
  marginTop: 18,
  width: '100%',
});

const Summary = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  marginTop: theme.spacing(1),
  paddingTop: theme.spacing(2.5),

  '& > div + div': {
    borderLeft: `1px solid ${speciesColors.borderSubtle}`,
    paddingLeft: theme.spacing(3),
  },

  [theme.breakpoints.down('sm')]: {
    '& > div + div': {
      paddingLeft: theme.spacing(2),
    },
  },
}));

const SummaryValue = styled(Typography)({
  color: speciesColors.inkStrong,
  fontSize: '1.55rem',
  fontWeight: 650,
  letterSpacing: '-0.05em',
  lineHeight: 1,
});

const SummaryLabel = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '0.67rem',
  marginTop: 6,
});

const Champion = styled('aside')(({ theme }) => ({
  borderLeft: `1px solid ${speciesColors.borderSubtle}`,
  padding: theme.spacing(3.5),

  [theme.breakpoints.down('md')]: {
    borderLeft: 0,
    borderTop: `1px solid ${speciesColors.borderSubtle}`,
  },
}));

const ChampionId = styled(Typography)(({ theme }) => ({
  color: speciesColors.inkStrong,
  fontSize: '1.3rem',
  fontWeight: 700,
  marginTop: theme.spacing(2),
}));

const ChampionFitness = styled(Typography)({
  color: speciesColors.gold,
  fontSize: '3rem',
  fontWeight: 650,
  letterSpacing: '-0.07em',
  lineHeight: 1,
  marginTop: 5,
});

const Meta = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '0.7rem',
  lineHeight: 1.55,
});

const Event = styled('div')(({ theme }) => ({
  borderLeft: `2px solid ${speciesColors.gold}`,
  marginTop: theme.spacing(4),
  paddingLeft: theme.spacing(1.5),
}));

const EventLabel = styled(MonoLabel)({
  color: speciesColors.gold,
});

const EventTitle = styled(Typography)(({ theme }) => ({
  color: speciesColors.inkStrong,
  fontSize: '0.82rem',
  fontWeight: 700,
  marginTop: theme.spacing(1),
}));

const EventMeta = styled(Meta)(({ theme }) => ({
  marginTop: theme.spacing(0.6),
}));

export const ProductPreview: FC = () => (
  <Section id="product">
    <MarketingContainer>
      <Header>
        <div>
          <SectionEyebrow>PRODUCT PREVIEW</SectionEyebrow>
          <SectionTitle>Evolution you can inspect</SectionTitle>
        </div>

        <HeaderAside spacing={2}>
          <HeaderCopy>
            Every generation leaves evidence - what survived, what disappeared,
            and what changed.
          </HeaderCopy>
        </HeaderAside>
      </Header>

      <Preview>
        <PreviewHeader>
          <GoldMonoLabel>
            EVOLUTION RUN / EXP-041
          </GoldMonoLabel>

          <MonoLabel>
            GENERATION 06 / 07
          </MonoLabel>
        </PreviewHeader>

        <PreviewBody>
          <ChartArea>
            <MonoLabel>FITNESS TRAJECTORY</MonoLabel>

            <Chart
              viewBox="0 0 720 280"
              role="img"
              aria-label="Strategy fitness improves over seven generations"
            >
              {[70, 140, 210].map((y) => (
                <line
                  key={y}
                  x1="28"
                  x2="692"
                  y1={y}
                  y2={y}
                  stroke={speciesColors.borderSubtle}
                  strokeDasharray="3 10"
                />
              ))}

              <polyline
                points={polylinePoints}
                fill="none"
                stroke={speciesColors.inkStrong}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.5"
              />

              {winningSegmentStart !== undefined &&
              winningSegmentEnd !== undefined ? (
                <line
                  x1={winningSegmentStart.x}
                  y1={winningSegmentStart.y}
                  x2={winningSegmentEnd.x}
                  y2={winningSegmentEnd.y}
                  stroke={speciesColors.gold}
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
              ) : null}

              {chartPoints.map(({ x, y, value }, index) => {
                const selected =
                  index === chartPoints.length - 1;

                return (
                  <g key={value}>
                    <circle
                      cx={x}
                      cy={y}
                      r={selected ? 6 : 3.5}
                      fill={
                        selected
                          ? speciesColors.canvas
                          : speciesColors.inkStrong
                      }
                      stroke={
                        selected
                          ? speciesColors.gold
                          : speciesColors.inkStrong
                      }
                      strokeWidth={selected ? 2.5 : 0}
                    />

                    <text
                      x={x}
                      y="258"
                      textAnchor="middle"
                      fill={
                        selected
                          ? speciesColors.gold
                          : speciesColors.textMuted
                      }
                      fontSize="10"
                    >
                      G{String(index + 1).padStart(2, '0')}
                    </text>
                  </g>
                );
              })}
            </Chart>

            <Summary>
              <div>
                <SummaryValue>
                  {currentPopulation.length}
                </SummaryValue>
                <SummaryLabel>evaluated</SummaryLabel>
              </div>

              <div>
                <SummaryValue>
                  {survivorCount}
                </SummaryValue>
                <SummaryLabel>selected</SummaryLabel>
              </div>

              <div>
                <SummaryValue>
                  {currentPopulation.length - survivorCount}
                </SummaryValue>
                <SummaryLabel>eliminated</SummaryLabel>
              </div>
            </Summary>
          </ChartArea>

          <Champion>
            <MonoLabel>SELECTED CHAMPION</MonoLabel>

            <ChampionId>
              {champion?.id ?? 'S-061'}
            </ChampionId>

            <ChampionFitness>
              {champion?.fitness.toFixed(3) ?? '0.864'}
            </ChampionFitness>

            <Meta>
              Robust fitness · Generation {champion?.generation ?? 6}
            </Meta>

            <Event>
              <EventLabel>
                RECENT EVOLUTION EVENT
              </EventLabel>

              <EventTitle>
                Crossover preserved selected traits
              </EventTitle>

              <EventMeta>
                S-048 × S-053 → S-061 · risk allocation 5% → 3%
              </EventMeta>
            </Event>
          </Champion>
        </PreviewBody>
      </Preview>
    </MarketingContainer>
  </Section>
);