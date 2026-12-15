// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import { AppCard } from '@/components';
import { speciesColors } from '@/theme';
import type { FitnessPoint } from '../interfaces';

interface FitnessTrajectoryProps {
  readonly points: readonly FitnessPoint[];
}

interface ChartPoint {
  readonly x: number;
  readonly y: number;
}

const chartDimensions = { width: 920, height: 240, insetX: 52, insetY: 32 };
const chartRange = { minimum: 0, maximum: 1 };
const guideValues = [0.25, 0.5, 0.75] as const;

const getChartPoint = (index: number, value: number, length: number): ChartPoint => {
  const drawableWidth = chartDimensions.width - chartDimensions.insetX * 2;
  const drawableHeight = chartDimensions.height - chartDimensions.insetY * 2;
  const denominator = Math.max(length - 1, 1);
  return {
    x: chartDimensions.insetX + (index / denominator) * drawableWidth,
    y:
      chartDimensions.height -
      chartDimensions.insetY -
      ((value - chartRange.minimum) / (chartRange.maximum - chartRange.minimum)) * drawableHeight,
  };
};

const createLinePath = (points: readonly FitnessPoint[], metric: 'best' | 'median'): string =>
  points
    .map((point, index) => {
      const chartPoint = getChartPoint(index, point[metric], points.length);
      return `${index === 0 ? 'M' : 'L'} ${chartPoint.x} ${chartPoint.y}`;
    })
    .join(' ');

const ChartFrame = styled(AppCard)(({ theme }) => ({
  background: 'linear-gradient(135deg, rgba(24, 29, 38, 0.96), rgba(13, 16, 21, 0.98))',
  overflow: 'hidden',
  padding: theme.spacing(2.5, 3),
  [theme.breakpoints.down('sm')]: { padding: theme.spacing(2) },
}));

const ChartHeader = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  borderBottom: `1px solid ${theme.palette.divider}`,
  justifyContent: 'space-between',
  marginBottom: theme.spacing(2.5),
  paddingBottom: theme.spacing(2),
}));

const Legend = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  fontSize: '0.72rem',
  gap: theme.spacing(0.75),
}));

const LegendMark = styled('span')<{ readonly color: string }>(({ color }) => ({
  backgroundColor: color,
  display: 'inline-block',
  height: 2,
  width: 18,
}));
const Chart = styled(Box)({ width: '100%' });
const MedianPath = styled('path')({ animation: 'species-draw 650ms ease-out 180ms forwards' });
const BestPath = styled('path')({ animation: 'species-draw 750ms ease-out forwards' });

export const FitnessTrajectory: FC<FitnessTrajectoryProps> = ({ points }) => {
  const bestPath = createLinePath(points, 'best');
  const medianPath = createLinePath(points, 'median');
  const latestPoint = points.at(-1);

  if (latestPoint === undefined) {
    return (
      <ChartFrame>
        <Typography color="text.secondary">Fitness data will appear after evaluation.</Typography>
      </ChartFrame>
    );
  }

  const latestBestPoint = getChartPoint(points.length - 1, latestPoint.best, points.length);
  const pathLength = 1100;

  return (
    <ChartFrame
      component="section"
      aria-labelledby="fitness-title"
    >
      <ChartHeader
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
      >
        <Box>
          <Typography
            variant="overline"
            color="secondary.main"
          >
            Fitness improvement
          </Typography>
          <Typography
            id="fitness-title"
            variant="h2"
          >
            Best and median strategy fitness across generations
          </Typography>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            Generation 0: 0.310 → Generation 6: 0.864 · +178% improvement
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={2.5}
        >
          <Legend direction="row">
            <LegendMark color={speciesColors.gold} />
            Best
          </Legend>
          <Legend direction="row">
            <LegendMark color="#778393" />
            Median
          </Legend>
        </Stack>
      </ChartHeader>
      <Chart>
        <svg
          viewBox={`0 0 ${chartDimensions.width} ${chartDimensions.height}`}
          role="img"
          aria-label="Best and median fitness rise through seven generations"
          width="100%"
        >
          <defs>
            <linearGradient
              id="fitness-area"
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor={speciesColors.gold}
                stopOpacity="0.2"
              />
              <stop
                offset="100%"
                stopColor={speciesColors.gold}
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          {guideValues.map((value) => {
            const guidePoint = getChartPoint(0, value, 1);
            return (
              <g key={value}>
                <line
                  x1={chartDimensions.insetX}
                  x2={chartDimensions.width - chartDimensions.insetX}
                  y1={guidePoint.y}
                  y2={guidePoint.y}
                  stroke="#2A303B"
                  strokeDasharray="3 8"
                />
                <text
                  x="8"
                  y={guidePoint.y + 4}
                  fill="#778393"
                  fontSize="11"
                >
                  {value.toFixed(2)}
                </text>
              </g>
            );
          })}
          <MedianPath
            d={`${bestPath} L ${latestBestPoint.x} ${chartDimensions.height - chartDimensions.insetY} L ${chartDimensions.insetX} ${chartDimensions.height - chartDimensions.insetY} Z`}
            fill="url(#fitness-area)"
          />
          <path
            d={medianPath}
            fill="none"
            stroke="#778393"
            strokeDasharray={pathLength}
            strokeDashoffset={pathLength}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
          <BestPath
            d={bestPath}
            fill="none"
            stroke={speciesColors.gold}
            strokeDasharray={pathLength}
            strokeDashoffset={pathLength}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
          {points.map((point, index) => {
            const bestPoint = getChartPoint(index, point.best, points.length);
            const isCurrentGeneration = index === points.length - 1;
            return (
              <g key={point.generation}>
                <circle
                  cx={bestPoint.x}
                  cy={bestPoint.y}
                  fill={isCurrentGeneration ? '#0B0D11' : speciesColors.gold}
                  r={isCurrentGeneration ? 7 : 3}
                  stroke={speciesColors.gold}
                  strokeWidth={isCurrentGeneration ? 3 : 0}
                />
                <text
                  x={bestPoint.x}
                  y={chartDimensions.height - 10}
                  fill={isCurrentGeneration ? speciesColors.gold : '#778393'}
                  fontSize="11"
                  textAnchor="middle"
                >
                  G{point.generation}
                </text>
              </g>
            );
          })}
          <g transform={`translate(${latestBestPoint.x - 18}, ${latestBestPoint.y - 36})`}>
            <rect
              fill="#342A15"
              height="22"
              rx="5"
              width="38"
            />
            <text
              fill={speciesColors.gold}
              fontSize="11"
              textAnchor="middle"
              x="19"
              y="15"
            >
              {latestPoint.best.toFixed(3)}
            </text>
          </g>
        </svg>
      </Chart>
    </ChartFrame>
  );
};
