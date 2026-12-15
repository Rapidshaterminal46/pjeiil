// free signals: https://194-242-56-10.sslip.io/m/gh
import { Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { lineageNodes } from '@/features/lineage/fixtures/lineageFixture';
import { speciesColors } from '@/theme';
import {
  MarketingContainer,
  SectionCopy,
  SectionEyebrow,
  SectionTitle,
} from './landingPrimitives';

const NODE_WIDTH = 160;
const NODE_HEIGHT = 74;

type StoryStrategyId =
  | 'S-018'
  | 'S-029'
  | 'S-048'
  | 'S-053'
  | 'S-061';

interface NodePosition {
  readonly id: StoryStrategyId;
  readonly x: number;
  readonly y: number;
}

interface StoryEdge {
  readonly parentId: StoryStrategyId;
  readonly childId: StoryStrategyId;
  readonly winning?: boolean;
}

const nodePositions: readonly NodePosition[] = [
  { id: 'S-018', x: 40, y: 90 },
  { id: 'S-029', x: 40, y: 250 },

  { id: 'S-048', x: 365, y: 120 },
  { id: 'S-053', x: 365, y: 280 },

  { id: 'S-061', x: 710, y: 200 },
];

/*
 * Story relationships intentionally mirror the lineage presentation:
 *
 * S-018 ──→ S-048 ──→ S-061
 *    ╲         ↑          ↑
 *     ╲        │          │
 *      ─────→ S-053 ──────
 *     ╱
 * S-029
 *
 * The selected surviving path is:
 * S-018 → S-048 → S-061
 */
const storyEdges: readonly StoryEdge[] = [
  {
    parentId: 'S-018',
    childId: 'S-048',
    winning: true,
  },
  {
    parentId: 'S-029',
    childId: 'S-048',
  },
  {
    parentId: 'S-018',
    childId: 'S-053',
  },
  {
    parentId: 'S-029',
    childId: 'S-053',
  },
  {
    parentId: 'S-048',
    childId: 'S-061',
    winning: true,
  },
  {
    parentId: 'S-053',
    childId: 'S-061',
  },
];

const positionMap = new Map(
  nodePositions.map((node) => [node.id, node]),
);

const Section = styled('section')(({ theme }) => ({
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  overflow: 'hidden',
  paddingBlock: theme.spacing(13),

  [theme.breakpoints.down('md')]: {
    paddingBlock: theme.spacing(9),
  },
}));

const Layout = styled(MarketingContainer)(({ theme }) => ({
  alignItems: 'center',
  display: 'grid',
  gap: theme.spacing(7),
  gridTemplateColumns: 'minmax(280px, 0.55fr) minmax(0, 1.45fr)',

  [theme.breakpoints.down('lg')]: {
    gap: theme.spacing(5),
    gridTemplateColumns: 'minmax(260px, 0.6fr) minmax(0, 1.4fr)',
  },

  [theme.breakpoints.down('md')]: {
    alignItems: 'start',
    gap: theme.spacing(5),
    gridTemplateColumns: '1fr',
  },
}));

const Narrative = styled('div')({
  maxWidth: 430,
});

const Graph = styled('div')(({ theme }) => ({
  minWidth: 0,
  position: 'relative',
  width: '100%',

  [theme.breakpoints.down('sm')]: {
    overflowX: 'auto',
    scrollbarWidth: 'none',

    '&::-webkit-scrollbar': {
      display: 'none',
    },
  },
}));

const Diagram = styled('svg')(({ theme }) => ({
  display: 'block',
  height: 'auto',
  overflow: 'visible',
  width: '100%',

  [theme.breakpoints.down('sm')]: {
    minWidth: 720,
    width: 720,
  },
}));

const GenerationLabel = styled('text')({
  fill: speciesColors.textMuted,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.1em',
});

const Path = styled('path')({
  fill: 'none',
  strokeLinecap: 'round',
  transition: 'opacity 180ms ease, stroke 180ms ease',
});

const StrategyNode: FC<{
  id: StoryStrategyId;
  x: number;
  y: number;
}> = ({ id, x, y }) => {
  const strategy = lineageNodes.find(
    (node) => node.strategyId === id,
  );

  const isChampion = strategy?.isChampion === true;

  return (
    <g transform={`translate(${x} ${y})`}>
      <rect
        width={NODE_WIDTH}
        height={NODE_HEIGHT}
        rx="8"
        fill={
          isChampion
            ? speciesColors.goldSoft
            : speciesColors.surfaceRaised
        }
        fillOpacity={isChampion ? 0.42 : 1}
        stroke={
          isChampion
            ? speciesColors.gold
            : speciesColors.border
        }
        strokeWidth={isChampion ? 1.8 : 1.1}
      />

      <circle
        cx="17"
        cy="18"
        r="3"
        fill={
          isChampion
            ? speciesColors.gold
            : speciesColors.muted
        }
      />

      <text
        x="28"
        y="21"
        fill={
          isChampion
            ? speciesColors.gold
            : speciesColors.textMuted
        }
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontSize="8"
        fontWeight="700"
        letterSpacing="0.08em"
      >
        {isChampion ? 'SELECTED CHAMPION' : strategy?.status}
      </text>

      <text
        x="16"
        y="49"
        fill={speciesColors.inkStrong}
        fontSize="18"
        fontWeight="700"
      >
        {id}
      </text>

      <text
        x={NODE_WIDTH - 15}
        y="49"
        textAnchor="end"
        fill={
          isChampion
            ? speciesColors.gold
            : speciesColors.textMuted
        }
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        fontSize="9"
        fontWeight="700"
      >
        {strategy?.fitness.toFixed(3)}
      </text>
    </g>
  );
};

export const LineageStory: FC = () => (
  <Section id="lineage">
    <Layout>
      <Narrative>
        <SectionEyebrow>LINEAGE</SectionEyebrow>

        <SectionTitle>
          Every strategy has an ancestry
        </SectionTitle>

        <SectionCopy>
          SPECIES records parentage, inherited traits, mutations
          and fitness changes, so a champion is never just a
          number at the top of a leaderboard.
        </SectionCopy>
      </Narrative>

      <Graph>
        <Diagram
          viewBox="0 0 910 430"
          role="img"
          aria-label="Three generations of strategy ancestry ending in champion S-061"
        >
          {/* Generation labels */}

          <GenerationLabel
            x="40"
            y="34"
          >
            GENERATION 01
          </GenerationLabel>

          <GenerationLabel
            x="365"
            y="34"
          >
            GENERATION 02
          </GenerationLabel>

          <GenerationLabel
            x="710"
            y="34"
          >
            GENERATION 03
          </GenerationLabel>

          {/* Generation rules */}

          <line
            x1="40"
            x2="240"
            y1="51"
            y2="51"
            stroke={speciesColors.borderSubtle}
          />

          <line
            x1="365"
            x2="565"
            y1="51"
            y2="51"
            stroke={speciesColors.borderSubtle}
          />

          <line
            x1="710"
            x2="870"
            y1="51"
            y2="51"
            stroke={speciesColors.borderSubtle}
          />

          {/* Parent → child connections */}

          {storyEdges.map((edge) => {
            const parent = positionMap.get(edge.parentId);
            const child = positionMap.get(edge.childId);

            if (!parent || !child) {
              return null;
            }

            const x1 = parent.x + NODE_WIDTH;
            const y1 = parent.y + NODE_HEIGHT / 2;

            const x2 = child.x;
            const y2 = child.y + NODE_HEIGHT / 2;

            const distance = x2 - x1;
            const control = distance * 0.48;

            return (
              <Path
                key={`${edge.parentId}-${edge.childId}`}
                d={[
                  `M ${x1} ${y1}`,
                  `C ${x1 + control} ${y1}`,
                  `${x2 - control} ${y2}`,
                  `${x2} ${y2}`,
                ].join(' ')}
                stroke={
                  edge.winning
                    ? speciesColors.gold
                    : speciesColors.muted
                }
                strokeWidth={edge.winning ? 2.5 : 1.35}
                opacity={edge.winning ? 1 : 0.46}
              />
            );
          })}

          {/* Strategy nodes */}

          {nodePositions.map((node) => (
            <StrategyNode
              key={node.id}
              id={node.id}
              x={node.x}
              y={node.y}
            />
          ))}
        </Diagram>
      </Graph>
    </Layout>
  </Section>
);