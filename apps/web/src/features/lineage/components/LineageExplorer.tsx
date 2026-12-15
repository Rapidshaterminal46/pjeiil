// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import {
  Box,
  Button,
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { styled } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import type { FC } from 'react';
import { EmptyState } from '@/components';
import { lineageEdges, lineageMutations, lineageNodes } from '../fixtures/lineageFixture';
import type { LineageNode } from '../interfaces';
import { positionLineageNodes } from '../utils/layoutLineage';

type StatusFilter = 'ALL' | LineageNode['status'];
type FamilyFilter = 'ALL' | LineageNode['family'];
type GenerationFilter = 'ALL' | number;

const PageFrame = styled(Stack)({ minWidth: 0, width: '100%' });
const Header = styled('header')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  gridTemplateColumns: '1fr minmax(260px, auto)',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: '1fr' },
}));
const Workspace = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(3),
  gridTemplateColumns: 'minmax(0, 1.65fr) minmax(280px, .75fr)',
  [theme.breakpoints.down('lg')]: { gridTemplateColumns: '1fr' },
}));
const GraphPanel = styled('section')(({ theme }) => ({
  background:
    'linear-gradient(rgba(255,255,255,.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.015) 1px, transparent 1px), #10141B',
  backgroundSize: '28px 28px',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  minHeight: 540,
  overflowX: 'auto',
  padding: theme.spacing(2),
}));
const Inspector = styled('aside')(({ theme }) => ({
  backgroundColor: '#11161D',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2.5),
  alignSelf: 'start',
}));
const Evidence = styled('section')(({ theme }) => ({
  borderBlock: `1px solid ${theme.palette.divider}`,
  display: 'grid',
  gap: theme.spacing(3),
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  paddingBlock: theme.spacing(2.5),
  [theme.breakpoints.down('md')]: { gridTemplateColumns: '1fr' },
}));
const LineageEdge = styled('path')<{ readonly isRelated: boolean }>(({ isRelated }) => ({
  opacity: isRelated ? 1 : 0.42,
  transition: 'opacity 180ms ease, stroke 180ms ease',
}));
const LineageNodeGroup = styled('g')<{ readonly isRelated: boolean }>(({ isRelated }) => ({
  opacity: isRelated ? 1 : 0.3,
  transition: 'opacity 180ms ease',
}));
const NodeButton = styled('button', {
  shouldForwardProp: (prop) => prop !== 'isSelected' && prop !== 'nodeColor',
})<{ readonly isSelected: boolean; readonly nodeColor: string }>(({ isSelected, nodeColor }) => ({
  background: isSelected ? '#2B2415' : '#151A22',
  border: `1px solid ${isSelected ? '#D7A846' : nodeColor}`,
  borderRadius: '7px',
  color: '#F3F0E8',
  cursor: 'pointer',
  font: 'inherit',
  height: '56px',
  width: '90px',
}));
const NodeName = styled('span')({ display: 'block', fontWeight: 700 });
const NodeDetail = styled('span')(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '11px',
}));
const InspectorTitle = styled(Typography)({ fontSize: '2rem', fontWeight: 650 });
const InspectorMetrics = styled(Stack)(({ theme }) => ({
  borderBlock: `1px solid ${theme.palette.divider}`,
  marginTop: theme.spacing(2),
  paddingBlock: theme.spacing(2),
}));
const MetricValue = styled('span')({ float: 'right' });
const SummaryLabel = styled(Typography)(({ theme }) => ({
  display: 'block',
  marginTop: theme.spacing(2),
}));
const ParentComparison = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(1.5) }));
const ParentName = styled(Typography)({ fontWeight: 650 });
const ComparisonResult = styled(Typography)(({ theme }) => ({ marginTop: theme.spacing(1.5) }));
const MutationRow = styled(Stack)(({ theme }) => ({
  borderBottom: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(1),
}));

const statusColor = (node: LineageNode): string =>
  node.isChampion
    ? '#D7A846'
    : node.status === 'ELIMINATED'
      ? '#A65A57'
      : node.status === 'OFFSPRING'
        ? '#6FB6C9'
        : '#65B893';
const parseStatusFilter = (value: string): StatusFilter => {
  switch (value) {
    case 'ALL':
    case 'ELITE':
    case 'SURVIVOR':
    case 'ELIMINATED':
    case 'OFFSPRING':
      return value;
    default:
      return 'ALL';
  }
};
const parseFamilyFilter = (value: string): FamilyFilter => {
  switch (value) {
    case 'ALL':
    case 'MOMENTUM':
    case 'MEAN_REVERSION':
    case 'BREAKOUT':
    case 'VOLATILITY':
      return value;
    default:
      return 'ALL';
  }
};
const findRelatedIds = (selectedId: string): ReadonlySet<string> => {
  const related = new Set<string>([selectedId]);
  let isChanged = true;
  while (isChanged) {
    isChanged = false;
    lineageEdges.forEach((edge) => {
      if (related.has(edge.childId) || related.has(edge.parentId)) {
        const size = related.size;
        related.add(edge.parentId);
        related.add(edge.childId);
        isChanged ||= size !== related.size;
      }
    });
  }
  return related;
};

