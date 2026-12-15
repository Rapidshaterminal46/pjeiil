import type { EvolutionStrategy } from '@/features/evolution/interfaces';

export interface GenomeParameter {
  readonly label: string;
  readonly value: string;
}
export interface GenomeGroup {
  readonly title: string;
  readonly parameters: readonly GenomeParameter[];
}
export interface FitnessComponent {
  readonly label: string;
  readonly score: number;
}
export interface RegimeResult {
  readonly regime: string;
  readonly returnPct: number;
  readonly assessment: string;
}
export interface StrategyMutationDetail {
  readonly label: string;
  readonly before: string;
  readonly after: string;
}
export interface BacktestTrade {
  readonly date: string;
  readonly underlying: string;
  readonly structure: string;
  readonly resultPct: number;
  readonly exitReason: string;
}
export interface StrategyDetail {
  readonly strategy: EvolutionStrategy;
  readonly direction: string;
  readonly preferredRegime: string;
  readonly universe: readonly string[];
  readonly thesis: string;
  readonly genome: readonly GenomeGroup[];
  readonly winRate: number;
  readonly profitFactor: number;
  readonly tradeCount: number;
  readonly regimeStability: string;
  readonly fitnessComponents: readonly FitnessComponent[];
  readonly regimes: readonly RegimeResult[];
  readonly inheritedFromFirstParent: readonly string[];
  readonly inheritedFromSecondParent: readonly string[];
  readonly mutations: readonly StrategyMutationDetail[];
  readonly childIds: readonly string[];
  readonly trades: readonly BacktestTrade[];
}
