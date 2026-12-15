import { AppPagination, EmptyState, StatusBadge } from '@/components';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useExperiment, useExperimentRun } from '@/features/experiments/api';
import { useGeneration, useRunGenerations } from '../api';
import { getStrategyPath } from '@/router';
import { CircularProgress, Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const Surface = styled('section')(({ theme }) => ({
  backgroundColor: 'rgba(17,21,28,0.72)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2.5),
}));
const HeroSurface = styled(Surface)(({ theme }) => ({
  background: 'linear-gradient(135deg, rgba(215,168,70,0.08), rgba(17,21,28,0.78) 42%)',
  borderColor: 'rgba(215,168,70,0.28)',
  padding: theme.spacing(3),
}));
const Grid = styled('div')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
}));
const MetricGrid = styled(Grid)(({ theme }) => ({
  marginTop: theme.spacing(2.5),
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  [theme.breakpoints.down('sm')]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
}));
const MetricCell = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(1),
}));
const SectionEyebrow = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.65rem',
  fontWeight: 750,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
}));
const POPULATION_PAGE_SIZE = 10;

type PopulationTone = 'elite' | 'survivor' | 'ineligible' | 'neutral';

interface PopulationRowProps {
  readonly $tone: PopulationTone;
}

interface PopulationStatusProps {
  readonly $tone: PopulationTone;
}

const PopulationSection = styled(Surface)({
  backgroundColor: 'transparent',
});

const PopulationSectionHeader = styled('div')(({ theme }) => ({
  alignItems: 'flex-end',
  display: 'flex',
  gap: theme.spacing(3),
  justifyContent: 'space-between',

  [theme.breakpoints.down('md')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
  },
}));

const PopulationHeading = styled('div')({
  minWidth: 0,
});

const PopulationSummary = styled('div')(({ theme }) => ({
  display: 'flex',
  flexWrap: 'wrap',
  gap: theme.spacing(2),
}));

const PopulationSummaryItem = styled('div')({
  minWidth: 72,
});

const PopulationSummaryLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.6rem',
  fontWeight: 700,
  letterSpacing: '0.09em',
  lineHeight: 1.2,
  textTransform: 'uppercase',
}));

const PopulationSummaryValue = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.95rem',
  fontWeight: 650,
  lineHeight: 1.25,
  marginTop: 3,
});

const TableViewport = styled('div')(({ theme }) => ({
  marginTop: theme.spacing(2),
  overflowX: 'auto',
}));

const PopulationTable = styled('div')(({ theme }) => ({
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 9,
  minWidth: 760,
  overflow: 'hidden',
}));

const TableHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  backgroundColor: 'rgba(255,255,255,0.018)',
  borderBottom: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.secondary,
  display: 'grid',
  fontSize: '0.61rem',
  fontWeight: 750,
  gap: theme.spacing(1.5),
  gridTemplateColumns: '72px minmax(150px, 1.2fr) 110px 140px 120px 120px',
  letterSpacing: '0.1em',
  padding: theme.spacing(1.15, 1.5),
  textTransform: 'uppercase',
}));

const PopulationRow = styled('button', {
  shouldForwardProp: (property) => property !== '$tone',
})<PopulationRowProps>(({ theme, $tone }) => ({
  alignItems: 'center',

  backgroundColor:
    $tone === 'elite'
      ? 'rgba(215,168,70,0.045)'
      : $tone === 'survivor'
        ? 'rgba(87,184,132,0.025)'
        : 'transparent',

  border: 0,
  borderBottom: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.primary,
  cursor: 'pointer',
  display: 'grid',
  font: 'inherit',
  gap: theme.spacing(1.5),
  gridTemplateColumns: '72px minmax(150px, 1.2fr) 110px 140px 120px 120px',
  padding: theme.spacing(1.25, 1.5),
  textAlign: 'left',
  transition: 'background-color 140ms ease, border-color 140ms ease',
  width: '100%',

  '&:last-child': {
    borderBottom: 0,
  },

  '&:hover': {
    backgroundColor:
      $tone === 'elite'
        ? 'rgba(215,168,70,0.075)'
        : $tone === 'survivor'
          ? 'rgba(87,184,132,0.05)'
          : 'rgba(255,255,255,0.025)',
  },

  '&:focus-visible': {
    outline: `1px solid ${theme.palette.secondary.main}`,
    outlineOffset: -1,
  },
}));

const RankValue = styled(Typography, {
  shouldForwardProp: (property) => property !== '$tone',
})<PopulationStatusProps>(({ theme, $tone }) => ({
  color:
    $tone === 'elite'
      ? theme.palette.secondary.main
      : $tone === 'survivor'
        ? theme.palette.success.main
        : theme.palette.text.secondary,
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.82rem',
  fontWeight: 700,
}));

const StrategyReference = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.9rem',
  fontWeight: 700,
});

const NumericValue = styled(Typography)({
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.82rem',
  fontWeight: 600,
});

