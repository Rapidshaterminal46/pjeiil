// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { EmptyState } from '@/components';
import { ExplainWithAiButton } from '@/features/chat/components/ExplainWithAiButton';
import { useLineage } from '@/features/lineage/api';
import { useExperiments, useExperiment, useExperimentRun } from '@/features/experiments/api';
import { getStrategyPath } from '@/router';
import {
  Button,
  CircularProgress,
  MenuItem,
  Select,
  Stack,
  Typography,
  styled,
} from '@mui/material';
import type { FC } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

const NODE_WIDTH = 160;
const NODE_HEIGHT = 64;
const COLUMN_GAP = 96;
const ROW_GAP = 30;
const GRAPH_SIDE_PADDING = 48;
const GRAPH_TOP_PADDING = 64;
const GRAPH_BOTTOM_PADDING = 38;

const Surface = styled('section')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  padding: theme.spacing(2.5),
}));

const HeroSurface = styled(Surface)(({ theme }) => ({
  borderColor: 'rgba(215,168,70,0.42)',
  padding: theme.spacing(3),
}));

const Graph = styled('section')(({ theme }) => ({
  backgroundColor: 'transparent',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 10,
  overflow: 'auto',
  padding: theme.spacing(1.5),
}));

const GraphSvg = styled('svg')({
  display: 'block',
  margin: '0 auto',
});

interface NodeStyleProps {
  readonly $selected: boolean;
  readonly $status: string;
}

const Node = styled('button', {
  shouldForwardProp: (property) => property !== '$selected' && property !== '$status',
})<NodeStyleProps>(({ theme, $selected, $status }) => ({
  alignItems: 'flex-start',
  backgroundColor: $selected
    ? '#E2CFA6'
    : $status === 'elite'
      ? 'rgba(215,168,70,0.07)'
      : $status === 'survivor'
        ? 'rgba(101,184,147,0.055)'
        : 'rgba(17,21,28,0.8)',

  border: `1px solid ${
    $selected
      ? theme.palette.secondary.main
      : $status === 'elite'
        ? 'rgba(215,168,70,0.55)'
        : $status === 'survivor'
          ? 'rgba(101,184,147,0.45)'
          : theme.palette.divider
  }`,

  borderRadius: 9,
  color: $selected ? '#11151C' : theme.palette.text.primary,
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  font: 'inherit',
  height: '100%',
  justifyContent: 'center',
  padding: theme.spacing(1, 1.3),
  textAlign: 'left',
  width: '100%',

  transition: 'border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease',

  '&:hover': {
    borderColor: theme.palette.secondary.main,
    backgroundColor: $selected ? '#E2CFA6' : 'rgba(215,168,70,0.08)',
    boxShadow: 'inset 0 0 0 1px rgba(215,168,70,0.16)',
  },

  '&:focus-visible': {
    outline: `2px solid ${theme.palette.secondary.main}`,
    outlineOffset: 2,
  },
}));

const NodeReference = styled(Typography)({
  fontSize: '0.88rem',
  fontWeight: 750,
  lineHeight: 1.1,
});

const NodeMeta = styled(Typography)({
  fontSize: '0.68rem',
  marginTop: 5,
  opacity: 0.78,
  textTransform: 'capitalize',
});

const EvidenceList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.8),
  marginTop: theme.spacing(1.5),
}));

const EvidenceRow = styled('div')(({ theme }) => ({
  alignItems: 'center',
  borderBottom: `1px solid ${theme.palette.divider}`,
  display: 'grid',
  gap: theme.spacing(1.5),
  gridTemplateColumns: 'minmax(0, 1fr) auto',
  padding: theme.spacing(1.1, 0),

  '&:last-child': {
    borderBottom: 0,
  },
}));

