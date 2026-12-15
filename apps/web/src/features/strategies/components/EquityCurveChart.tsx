// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC, PointerEvent as ReactPointerEvent } from 'react';
import { useState } from 'react';
import type { EquityPointResponse } from '../api';
import { formatCurrency, formatTimestamp } from '@/utils/formatters';

const CHART_WIDTH = 760;
const CHART_HEIGHT = 300;

const TOOLTIP_WIDTH = 118;
const TOOLTIP_HEIGHT = 38;

const PLOT_LEFT = 78;
const PLOT_RIGHT = 18;
const PLOT_TOP = 20;
const PLOT_BOTTOM = 42;

const PLOT_WIDTH = CHART_WIDTH - PLOT_LEFT - PLOT_RIGHT;
const PLOT_HEIGHT = CHART_HEIGHT - PLOT_TOP - PLOT_BOTTOM;

const ChartFrame = styled('div')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  overflowX: 'auto',
  padding: theme.spacing(1.5),
}));

const ChartSvg = styled('svg')({
  display: 'block',
  minWidth: 680,
  width: '100%',
  height: 'auto',
});

const Legend = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(1),
}));

const LegendItem = styled(Stack)({
  alignItems: 'center',
});

const StrategyLegendLine = styled('span')({
  backgroundColor: '#D7A846',
  borderRadius: 20,
  display: 'inline-block',
  height: 1,
  width: 18,
});

const BenchmarkLegendLine = styled('span')({
  borderTop: '1px dashed #6FB6C9',
  display: 'inline-block',
  width: 18,
});

interface EquityCurveChartProps {
  readonly strategy: readonly EquityPointResponse[];
  readonly benchmark?: readonly EquityPointResponse[];
}

interface HoveredPoint {
  readonly point: EquityPointResponse;
  readonly x: number;
  readonly y: number;
  readonly series: 'strategy' | 'benchmark';
}

interface ChartScale {
  readonly minEquity: number;
  readonly maxEquity: number;
  readonly minTime: number;
  readonly maxTime: number;
}

const getTimestamp = (point: EquityPointResponse): number => {
  const parsed = Date.parse(point.timestamp);

  return Number.isNaN(parsed) ? 0 : parsed;
};

const getX = (timestamp: number, scale: ChartScale): number => {
  if (scale.maxTime === scale.minTime) {
    return PLOT_LEFT + PLOT_WIDTH / 2;
  }

  const progress = (timestamp - scale.minTime) / (scale.maxTime - scale.minTime);

  return PLOT_LEFT + progress * PLOT_WIDTH;
};

const getY = (equity: number, scale: ChartScale): number => {
  const range = scale.maxEquity - scale.minEquity;

  if (range === 0) {
    return PLOT_TOP + PLOT_HEIGHT / 2;
  }

  const progress = (equity - scale.minEquity) / range;

  return PLOT_TOP + PLOT_HEIGHT - progress * PLOT_HEIGHT;
};