const ReturnValue = styled(Typography, {
  shouldForwardProp: (property) => property !== '$positive',
})<{ readonly $positive: boolean | null }>(({ theme, $positive }) => ({
  color:
    $positive === true
      ? theme.palette.success.main
      : $positive === false
        ? theme.palette.error.main
        : theme.palette.text.secondary,
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.82rem',
  fontWeight: 650,
}));

const DrawdownValue = styled(Typography, {
  shouldForwardProp: (property) => property !== '$muted',
})<{ readonly $muted: boolean }>(({ theme, $muted }) => ({
  color: $muted ? theme.palette.text.secondary : theme.palette.text.primary,
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.82rem',
  fontWeight: 600,
}));

const PopulationStatus = styled('span', {
  shouldForwardProp: (property) => property !== '$tone',
})<PopulationStatusProps>(({ theme, $tone }) => ({
  backgroundColor: 'transparent',

  border: `1px solid ${
    $tone === 'elite'
      ? 'rgba(215,168,70,0.5)'
      : $tone === 'survivor'
        ? 'rgba(87,184,132,0.4)'
        : $tone === 'ineligible'
          ? theme.palette.divider
          : theme.palette.divider
  }`,

  borderRadius: 8,

  color:
    $tone === 'elite'
      ? theme.palette.secondary.main
      : $tone === 'survivor'
        ? theme.palette.success.main
        : theme.palette.text.secondary,

  display: 'inline-flex',
  fontSize: '0.65rem',
  fontWeight: 700,
  letterSpacing: '0.07em',
  lineHeight: 1,
  padding: theme.spacing(0.55, 0.8),
  textTransform: 'uppercase',
  width: 'fit-content',
}));
const OutcomeSurface = styled(Surface)({
  background: 'linear-gradient(110deg, rgba(111,182,201,0.08), rgba(17,21,28,0.72))',
});

const GENERATION_CHART_WIDTH = 760;
const GENERATION_CHART_HEIGHT = 260;

const GENERATION_LEFT = 58;
const GENERATION_RIGHT = 18;
const GENERATION_TOP = 18;
const GENERATION_BOTTOM = 38;

const GENERATION_PLOT_WIDTH = GENERATION_CHART_WIDTH - GENERATION_LEFT - GENERATION_RIGHT;

const GENERATION_PLOT_HEIGHT = GENERATION_CHART_HEIGHT - GENERATION_TOP - GENERATION_BOTTOM;

interface GenerationChartPoint {
  readonly generationNumber: number;
  readonly bestFitness: number | null;
}

interface HoveredGeneration {
  readonly generationNumber: number;
  readonly bestFitness: number;
  readonly x: number;
  readonly y: number;
}

const ProgressSurface = styled(Surface)({
  backgroundColor: 'transparent',
});

const ProgressHeader = styled('div')(({ theme }) => ({
  alignItems: 'flex-end',
  display: 'flex',
  gap: theme.spacing(3),
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
  },
}));

const ProgressDescription = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(0.35),
}));

const ChartFrame = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  marginTop: theme.spacing(2),
  overflowX: 'auto',
  padding: theme.spacing(1.25),
}));

const GenerationSvg = styled('svg')({
  display: 'block',
  minWidth: 680,
  width: '100%',
  height: 'auto',
});

const GenerationSelector = styled('div')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  display: 'flex',
  flexWrap: 'wrap',
  gap: theme.spacing(0.8),
  marginTop: theme.spacing(2),
  paddingTop: theme.spacing(2),
}));

interface GenerationButtonProps {
  readonly $selected: boolean;
}

const GenerationButton = styled('button', {
  shouldForwardProp: (property) => property !== '$selected',
})<GenerationButtonProps>(({ theme, $selected }) => ({
  backgroundColor: $selected ? 'rgba(215,168,70,0.09)' : 'transparent',

  border: `1px solid ${$selected ? theme.palette.secondary.main : theme.palette.divider}`,

  borderRadius: 7,

  color: $selected ? theme.palette.secondary.main : theme.palette.text.secondary,

  cursor: 'pointer',
  font: 'inherit',
  fontFeatureSettings: '"tnum" 1',
  fontSize: '0.72rem',
  fontWeight: 700,
  height: 32,
  minWidth: 48,
  padding: theme.spacing(0, 1.1),

  transition: 'background-color 140ms ease, border-color 140ms ease, color 140ms ease',

  '&:hover': {
    backgroundColor: 'rgba(215,168,70,0.055)',
    borderColor: 'rgba(215,168,70,0.6)',
    color: theme.palette.text.primary,
  },

  '&:focus-visible': {
    outline: `1px solid ${theme.palette.secondary.main}`,
    outlineOffset: 2,
  },
}));

const formatFitness = (value: number): string => value.toFixed(3);