export const LineagePage: FC = () => {
  const [params, setParams] = useSearchParams();
  const experiments = useExperiments({ offset: 0, limit: 50 });
  const experimentId = params.get('experiment') ?? experiments.data?.items[0]?.id;
  const experiment = useExperiment(experimentId);
  const runId = params.get('run') ?? experiment.data?.latestRun?.id;
  const run = useExperimentRun(experimentId, runId);
  const strategyId =
    params.get('strategy') ??
    run.data?.provisionalChampionStrategyId ??
    run.data?.qualifiedChampionStrategyId ??
    undefined;
  const lineage = useLineage(strategyId);
  const navigate = useNavigate();
  if (experiments.isPending || experiment.isPending || (runId !== undefined && run.isPending))
    return <CircularProgress aria-label="Loading lineage explorer" />;
  if (experiments.isError || experiments.data === undefined || experiments.data.items.length === 0)
    return (
      <EmptyState
        title="No experiments available"
        description="Create a persisted experiment before exploring strategy ancestry."
      />
    );
  const firstExperiment = experiments.data.items[0];
  if (firstExperiment === undefined)
    return (
      <EmptyState
        title="No experiments available"
        description="Create a persisted experiment before exploring strategy ancestry."
      />
    );
  const selectedExperimentId = experimentId ?? firstExperiment.id;
  const selectedExperiment =
    experiments.data.items.find((item) => item.id === selectedExperimentId) ?? firstExperiment;
  if (selectedExperiment === undefined)
    return (
      <EmptyState
        title="No experiments available"
        description="Create a persisted experiment before exploring strategy ancestry."
      />
    );
  const handleExperimentChange = (value: string): void => setParams({ experiment: value });
  const handleRunChange = (value: string): void =>
    setParams({ experiment: selectedExperiment.id, run: value });
  const selectedStrategyId = strategyId;
  if (selectedStrategyId === undefined)
    return (
      <Stack spacing={3}>
        <Surface>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            LINEAGE EXPLORER
          </Typography>
          <Typography variant="h1">Trace strategy ancestry</Typography>
          <Typography color="text.secondary">
            Choose a persisted experiment and run to inspect bounded lineage evidence.
          </Typography>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            marginTop={2}
          >
            <Select
              aria-label="Select experiment"
              value={selectedExperiment.id}
              onChange={(event) => handleExperimentChange(event.target.value)}
              size="small"
            >
              {experiments.data.items.map((item) => (
                <MenuItem
                  key={item.id}
                  value={item.id}
                >
                  {item.name} · {item.symbol}
                </MenuItem>
              ))}
            </Select>
            {experiment.data?.latestRun === null ? (
              <Typography color="text.secondary">No persisted run for this experiment.</Typography>
            ) : null}
            {runId !== undefined ? (
              <Select
                aria-label="Select run"
                value={runId}
                onChange={(event) => handleRunChange(event.target.value)}
                size="small"
              >
                <MenuItem value={runId}>Latest run · {runId.slice(0, 8)}</MenuItem>
              </Select>
            ) : null}
          </Stack>
        </Surface>
      </Stack>
    );
  if (lineage.isPending) return <CircularProgress aria-label="Loading lineage" />;
  if (lineage.isError || lineage.data === undefined)
    return (
      <EmptyState
        title="Lineage unavailable"
        description="No persisted lineage graph matches this strategy."
      />
    );
  const nodes = lineage.data.nodes;
  const selected = nodes.find((node) => node.id === selectedStrategyId) ?? nodes[0];
  if (selected === undefined)
    return (
      <EmptyState
        title="No lineage evidence"
        description="The strategy has no persisted ancestry graph."
      />
    );
  const generationNumbers = [...new Set(nodes.map((node) => node.generationNumber))].sort(
    (first, second) => first - second,
  );

  const generationGroups = generationNumbers.map((generationNumber) => ({
    generationNumber,
    nodes: nodes.filter((node) => node.generationNumber === generationNumber),
  }));

  const maxRows = Math.max(1, ...generationGroups.map((group) => group.nodes.length));

  const graphContentWidth =
    generationGroups.length * NODE_WIDTH + Math.max(0, generationGroups.length - 1) * COLUMN_GAP;

  const graphWidth = Math.max(760, graphContentWidth + GRAPH_SIDE_PADDING * 2);

  const graphContentHeight = maxRows * NODE_HEIGHT + Math.max(0, maxRows - 1) * ROW_GAP;

  const graphHeight = GRAPH_TOP_PADDING + graphContentHeight + GRAPH_BOTTOM_PADDING;

  const graphStartX = (graphWidth - graphContentWidth) / 2;

  const positions = new Map<string, { readonly x: number; readonly y: number }>(
    generationGroups.flatMap((group, columnIndex) => {
      const columnHeight =
        group.nodes.length * NODE_HEIGHT + Math.max(0, group.nodes.length - 1) * ROW_GAP;

      const startY = GRAPH_TOP_PADDING + (graphContentHeight - columnHeight) / 2;

      const x = graphStartX + columnIndex * (NODE_WIDTH + COLUMN_GAP);

      return group.nodes.map(
        (node, rowIndex) =>
          [
            node.id,
            {
              x,
              y: startY + rowIndex * (NODE_HEIGHT + ROW_GAP),
            },
          ] as const,
      );
    }),
  );

  const referenceById = new Map(
    nodes.map((node) => [node.id, node.sourceStrategyReference] as const),
  );
  return (
    <Stack spacing={3}>
      <HeroSurface>
        <Typography
          color="secondary.main"
          variant="overline"
        >
          LINEAGE EXPLORER
        </Typography>
        <Typography variant="h1">{selected.sourceStrategyReference} ancestry</Typography>
        <Typography color="text.secondary">
          Bounded persisted parent and descendant evidence.
        </Typography>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          marginTop={2}
        >
          <Select
            aria-label="Select lineage experiment"
            value={selectedExperiment.id}
            onChange={(event) => handleExperimentChange(event.target.value)}
            size="small"
          >
            {experiments.data.items.map((item) => (
              <MenuItem
                key={item.id}
                value={item.id}
              >
                {item.name} · {item.symbol}
              </MenuItem>
            ))}
          </Select>
          {runId !== undefined ? (
            <Select
              aria-label="Select lineage run"
              value={runId}
              onChange={(event) => handleRunChange(event.target.value)}
              size="small"
            >
              <MenuItem value={runId}>Run {runId.slice(0, 8)}</MenuItem>
            </Select>
          ) : null}
        </Stack>
        <Stack
          direction="row"
          spacing={1}
          marginTop={2}
        >
          <ExplainWithAiButton
            context={{
              kind: 'lineage',
              strategyId: selectedStrategyId,
              strategyReference: selected.sourceStrategyReference,
              origin: 'real-research',
            }}
          />
          <Button
            onClick={() => navigate(getStrategyPath(selectedStrategyId))}
            size="small"
          >
            Open strategy
          </Button>
        </Stack>
      </HeroSurface>
      <Graph>
        <GraphSvg
          viewBox={`0 0 ${graphWidth} ${graphHeight}`}
          width={graphWidth}
          height={graphHeight}
          role="img"
          aria-label="Persisted strategy lineage graph"
        >
          <defs>
            <marker
              id="lineage-arrow"
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path
                d="M 0 0 L 7 3.5 L 0 7 Z"
                fill="#D7A846"
              />
            </marker>
          </defs>

          {generationGroups.map((group, columnIndex) => {
            const x = graphStartX + columnIndex * (NODE_WIDTH + COLUMN_GAP) + NODE_WIDTH / 2;

            return (
              <text
                key={group.generationNumber}
                x={x}
                y="28"
                fill="#7F8997"
                fontSize="10"
                fontWeight="700"
                letterSpacing="1.1"
                textAnchor="middle"
              >
                GENERATION {group.generationNumber}
              </text>
            );
          })}

          {lineage.data.edges.flatMap((edge) => {
            const child = positions.get(edge.childStrategyId);

            const parents = [edge.parentAId, edge.parentBId].flatMap((id) =>
              id === null ? [] : [id],
            );

            return parents.flatMap((parentId) => {
              const parent = positions.get(parentId);

              if (parent === undefined || child === undefined) {
                return [];
              }

              const startX = parent.x + NODE_WIDTH;
              const startY = parent.y + NODE_HEIGHT / 2;

              const endX = child.x;
              const endY = child.y + NODE_HEIGHT / 2;

              const horizontalDistance = Math.abs(endX - startX);

              const controlOffset = Math.max(34, horizontalDistance * 0.42);

              const isActiveEdge =
                parentId === selectedStrategyId || edge.childStrategyId === selectedStrategyId;

              return [
                <path
                  key={`${parentId}-${edge.childStrategyId}`}
                  d={[
                    `M ${startX} ${startY}`,
                    `C ${startX + controlOffset} ${startY}`,
                    `${endX - controlOffset} ${endY}`,
                    `${endX} ${endY}`,
                  ].join(' ')}
                  fill="none"
                  stroke="#D7A846"
                  strokeOpacity={isActiveEdge ? 0.92 : 0.42}
                  strokeWidth={isActiveEdge ? 1.5 : 1}
                  markerEnd="url(#lineage-arrow)"
                />,
              ];
            });
          })}

          {nodes.map((node) => {
            const position = positions.get(node.id);

            if (position === undefined) return null;

            const isSelected = node.id === selectedStrategyId;

            return (
              <foreignObject
                key={node.id}
                x={position.x}
                y={position.y}
                width={NODE_WIDTH}
                height={NODE_HEIGHT}
              >
                <Node
                  $selected={isSelected}
                  $status={node.selectionStatus}
                  aria-label={`Open strategy ${node.sourceStrategyReference}`}
                  onClick={() => navigate(getStrategyPath(node.id))}
                >
                  <NodeReference>{node.sourceStrategyReference}</NodeReference>

                  <NodeMeta>
                    G{node.generationNumber} · {node.selectionStatus.replaceAll('_', ' ')}
                  </NodeMeta>
                </Node>
              </foreignObject>
            );
          })}
        </GraphSvg>
      </Graph>
      <Surface>
        <Typography variant="h2">Lineage evidence</Typography>

        <Typography
          color="text.secondary"
          variant="body2"
        >
          Persisted parent-to-child reproduction evidence for this ancestry path.
        </Typography>

        <EvidenceList>
          {lineage.data.edges.map((edge) => {
            const parentA =
              edge.parentAId === null
                ? 'Foundation'
                : (referenceById.get(edge.parentAId) ?? edge.parentAId.slice(0, 8));

            const parentB =
              edge.parentBId === null
                ? null
                : (referenceById.get(edge.parentBId) ?? edge.parentBId.slice(0, 8));

            const child =
              referenceById.get(edge.childStrategyId) ?? edge.childStrategyId.slice(0, 8);

            return (
              <EvidenceRow key={edge.id}>
                <Typography variant="body2">
                  {parentA}
                  {parentB === null ? '' : ` × ${parentB}`}
                  {' → '}
                  <strong>{child}</strong>
                </Typography>

                <Typography
                  color="text.secondary"
                  variant="caption"
                >
                  GENERATION {edge.targetGeneration}
                </Typography>
              </EvidenceRow>
            );
          })}
        </EvidenceList>
      </Surface>
    </Stack>
  );
};
