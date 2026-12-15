import type { StrategyEvolutionStatus, StrategyFamily } from '@/features/evolution/interfaces';

export interface LineageNode {
  readonly strategyId: string;
  readonly generation: number;
  readonly family: StrategyFamily;
  readonly fitness: number;
  readonly status: StrategyEvolutionStatus;
  readonly parentIds: readonly string[];
  readonly isChampion: boolean;
}

export interface LineageEdge {
  readonly parentId: string;
  readonly childId: string;
  readonly inheritedTraits: readonly string[];
}
export interface StrategyMutation {
  readonly id: string;
  readonly strategyId: string;
  readonly label: string;
  readonly before: string;
  readonly after: string;
}
export interface PositionedLineageNode extends LineageNode {
  readonly x: number;
  readonly y: number;
}