const GenerationChart: FC<{
  readonly items: readonly GenerationChartPoint[];
}> = ({ items }) => {
  const [hoveredGeneration, setHoveredGeneration] = useState<HoveredGeneration | null>(null);

  const availableItems = items.filter(
    (
      item,
    ): item is {
      readonly generationNumber: number;
      readonly bestFitness: number;
    } => item.bestFitness !== null,
  );

  if (availableItems.length === 0) {
    return (
      <Typography color="text.secondary">No generation fitness evidence available.</Typography>
    );
  }

  const values = availableItems.map((item) => item.bestFitness);

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);

  const range = Math.max(rawMax - rawMin, 0.0001);

  const padding = range * 0.12;

  const min = rawMin - padding;
  const max = rawMax + padding;

  const getX = (generationNumber: number): number => {
    if (items.length === 1) {
      return GENERATION_LEFT + GENERATION_PLOT_WIDTH / 2;
    }

    const index = items.findIndex((item) => item.generationNumber === generationNumber);

    return GENERATION_LEFT + (index / (items.length - 1)) * GENERATION_PLOT_WIDTH;
  };

  const getY = (fitness: number): number => {
    const progress = (fitness - min) / Math.max(max - min, 0.000001);

    return GENERATION_TOP + GENERATION_PLOT_HEIGHT - progress * GENERATION_PLOT_HEIGHT;
  };

  const path = availableItems
    .map((item, index) => {
      const x = getX(item.generationNumber);

      const y = getY(item.bestFitness);

      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => max - ratio * (max - min));

  return (
    <ChartFrame>
      <GenerationSvg
        viewBox={`0 0 ${GENERATION_CHART_WIDTH} ${GENERATION_CHART_HEIGHT}`}
        role="img"
        aria-label="Best fitness by generation"
      >
        {yTicks.map((value) => {
          const y = getY(value);

          return (
            <g key={value}>
              <line
                x1={GENERATION_LEFT}
                x2={GENERATION_CHART_WIDTH - GENERATION_RIGHT}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.05)"
                strokeWidth="0.7"
              />

              <text
                x={GENERATION_LEFT - 10}
                y={y + 3}
                fill="#7F8997"
                fontSize="8.5"
                textAnchor="end"
              >
                {formatFitness(value)}
              </text>
            </g>
          );
        })}

        <line
          x1={GENERATION_LEFT}
          x2={GENERATION_LEFT}
          y1={GENERATION_TOP}
          y2={GENERATION_CHART_HEIGHT - GENERATION_BOTTOM}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.8"
        />

        <line
          x1={GENERATION_LEFT}
          x2={GENERATION_CHART_WIDTH - GENERATION_RIGHT}
          y1={GENERATION_CHART_HEIGHT - GENERATION_BOTTOM}
          y2={GENERATION_CHART_HEIGHT - GENERATION_BOTTOM}
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="0.8"
        />

        <path
          d={path}
          fill="none"
          stroke="#D7A846"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.35"
          pointerEvents="none"
        />

        {availableItems.map((item) => {
          const x = getX(item.generationNumber);

          const y = getY(item.bestFitness);

          return (
            <g key={item.generationNumber}>
              <circle
                cx={x}
                cy={y}
                r="2.6"
                fill="#D7A846"
                pointerEvents="none"
              />

              <circle
                cx={x}
                cy={y}
                r="10"
                fill="transparent"
                cursor="default"
                onMouseEnter={() =>
                  setHoveredGeneration({
                    generationNumber: item.generationNumber,
                    bestFitness: item.bestFitness,
                    x,
                    y,
                  })
                }
                onMouseLeave={() => setHoveredGeneration(null)}
              />
            </g>
          );
        })}

        {hoveredGeneration !== null ? (
          <>
            <line
              x1={hoveredGeneration.x}
              x2={hoveredGeneration.x}
              y1={GENERATION_TOP}
              y2={GENERATION_CHART_HEIGHT - GENERATION_BOTTOM}
              stroke="rgba(215,168,70,0.2)"
              strokeDasharray="3 4"
              strokeWidth="0.7"
              pointerEvents="none"
            />

            <circle
              cx={hoveredGeneration.x}
              cy={hoveredGeneration.y}
              r="4"
              fill="#D7A846"
              stroke="#11151C"
              strokeWidth="1.5"
              pointerEvents="none"
            />

            <g
              transform={`translate(${
                hoveredGeneration.x > GENERATION_CHART_WIDTH - 145
                  ? hoveredGeneration.x - 124
                  : hoveredGeneration.x + 9
              } ${hoveredGeneration.y < 60 ? hoveredGeneration.y + 10 : hoveredGeneration.y - 42})`}
              pointerEvents="none"
            >
              <rect
                width="115"
                height="34"
                rx="5"
                fill="#151A21"
                stroke="rgba(215,168,70,0.4)"
                strokeWidth="0.7"
              />

              <text
                x="8"
                y="13"
                fill="#8F99A7"
                fontSize="7.5"
              >
                GENERATION {hoveredGeneration.generationNumber}
              </text>

              <text
                x="8"
                y="26"
                fill="#F3E7CF"
                fontSize="9"
                fontWeight="700"
              >
                Fitness {formatFitness(hoveredGeneration.bestFitness)}
              </text>
            </g>
          </>
        ) : null}

        {items.map((item) => (
          <text
            key={item.generationNumber}
            x={getX(item.generationNumber)}
            y={GENERATION_CHART_HEIGHT - 18}
            fill="#7F8997"
            fontSize="8.5"
            textAnchor="middle"
          >
            G{item.generationNumber}
          </text>
        ))}

        <text
          x="13"
          y={GENERATION_TOP + GENERATION_PLOT_HEIGHT / 2}
          fill="#7F8997"
          fontSize="8"
          textAnchor="middle"
          transform={`rotate(-90 13 ${GENERATION_TOP + GENERATION_PLOT_HEIGHT / 2})`}
        >
          Best fitness
        </text>
      </GenerationSvg>
    </ChartFrame>
  );
};