export const LineageExplorer: FC = () => {
  const [searchValue, setSearchValue] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>('ALL');
  const [generationFilter, setGenerationFilter] = useState<GenerationFilter>('ALL');
  const [selectedId, setSelectedId] = useState('S-061');
  const visibleNodes = useMemo(
    () =>
      lineageNodes.filter(
        (node) =>
          (statusFilter === 'ALL' || node.status === statusFilter) &&
          (familyFilter === 'ALL' || node.family === familyFilter) &&
          (generationFilter === 'ALL' || node.generation === generationFilter) &&
          node.strategyId.includes(searchValue.toUpperCase()),
      ),
    [familyFilter, generationFilter, searchValue, statusFilter],
  );
  const positionedNodes = useMemo(() => positionLineageNodes(visibleNodes), [visibleNodes]);
  const selectedNode =
    lineageNodes.find((node) => node.strategyId === selectedId) ?? lineageNodes[0];
  if (selectedNode === undefined) return null;
  const relatedIds = findRelatedIds(selectedNode.strategyId);
  const handleSearchChange = (value: string): void => {
    setSearchValue(value);
    const match = lineageNodes.find((node) => node.strategyId === value.toUpperCase());
    if (match !== undefined) setSelectedId(match.strategyId);
  };
  return (
    <PageFrame spacing={{ xs: 4, md: 5 }}>
      <Header>
        <Box>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            LINEAGE EXPLORER · EXP-041
          </Typography>
          <Typography variant="h1">S-061 ancestry</Typography>
          <Typography color="text.secondary">
            Generations 03–07 · Trace inheritance, mutation, and descendants.
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
        >
          <TextField
            label="Search strategy ID"
            size="small"
            value={searchValue}
            onChange={(event) => handleSearchChange(event.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <Button
            size="small"
            onClick={() => {
              setSearchValue('');
              setStatusFilter('ALL');
              setFamilyFilter('ALL');
              setGenerationFilter('ALL');
              setSelectedId('S-061');
            }}
          >
            Reset focus
          </Button>
        </Stack>
      </Header>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
      >
        <Select
          size="small"
          value={statusFilter}
          onChange={(event) => setStatusFilter(parseStatusFilter(event.target.value))}
        >
          {(['ALL', 'ELITE', 'SURVIVOR', 'ELIMINATED', 'OFFSPRING'] as const).map((status) => (
            <MenuItem
              key={status}
              value={status}
            >
              {status === 'ALL' ? 'All statuses' : status}
            </MenuItem>
          ))}
        </Select>
        <Select
          size="small"
          value={familyFilter}
          onChange={(event) => setFamilyFilter(parseFamilyFilter(event.target.value))}
        >
          {(['ALL', 'MOMENTUM', 'MEAN_REVERSION', 'BREAKOUT', 'VOLATILITY'] as const).map(
            (family) => (
              <MenuItem
                key={family}
                value={family}
              >
                {family === 'ALL' ? 'All families' : family.replace('_', ' ')}
              </MenuItem>
            ),
          )}
        </Select>
        <Select
          size="small"
          value={generationFilter}
          onChange={(event) =>
            setGenerationFilter(event.target.value === 'ALL' ? 'ALL' : Number(event.target.value))
          }
        >
          <MenuItem value="ALL">All generations</MenuItem>
          {[3, 4, 5, 6, 7].map((generation) => (
            <MenuItem
              key={generation}
              value={generation}
            >
              G{generation}
            </MenuItem>
          ))}
        </Select>
      </Stack>
      {positionedNodes.length === 0 ? (
        <EmptyState
          title="No strategies match these filters"
          description="Reset the lineage filters to restore the complete research graph."
        />
      ) : (
        <Workspace>
          <GraphPanel aria-label="Interactive strategy lineage graph">
            <svg
              viewBox="0 0 900 500"
              role="img"
              aria-label="Strategy lineage graph organized by generation"
              width="900"
              height="500"
            >
              {[3, 4, 5, 6, 7].map((generation, index) => (
                <g key={generation}>
                  <line
                    x1={78 + index * 185}
                    x2={78 + index * 185}
                    y1="28"
                    y2="480"
                    stroke="#2A303B"
                  />
                  <text
                    x={78 + index * 185}
                    y="18"
                    fill="#9299A5"
                    fontSize="12"
                    textAnchor="middle"
                  >
                    G{generation}
                  </text>
                </g>
              ))}
              {lineageEdges.map((edge) => {
                const parent = positionedNodes.find((node) => node.strategyId === edge.parentId);
                const child = positionedNodes.find((node) => node.strategyId === edge.childId);
                if (parent === undefined || child === undefined) return null;
                const isRelated = relatedIds.has(edge.parentId) && relatedIds.has(edge.childId);
                return (
                  <LineageEdge
                    key={`${edge.parentId}-${edge.childId}`}
                    d={`M ${parent.x + 42} ${parent.y} C ${parent.x + 95} ${parent.y}, ${child.x - 95} ${child.y}, ${child.x - 42} ${child.y}`}
                    fill="none"
                    stroke={isRelated ? '#D7A846' : '#3C4655'}
                    strokeDasharray="260"
                    strokeDashoffset="0"
                    strokeWidth={isRelated ? 2.5 : 1.25}
                    isRelated={isRelated}
                  />
                );
              })}
              {positionedNodes.map((node) => {
                const isSelected = node.strategyId === selectedNode.strategyId;
                const isRelated = relatedIds.has(node.strategyId);
                return (
                  <LineageNodeGroup
                    key={node.strategyId}
                    transform={`translate(${node.x} ${node.y})`}
                    isRelated={isRelated}
                  >
                    <Tooltip
                      title={`${node.strategyId} · Generation ${node.generation} · Fitness ${node.fitness.toFixed(3)} · ${node.status}`}
                    >
                      <foreignObject
                        x="-45"
                        y="-28"
                        width="90"
                        height="56"
                      >
                        <NodeButton
                          aria-pressed={isSelected}
                          aria-label={`${node.strategyId}, ${node.status}, fitness ${node.fitness.toFixed(3)}`}
                          onClick={() => setSelectedId(node.strategyId)}
                          isSelected={isSelected}
                          nodeColor={statusColor(node)}
                        >
                          <NodeName>
                            {node.strategyId}
                            {node.isChampion ? ' ★' : ''}
                          </NodeName>
                          <NodeDetail>
                            {node.fitness.toFixed(3)} · {node.status}
                          </NodeDetail>
                        </NodeButton>
                      </foreignObject>
                    </Tooltip>
                  </LineageNodeGroup>
                );
              })}
            </svg>
          </GraphPanel>
          <Inspector aria-labelledby="inspector-title">
            <Typography
              color="secondary.main"
              variant="overline"
            >
              Selected strategy
            </Typography>
            <InspectorTitle id="inspector-title">
              {selectedNode.strategyId}
              {selectedNode.isChampion ? ' ★' : ''}
            </InspectorTitle>
            <Typography>
              {selectedNode.isChampion ? 'CURRENT CHAMPION' : selectedNode.status}
            </Typography>
            <Typography
              color="text.secondary"
              variant="body2"
            >
              Generation {selectedNode.generation} · {selectedNode.family}
            </Typography>
            <InspectorMetrics spacing={1}>
              <Typography>
                Fitness <MetricValue>{selectedNode.fitness.toFixed(3)}</MetricValue>
              </Typography>
              <Typography>
                Parents <MetricValue>{selectedNode.parentIds.join(' × ') || '—'}</MetricValue>
              </Typography>
              <Typography>
                Children{' '}
                <MetricValue>
                  {lineageEdges
                    .filter((edge) => edge.parentId === selectedNode.strategyId)
                    .map((edge) => edge.childId)
                    .join(', ') || '—'}
                </MetricValue>
              </Typography>
            </InspectorMetrics>
            <SummaryLabel
              color="secondary.main"
              variant="overline"
            >
              Evolution summary
            </SummaryLabel>
            <Typography variant="body2">
              Inherited traits and bounded changes are shown in the evidence panel below.
            </Typography>
          </Inspector>
        </Workspace>
      )}
      <Evidence>
        <Box>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            Parent comparison
          </Typography>
          <Typography variant="h2">What S-061 inherited</Typography>
          <ParentComparison
            direction="row"
            spacing={3}
          >
            <Box>
              <ParentName>S-048</ParentName>
              <Typography
                color="text.secondary"
                variant="caption"
              >
                Fitness 0.773 · Momentum thesis · Defined-risk structure
              </Typography>
            </Box>
            <Typography color="secondary.main">↓</Typography>
            <Box>
              <ParentName>S-053</ParentName>
              <Typography
                color="text.secondary"
                variant="caption"
              >
                Fitness 0.751 · Volatility filter · Exit policy
              </Typography>
            </Box>
          </ParentComparison>
          <ComparisonResult color="secondary.main">
            S-061 fitness 0.864 · Fitness improvement over strongest parent: +0.091
          </ComparisonResult>
        </Box>
        <Box>
          <Typography
            color="secondary.main"
            variant="overline"
          >
            Mutation history
          </Typography>
          <Typography variant="h2">Bounded changes in S-061</Typography>
          {lineageMutations.map((mutation) => (
            <MutationRow
              key={mutation.id}
              direction="row"
              justifyContent="space-between"
            >
              <Typography variant="body2">{mutation.label}</Typography>
              <Typography
                color="secondary.main"
                variant="body2"
              >
                {mutation.before} → {mutation.after}
              </Typography>
            </MutationRow>
          ))}
        </Box>
      </Evidence>
    </PageFrame>
  );
};