const createPath = (points: readonly EquityPointResponse[], scale: ChartScale): string =>
  points
    .map((point, index) => {
      const x = getX(getTimestamp(point), scale);
      const y = getY(point.equity, scale);

      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');

const findNearestPoint = (
  points: readonly EquityPointResponse[],
  pointerX: number,
  scale: ChartScale,
): EquityPointResponse | undefined => {
  let nearest: EquityPointResponse | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;

  points.forEach((point) => {
    const x = getX(getTimestamp(point), scale);
    const distance = Math.abs(x - pointerX);

    if (distance < nearestDistance) {
      nearest = point;
      nearestDistance = distance;
    }
  });

  return nearest;
};

const getTooltipX = (x: number): number => {
  const preferredRight = x + 8;

  if (preferredRight + TOOLTIP_WIDTH > CHART_WIDTH - PLOT_RIGHT) {
    return x - TOOLTIP_WIDTH - 8;
  }

  return preferredRight;
};

const getTooltipY = (y: number): number => {
  const preferredAbove = y - TOOLTIP_HEIGHT - 8;

  if (preferredAbove < PLOT_TOP) {
    return y + 8;
  }

  return preferredAbove;
};

export const EquityCurveChart: FC<EquityCurveChartProps> = ({ strategy, benchmark = [] }) => {
  const [hoveredPoint, setHoveredPoint] = useState<HoveredPoint | null>(null);

  if (strategy.length === 0) {
    return (
      <Typography color="text.secondary">
        No equity-series evidence available for this strategy.
      </Typography>
    );
  }

  const allPoints = [...strategy, ...benchmark];

  const equities = allPoints.map((point) => point.equity);
  const timestamps = allPoints.map(getTimestamp);

  const rawMinEquity = Math.min(...equities);
  const rawMaxEquity = Math.max(...equities);

  const equityRange = Math.max(rawMaxEquity - rawMinEquity, 1);

  const equityPadding = equityRange * 0.08;

  const scale: ChartScale = {
    minEquity: rawMinEquity - equityPadding,
    maxEquity: rawMaxEquity + equityPadding,
    minTime: Math.min(...timestamps),
    maxTime: Math.max(...timestamps),
  };

  const latest = strategy[strategy.length - 1];
  const firstPoint = strategy[0];
  const middlePoint = strategy[Math.floor(strategy.length / 2)];

  if (latest === undefined) return null;

  const yGridValues = [0, 0.25, 0.5, 0.75, 1].map(
    (ratio) => scale.maxEquity - ratio * (scale.maxEquity - scale.minEquity),
  );

  const handlePointerMove = (event: ReactPointerEvent<SVGRectElement>): void => {
    const svg = event.currentTarget.ownerSVGElement;

    if (svg === null) {
      setHoveredPoint(null);
      return;
    }

    const matrix = svg.getScreenCTM();

    if (matrix === null) {
      setHoveredPoint(null);
      return;
    }

    const svgPoint = svg.createSVGPoint();

    svgPoint.x = event.clientX;
    svgPoint.y = event.clientY;

    const pointer = svgPoint.matrixTransform(matrix.inverse());

    if (
      pointer.x < PLOT_LEFT ||
      pointer.x > CHART_WIDTH - PLOT_RIGHT ||
      pointer.y < PLOT_TOP ||
      pointer.y > CHART_HEIGHT - PLOT_BOTTOM
    ) {
      setHoveredPoint(null);
      return;
    }

    const nearestStrategyPoint = findNearestPoint(strategy, pointer.x, scale);

    if (nearestStrategyPoint === undefined) {
      setHoveredPoint(null);
      return;
    }

    setHoveredPoint({
      point: nearestStrategyPoint,
      x: getX(getTimestamp(nearestStrategyPoint), scale),
      y: getY(nearestStrategyPoint.equity, scale),
      series: 'strategy',
    });
  };

  return (
    <Stack spacing={1}>
      <ChartFrame>
        <ChartSvg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label="Strategy historical equity curve"
        >
          {yGridValues.map((value) => {
            const y = getY(value, scale);

            return (
              <g key={value}>
                <line
                  x1={PLOT_LEFT}
                  x2={CHART_WIDTH - PLOT_RIGHT}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.055)"
                  strokeWidth="0.8"
                />

                <text
                  x={PLOT_LEFT - 10}
                  y={y + 4}
                  fill="#7F8997"
                  fontSize="10"
                  textAnchor="end"
                >
                  {formatCurrency(value)}
                </text>
              </g>
            );
          })}

          <line
            x1={PLOT_LEFT}
            x2={PLOT_LEFT}
            y1={PLOT_TOP}
            y2={CHART_HEIGHT - PLOT_BOTTOM}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="0.8"
          />

          <line
            x1={PLOT_LEFT}
            x2={CHART_WIDTH - PLOT_RIGHT}
            y1={CHART_HEIGHT - PLOT_BOTTOM}
            y2={CHART_HEIGHT - PLOT_BOTTOM}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="0.8"
          />

          {benchmark.length > 0 ? (
            <path
              d={createPath(benchmark, scale)}
              fill="none"
              stroke="#6FB6C9"
              strokeDasharray="5 5"
              strokeWidth="1"
              pointerEvents="none"
            />
          ) : null}

          <path
            d={createPath(strategy, scale)}
            fill="none"
            stroke="#D7A846"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1"
            pointerEvents="none"
          />

          <rect
            x={PLOT_LEFT}
            y={PLOT_TOP}
            width={PLOT_WIDTH}
            height={PLOT_HEIGHT}
            fill="transparent"
            pointerEvents="all"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoveredPoint(null)}
          />

          {hoveredPoint !== null ? (
            <>
              <line
                x1={hoveredPoint.x}
                x2={hoveredPoint.x}
                y1={PLOT_TOP}
                y2={CHART_HEIGHT - PLOT_BOTTOM}
                stroke="rgba(215,168,70,0.22)"
                strokeWidth="0.7"
                strokeDasharray="3 4"
                pointerEvents="none"
              />

              <circle
                cx={hoveredPoint.x}
                cy={hoveredPoint.y}
                r="2.8"
                fill={hoveredPoint.series === 'strategy' ? '#D7A846' : '#6FB6C9'}
                stroke="#11151C"
                strokeWidth="1"
                pointerEvents="none"
              />

              <g
                transform={`translate(${getTooltipX(hoveredPoint.x)} ${getTooltipY(
                  hoveredPoint.y,
                )})`}
                pointerEvents="none"
              >
                <rect
                  width={TOOLTIP_WIDTH}
                  height={TOOLTIP_HEIGHT}
                  rx="5"
                  fill="#151A21"
                  stroke="rgba(215,168,70,0.38)"
                  strokeWidth="0.7"
                />

                <text
                  x="8"
                  y="15"
                  fill="#F3E7CF"
                  fontSize="9"
                  fontWeight="700"
                >
                  {formatCurrency(hoveredPoint.point.equity)}
                </text>

                <text
                  x="8"
                  y="29"
                  fill="#8F99A7"
                  fontSize="7.5"
                >
                  {formatTimestamp(hoveredPoint.point.timestamp)}
                </text>
              </g>
            </>
          ) : null}

          {firstPoint !== undefined ? (
            <text
              x={PLOT_LEFT}
              y={CHART_HEIGHT - 14}
              fill="#7F8997"
              fontSize="10"
              textAnchor="start"
            >
              {formatTimestamp(firstPoint.timestamp)}
            </text>
          ) : null}

          {middlePoint !== undefined ? (
            <text
              x={CHART_WIDTH / 2}
              y={CHART_HEIGHT - 14}
              fill="#7F8997"
              fontSize="10"
              textAnchor="middle"
            >
              {formatTimestamp(middlePoint.timestamp)}
            </text>
          ) : null}

          <text
            x={CHART_WIDTH - PLOT_RIGHT}
            y={CHART_HEIGHT - 14}
            fill="#7F8997"
            fontSize="10"
            textAnchor="end"
          >
            {formatTimestamp(latest.timestamp)}
          </text>
        </ChartSvg>
      </ChartFrame>

      <Legend
        direction="row"
        spacing={2}
        flexWrap="wrap"
      >
        <LegendItem
          direction="row"
          spacing={0.75}
        >
          <StrategyLegendLine />

          <Typography variant="caption">Strategy equity</Typography>
        </LegendItem>

        {benchmark.length > 0 ? (
          <LegendItem
            direction="row"
            spacing={0.75}
          >
            <BenchmarkLegendLine />

            <Typography variant="caption">Benchmark</Typography>
          </LegendItem>
        ) : null}

        <Typography variant="caption">
          Last point: {formatCurrency(latest.equity)} · {formatTimestamp(latest.timestamp)}
        </Typography>
      </Legend>
    </Stack>
  );
};
