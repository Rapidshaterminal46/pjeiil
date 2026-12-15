// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { LineageEdge, LineageNode, StrategyMutation } from '../interfaces';

export const lineageNodes: readonly LineageNode[] = [
  {
    strategyId: 'S-018',
    generation: 3,
    family: 'MOMENTUM',
    fitness: 0.61,
    status: 'SURVIVOR',
    parentIds: [],
    isChampion: false,
  },
  {
    strategyId: 'S-021',
    generation: 3,
    family: 'BREAKOUT',
    fitness: 0.59,
    status: 'SURVIVOR',
    parentIds: [],
    isChampion: false,
  },
  {
    strategyId: 'S-027',
    generation: 3,
    family: 'VOLATILITY',
    fitness: 0.55,
    status: 'ELIMINATED',
    parentIds: [],
    isChampion: false,
  },
  {
    strategyId: 'S-029',
    generation: 3,
    family: 'VOLATILITY',
    fitness: 0.63,
    status: 'SURVIVOR',
    parentIds: [],
    isChampion: false,
  },
  {
    strategyId: 'S-032',
    generation: 4,
    family: 'MOMENTUM',
    fitness: 0.742,
    status: 'SURVIVOR',
    parentIds: ['S-018', 'S-021'],
    isChampion: false,
  },
  {
    strategyId: 'S-041',
    generation: 4,
    family: 'VOLATILITY',
    fitness: 0.716,
    status: 'SURVIVOR',
    parentIds: ['S-027', 'S-029'],
    isChampion: false,
  },
  {
    strategyId: 'S-048',
    generation: 5,
    family: 'BREAKOUT',
    fitness: 0.773,
    status: 'SURVIVOR',
    parentIds: ['S-032'],
    isChampion: false,
  },
  {
    strategyId: 'S-053',
    generation: 5,
    family: 'VOLATILITY',
    fitness: 0.751,
    status: 'SURVIVOR',
    parentIds: ['S-041'],
    isChampion: false,
  },
  {
    strategyId: 'S-061',
    generation: 6,
    family: 'MOMENTUM',
    fitness: 0.864,
    status: 'ELITE',
    parentIds: ['S-048', 'S-053'],
    isChampion: true,
  },
  {
    strategyId: 'S-068',
    generation: 6,
    family: 'MEAN_REVERSION',
    fitness: 0.442,
    status: 'ELIMINATED',
    parentIds: [],
    isChampion: false,
  },
  {
    strategyId: 'S-074',
    generation: 7,
    family: 'MOMENTUM',
    fitness: 0,
    status: 'OFFSPRING',
    parentIds: ['S-061', 'S-067'],
    isChampion: false,
  },
];

export const lineageEdges: readonly LineageEdge[] = lineageNodes.flatMap((node) =>
  node.parentIds.map((parentId) => ({
    parentId,
    childId: node.strategyId,
    inheritedTraits:
      parentId === 'S-048'
        ? ['Momentum thesis', 'Defined-risk structure']
        : ['Volatility filter', 'Exit policy'],
  })),
);
export const lineageMutations: readonly StrategyMutation[] = [
  { id: 'mutation-1', strategyId: 'S-061', label: 'Risk allocation', before: '5%', after: '3%' },
  {
    id: 'mutation-2',
    strategyId: 'S-061',
    label: 'DTE window',
    before: '14–21 days',
    after: '21–35 days',
  },
];