const getPopulationTone = (selectionStatus: string): PopulationTone => {
  if (selectionStatus === 'elite') {
    return 'elite';
  }

  if (selectionStatus === 'survivor') {
    return 'survivor';
  }

  if (selectionStatus === 'ineligible' || selectionStatus === 'eliminated') {
    return 'ineligible';
  }

  return 'neutral';
};

const formatSignedPercentage = (value: number): string => {
  const percentage = value * 100;

  if (percentage === 0) {
    return '0.00%';
  }

  return `${percentage > 0 ? '+' : ''}${percentage.toFixed(2)}%`;
};

interface PopulationMapStrategy {
  readonly id: string;
  readonly sourceStrategyReference: string;
  readonly totalReturnDecimal: number;
  readonly maximumDrawdownDecimal: number;
  readonly selectionStatus: string;
}

interface PopulationMapProps {
  readonly strategies: readonly PopulationMapStrategy[];
  readonly onSelect: (id: string) => void;
}

interface HoveredStrategy {
  readonly strategy: PopulationMapStrategy;
  readonly x: number;
  readonly y: number;
}

const LANDSCAPE_WIDTH = 760;
const LANDSCAPE_HEIGHT = 300;

const LANDSCAPE_LEFT = 72;
const LANDSCAPE_RIGHT = 24;
const LANDSCAPE_TOP = 24;
const LANDSCAPE_BOTTOM = 48;

const LANDSCAPE_PLOT_WIDTH = LANDSCAPE_WIDTH - LANDSCAPE_LEFT - LANDSCAPE_RIGHT;

const LANDSCAPE_PLOT_HEIGHT = LANDSCAPE_HEIGHT - LANDSCAPE_TOP - LANDSCAPE_BOTTOM;

const PopulationChartFrame = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  marginTop: theme.spacing(2),
  overflowX: 'auto',
  padding: theme.spacing(1.5),
}));

const PopulationChartSvg = styled('svg')({
  display: 'block',
  minWidth: 700,
  width: '100%',
  height: 'auto',
});

const PopulationLegend = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: theme.spacing(2),
  marginTop: theme.spacing(1),
}));

const LegendEntry = styled(Stack)({
  alignItems: 'center',
  flexDirection: 'row',
  gap: 6,
});

const LegendDot = styled('span', {
  shouldForwardProp: (property) => property !== '$tone',
})<{
  readonly $tone: 'elite' | 'survivor' | 'other';
}>(({ $tone }) => ({
  backgroundColor: $tone === 'elite' ? '#D7A846' : $tone === 'survivor' ? '#65B893' : '#7F8997',
  borderRadius: '50%',
  display: 'inline-block',
  height: 7,
  width: 7,
}));

const formatLandscapePercent = (value: number): string => `${(value * 100).toFixed(2)}%`;

const getLandscapeColor = (selectionStatus: string): string => {
  if (selectionStatus === 'elite') {
    return '#D7A846';
  }

  if (selectionStatus === 'survivor') {
    return '#65B893';
  }

  return '#7F8997';
};

const getLandscapeRadius = (selectionStatus: string): number => {
  if (selectionStatus === 'elite') {
    return 5.5;
  }

  if (selectionStatus === 'survivor') {
    return 5;
  }

  return 3.75;
};

const PopulationMap: FC<PopulationMapProps> = ({ strategies, onSelect }) => {
  const [hoveredStrategy, setHoveredStrategy] = useState<HoveredStrategy | null>(null);

  if (strategies.length === 0) {
    return <Typography color="text.secondary">No population evidence available.</Typography>;
  }

  const returns = strategies.map((strategy) => strategy.totalReturnDecimal);

  const drawdowns = strategies.map((strategy) => strategy.maximumDrawdownDecimal);

  const rawMinReturn = Math.min(...returns);
  const rawMaxReturn = Math.max(...returns);

  const rawMinDrawdown = Math.min(...drawdowns);
  const rawMaxDrawdown = Math.max(...drawdowns);

  const returnRange = Math.max(rawMaxReturn - rawMinReturn, 0.0001);

  const drawdownRange = Math.max(rawMaxDrawdown - rawMinDrawdown, 0.0001);

  const returnPadding = returnRange * 0.12;
  const drawdownPadding = drawdownRange * 0.12;

  const minReturn = rawMinReturn - returnPadding;

  const maxReturn = rawMaxReturn + returnPadding;

  const minDrawdown = rawMinDrawdown - drawdownPadding;

  const maxDrawdown = rawMaxDrawdown + drawdownPadding;

  const getX = (drawdown: number): number => {
    const progress = (drawdown - minDrawdown) / Math.max(maxDrawdown - minDrawdown, 0.000001);

    return LANDSCAPE_LEFT + progress * LANDSCAPE_PLOT_WIDTH;
  };

  const getY = (totalReturn: number): number => {
    const progress = (totalReturn - minReturn) / Math.max(maxReturn - minReturn, 0.000001);

    return LANDSCAPE_TOP + LANDSCAPE_PLOT_HEIGHT - progress * LANDSCAPE_PLOT_HEIGHT;
  };

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => minDrawdown + ratio * (maxDrawdown - minDrawdown),
  );

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => maxReturn - ratio * (maxReturn - minReturn),
  );

  const eliteCount = strategies.filter((strategy) => strategy.selectionStatus === 'elite').length;

  const survivorCount = strategies.filter(
    (strategy) => strategy.selectionStatus === 'survivor',
  ).length;

  const otherCount = strategies.length - eliteCount - survivorCount;

  return (
    <>
      <PopulationChartFrame>
        <PopulationChartSvg
          viewBox={`0 0 ${LANDSCAPE_WIDTH} ${LANDSCAPE_HEIGHT}`}
          role="img"
          aria-label="Return versus drawdown population landscape"
        >
          {yTicks.map((value) => {
            const y = getY(value);

            return (
              <g key={`y-${value}`}>
                <line
                  x1={LANDSCAPE_LEFT}
                  x2={LANDSCAPE_WIDTH - LANDSCAPE_RIGHT}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.055)"
                  strokeWidth="0.8"
                />

                <text
                  x={LANDSCAPE_LEFT - 10}
                  y={y + 4}
                  fill="#7F8997"
                  fontSize="9"
                  textAnchor="end"
                >
                  {formatLandscapePercent(value)}
                </text>
              </g>
            );
          })}

          {xTicks.map((value) => {
            const x = getX(value);

            return (
              <g key={`x-${value}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={LANDSCAPE_TOP}
                  y2={LANDSCAPE_HEIGHT - LANDSCAPE_BOTTOM}
                  stroke="rgba(255,255,255,0.035)"
                  strokeWidth="0.7"
                />

                <text
                  x={x}
                  y={LANDSCAPE_HEIGHT - 24}
                  fill="#7F8997"
                  fontSize="9"
                  textAnchor="middle"
                >
                  {formatLandscapePercent(value)}
                </text>
              </g>
            );
          })}

          <line
            x1={LANDSCAPE_LEFT}
            x2={LANDSCAPE_LEFT}
            y1={LANDSCAPE_TOP}
            y2={LANDSCAPE_HEIGHT - LANDSCAPE_BOTTOM}
            stroke="rgba(255,255,255,0.13)"
            strokeWidth="0.8"
          />

          <line
            x1={LANDSCAPE_LEFT}
            x2={LANDSCAPE_WIDTH - LANDSCAPE_RIGHT}
            y1={LANDSCAPE_HEIGHT - LANDSCAPE_BOTTOM}
            y2={LANDSCAPE_HEIGHT - LANDSCAPE_BOTTOM}
            stroke="rgba(255,255,255,0.13)"
            strokeWidth="0.8"
          />

          {strategies.map((strategy) => {
            const x = getX(strategy.maximumDrawdownDecimal);

            const y = getY(strategy.totalReturnDecimal);

            const color = getLandscapeColor(strategy.selectionStatus);

            const radius = getLandscapeRadius(strategy.selectionStatus);

            return (
              <g key={strategy.id}>
                <circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={color}
                  stroke="rgba(10,13,17,0.9)"
                  strokeWidth="1"
                  pointerEvents="none"
                />

                <circle
                  cx={x}
                  cy={y}
                  r="11"
                  fill="transparent"
                  cursor="pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${strategy.sourceStrategyReference}`}
                  onMouseEnter={() =>
                    setHoveredStrategy({
                      strategy,
                      x,
                      y,
                    })
                  }
                  onMouseLeave={() => setHoveredStrategy(null)}
                  onFocus={() =>
                    setHoveredStrategy({
                      strategy,
                      x,
                      y,
                    })
                  }
                  onBlur={() => setHoveredStrategy(null)}
                  onClick={() => onSelect(strategy.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      onSelect(strategy.id);
                    }
                  }}
                />
              </g>
            );
          })}

          {hoveredStrategy !== null ? (
            <>
              <line
                x1={hoveredStrategy.x}
                x2={hoveredStrategy.x}
                y1={hoveredStrategy.y}
                y2={LANDSCAPE_HEIGHT - LANDSCAPE_BOTTOM}
                stroke="rgba(215,168,70,0.22)"
                strokeDasharray="3 4"
                strokeWidth="0.7"
                pointerEvents="none"
              />

              <line
                x1={LANDSCAPE_LEFT}
                x2={hoveredStrategy.x}
                y1={hoveredStrategy.y}
                y2={hoveredStrategy.y}
                stroke="rgba(215,168,70,0.16)"
                strokeDasharray="3 4"
                strokeWidth="0.7"
                pointerEvents="none"
              />

              <g
                transform={`translate(${
                  hoveredStrategy.x > LANDSCAPE_WIDTH - 190
                    ? hoveredStrategy.x - 148
                    : hoveredStrategy.x + 10
                } ${hoveredStrategy.y < 80 ? hoveredStrategy.y + 10 : hoveredStrategy.y - 58})`}
                pointerEvents="none"
              >
                <rect
                  width="138"
                  height="50"
                  rx="6"
                  fill="#151A21"
                  stroke="rgba(215,168,70,0.42)"
                  strokeWidth="0.7"
                />

                <text
                  x="9"
                  y="15"
                  fill="#F3E7CF"
                  fontSize="9"
                  fontWeight="700"
                >
                  {hoveredStrategy.strategy.sourceStrategyReference}
                </text>

                <text
                  x="9"
                  y="29"
                  fill="#8F99A7"
                  fontSize="7.5"
                >
                  Return {formatLandscapePercent(hoveredStrategy.strategy.totalReturnDecimal)}
                </text>

                <text
                  x="9"
                  y="41"
                  fill="#8F99A7"
                  fontSize="7.5"
                >
                  Drawdown {formatLandscapePercent(hoveredStrategy.strategy.maximumDrawdownDecimal)}
                </text>
              </g>
            </>
          ) : null}

          <text
            x={LANDSCAPE_LEFT + LANDSCAPE_PLOT_WIDTH / 2}
            y={LANDSCAPE_HEIGHT - 6}
            fill="#8F99A7"
            fontSize="9"
            textAnchor="middle"
          >
            Maximum drawdown
          </text>

          <text
            x="14"
            y={LANDSCAPE_TOP + LANDSCAPE_PLOT_HEIGHT / 2}
            fill="#8F99A7"
            fontSize="9"
            textAnchor="middle"
            transform={`rotate(-90 14 ${LANDSCAPE_TOP + LANDSCAPE_PLOT_HEIGHT / 2})`}
          >
            Historical return
          </text>
        </PopulationChartSvg>
      </PopulationChartFrame>

      <PopulationLegend>
        <LegendEntry>
          <LegendDot $tone="elite" />

          <Typography variant="caption">Elite · {eliteCount}</Typography>
        </LegendEntry>

        <LegendEntry>
          <LegendDot $tone="survivor" />

          <Typography variant="caption">Survivor · {survivorCount}</Typography>
        </LegendEntry>

        <LegendEntry>
          <LegendDot $tone="other" />

          <Typography variant="caption">Other · {otherCount}</Typography>
        </LegendEntry>

        <Typography variant="caption">
          Higher return and lower drawdown indicate stronger historical evidence.
        </Typography>
      </PopulationLegend>
    </>
  );
};

export const EvolutionLab: FC = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const [populationPage, setPopulationPage] = useState(1);
  const experimentId = params.get('experiment') ?? undefined;
  const experiment = useExperiment(experimentId);
  const runId = params.get('run') ?? experiment.data?.latestRun?.id;
  const run = useExperimentRun(experimentId, runId ?? undefined);

  const isLiveRun = run.data?.status === 'queued' || run.data?.status === 'running';

  const generations = useRunGenerations(experimentId, runId ?? undefined, 0, 50, isLiveRun);
  const generationNumber = Number(
    params.get('generation') ?? generations.data?.items[0]?.generationNumber ?? NaN,
  );
  const populationOffset = (populationPage - 1) * POPULATION_PAGE_SIZE;

  const generation = useGeneration(
    experimentId,
    runId ?? undefined,
    Number.isNaN(generationNumber) ? undefined : generationNumber,
    populationOffset,
    POPULATION_PAGE_SIZE,
  );

  const generationLandscape = useGeneration(
    experimentId,
    runId ?? undefined,
    Number.isNaN(generationNumber) ? undefined : generationNumber,
    0,
    run.data?.populationSize ?? 100,
  );

  useEffect(() => {
    setPopulationPage(1);
  }, [experimentId, runId, generationNumber]);

  if (experimentId === undefined) {
    return (
      <EmptyState
        title="Select an experiment"
        description="Open a persisted experiment to inspect its evolution run."
      />
    );
  }

  if (experiment.isPending || run.isPending || generations.isPending) {
    return <CircularProgress aria-label="Loading evolution" />;
  }

  if (
    experiment.isError ||
    run.isError ||
    generations.isError ||
    experiment.data === undefined ||
    run.data === undefined ||
    generations.data === undefined
  ) {
    return (
      <EmptyState
        title="Evolution unavailable"
        description="The persisted evolution state could not be loaded."
      />
    );
  }

  const activeGeneration = generation.data?.generation ?? generationLandscape.data?.generation;

  const generationChartItems = generations.data.items.map((item) => ({
    generationNumber: item.generationNumber,
    bestFitness: item.bestFitness,
  }));
  return (
    <Stack spacing={3}>
      <HeroSurface>
        <Typography
          color="secondary.main"
          variant="overline"
        >
          EVOLUTION LAB · {experiment.data.experiment.symbol}
        </Typography>
        <Typography variant="h1">{experiment.data.experiment.name}</Typography>
        <Typography color="text.secondary">
          Run {run.data.status} · {run.data.completedGenerationCount}/
          {run.data.requestedGenerationCount} generations
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          marginTop={2}
          flexWrap="wrap"
        >
          <StatusBadge
            label={run.data.status}
            tone={run.data.status === 'completed' ? 'complete' : 'active'}
          />

          <StatusBadge
            label={run.data.qualifiedChampionStrategyId === null ? 'Not qualified' : 'Qualified'}
            tone={run.data.qualifiedChampionStrategyId === null ? 'warning' : 'complete'}
          />
        </Stack>
        <MetricGrid>
          <MetricCell>
            <Typography variant="caption">POPULATION</Typography>
            <Typography variant="h6">{run.data.populationSize}</Typography>
          </MetricCell>
          <MetricCell>
            <Typography variant="caption">GENERATIONS</Typography>
            <Typography variant="h6">
              {run.data.completedGenerationCount}/{run.data.requestedGenerationCount}
            </Typography>
          </MetricCell>
          <MetricCell>
            <Typography variant="caption">PROVISIONAL</Typography>
            <Typography variant="h6">
              {run.data.provisionalChampionStrategyId === null ? '—' : 'Selected'}
            </Typography>
          </MetricCell>
          <MetricCell>
            <Typography variant="caption">QUALIFICATION</Typography>
            <Typography variant="h6">
              {run.data.qualificationStatus?.replaceAll('_', ' ') ?? 'Not reached'}
            </Typography>
          </MetricCell>
          <MetricCell>
            <Typography variant="caption">DATASET</Typography>
            <Typography variant="h6">{run.data.datasetFingerprint.slice(0, 8)}…</Typography>
          </MetricCell>
        </MetricGrid>
        {run.data.status === 'extinct' && (
          <Typography color="warning.main">
            Population became non-viable before completing the requested evolution run.
          </Typography>
        )}
      </HeroSurface>
      {run.data.status === 'completed' || run.data.status === 'extinct' ? (
        <OutcomeSurface>
          <SectionEyebrow>Research outcome</SectionEyebrow>
          <Typography variant="h2">
            {run.data.populationSize} strategies → {run.data.requestedGenerationCount} generations
          </Typography>
          <Typography color="text.secondary">
            {run.data.provisionalChampionStrategyId === null
              ? 'No provisional champion was selected.'
              : 'A provisional champion was selected.'}{' '}
            {run.data.qualificationStatus === null
              ? 'Qualification was not reached.'
              : `Final result: ${run.data.qualificationStatus.replaceAll('_', ' ')}.`}
          </Typography>
        </OutcomeSurface>
      ) : null}
      <ProgressSurface>
        <ProgressHeader>
          <div>
            <SectionEyebrow>Evolution progress</SectionEyebrow>

            <Typography variant="h2">Best fitness by generation</Typography>

            <ProgressDescription variant="body2">
              Tracks the strongest deterministic fitness score produced by each generation.
            </ProgressDescription>
          </div>

          <div>
            <Typography
              color="text.secondary"
              variant="caption"
            >
              SELECTED GENERATION
            </Typography>

            <Typography
              color="secondary.main"
              variant="h4"
            >
              G{generationNumber}
            </Typography>
          </div>
        </ProgressHeader>

        <GenerationChart items={generationChartItems} />

        <GenerationSelector>
          {generations.data.items.map((item) => {
            const isSelected = item.generationNumber === generationNumber;

            return (
              <GenerationButton
                key={item.generationNumber}
                type="button"
                $selected={isSelected}
                aria-pressed={isSelected}
                onClick={() =>
                  setParams({
                    experiment: experimentId,
                    run: runId ?? '',
                    generation: String(item.generationNumber),
                  })
                }
              >
                G{item.generationNumber}
              </GenerationButton>
            );
          })}
        </GenerationSelector>
      </ProgressSurface>
      {activeGeneration === undefined ? (
        <EmptyState
          title="Generation unavailable"
          description="Select a persisted generation to inspect its bounded population."
        />
      ) : (
        <>
          <Surface>
            <SectionEyebrow>Generation evidence</SectionEyebrow>
            <Typography variant="h2">Generation {activeGeneration.generationNumber}</Typography>
            <Typography color="text.secondary">
              {activeGeneration.populationCount} strategies · {activeGeneration.eligibleCount}{' '}
              eligible · {activeGeneration.eliteCount} elite · {activeGeneration.eliminatedCount}{' '}
              eliminated
            </Typography>
            <Stack
              direction="row"
              spacing={1}
              marginTop={2}
            >
              <ExplainWithAiButton
                context={{
                  kind: 'generation',
                  experimentId,
                  runId: runId ?? '',
                  generationNumber: activeGeneration.generationNumber,
                  origin: 'real-research',
                }}
              />
            </Stack>
          </Surface>
          <PopulationSection>
            <PopulationSectionHeader>
              <PopulationHeading>
                <SectionEyebrow>Ranked population</SectionEyebrow>

                <Typography variant="h2">Strategy ranking</Typography>

                <Typography
                  color="text.secondary"
                  variant="body2"
                >
                  Deterministic ranking for Generation {activeGeneration.generationNumber}. Select a
                  strategy to inspect its persisted research evidence.
                </Typography>
              </PopulationHeading>

              <PopulationSummary>
                <PopulationSummaryItem>
                  <PopulationSummaryLabel>Population</PopulationSummaryLabel>

                  <PopulationSummaryValue>
                    {activeGeneration.populationCount}
                  </PopulationSummaryValue>
                </PopulationSummaryItem>

                <PopulationSummaryItem>
                  <PopulationSummaryLabel>Eligible</PopulationSummaryLabel>

                  <PopulationSummaryValue>{activeGeneration.eligibleCount}</PopulationSummaryValue>
                </PopulationSummaryItem>

                <PopulationSummaryItem>
                  <PopulationSummaryLabel>Elite</PopulationSummaryLabel>

                  <PopulationSummaryValue>{activeGeneration.eliteCount}</PopulationSummaryValue>
                </PopulationSummaryItem>

                <PopulationSummaryItem>
                  <PopulationSummaryLabel>Eliminated</PopulationSummaryLabel>

                  <PopulationSummaryValue>
                    {activeGeneration.eliminatedCount}
                  </PopulationSummaryValue>
                </PopulationSummaryItem>
              </PopulationSummary>
            </PopulationSectionHeader>

            {generation.isPending ? (
              <Stack
                alignItems="center"
                padding={3}
              >
                <CircularProgress
                  size={22}
                  aria-label="Loading ranked population"
                />
              </Stack>
            ) : generation.data === undefined ? (
              <Typography
                color="text.secondary"
                marginTop={2}
              >
                Ranked population evidence is unavailable.
              </Typography>
            ) : (
              <>
                <TableViewport>
                  <PopulationTable>
                    <TableHeader>
                      <span>Rank</span>
                      <span>Strategy</span>
                      <span>Fitness</span>
                      <span>Status</span>
                      <span>Return</span>
                      <span>Drawdown</span>
                    </TableHeader>

                    {generation.data.strategies.map((strategy) => {
                      const tone = getPopulationTone(strategy.selectionStatus);

                      const returnTone =
                        strategy.totalReturnDecimal > 0
                          ? true
                          : strategy.totalReturnDecimal < 0
                            ? false
                            : null;

                      const drawdownMuted = strategy.maximumDrawdownDecimal === 0;

                      return (
                        <PopulationRow
                          key={strategy.id}
                          $tone={tone}
                          type="button"
                          onClick={() => navigate(getStrategyPath(strategy.id))}
                        >
                          <RankValue $tone={tone}>
                            {strategy.rank === null ? '—' : `#${strategy.rank}`}
                          </RankValue>

                          <StrategyReference>{strategy.sourceStrategyReference}</StrategyReference>

                          <NumericValue
                            color={strategy.fitness === null ? 'text.secondary' : 'text.primary'}
                          >
                            {strategy.fitness?.toFixed(3) ?? '—'}
                          </NumericValue>

                          <PopulationStatus $tone={tone}>
                            {strategy.selectionStatus.replaceAll('_', ' ')}
                          </PopulationStatus>

                          <ReturnValue $positive={returnTone}>
                            {formatSignedPercentage(strategy.totalReturnDecimal)}
                          </ReturnValue>

                          <DrawdownValue $muted={drawdownMuted}>
                            {(strategy.maximumDrawdownDecimal * 100).toFixed(2)}%
                          </DrawdownValue>
                        </PopulationRow>
                      );
                    })}
                  </PopulationTable>
                </TableViewport>

                <AppPagination
                  page={populationPage}
                  pageSize={POPULATION_PAGE_SIZE}
                  totalItems={generation.data.total}
                  onPageChange={setPopulationPage}
                />
              </>
            )}
          </PopulationSection>
          <Surface>
            <SectionEyebrow>Population landscape</SectionEyebrow>
            <Typography variant="h2">Return versus drawdown</Typography>
            <Typography
              color="text.secondary"
              variant="body2"
            >
              Each point represents one persisted strategy. Higher historical return and lower
              drawdown indicate a stronger risk-return profile. Select a point to inspect the
              strategy.
            </Typography>
            <PopulationMap
              strategies={generationLandscape.data?.strategies ?? []}
              onSelect={(strategyId) => navigate(getStrategyPath(strategyId))}
            />
          </Surface>
        </>
      )}
    </Stack>
  );
};
