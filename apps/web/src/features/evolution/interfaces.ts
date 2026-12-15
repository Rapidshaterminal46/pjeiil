// free signals: https://194-242-56-10.sslip.io/m/gh
export interface FitnessPoint {
  readonly generation: number;
  readonly best: number;
  readonly median: number;
}

export interface PopulationSummary {
  readonly total: number;
  readonly survivors: number;
  readonly eliminated: number;
  readonly offspring: number;
  readonly diversity: number;
}

export interface ChampionSummary {
  readonly strategyId: string;
  readonly generation: number;
  readonly family: string;
  readonly structure: string;
  readonly fitness: number;
  readonly returnPct: number;
  readonly maxDrawdownPct: number;
  readonly parentIds: readonly string[];
}

export interface EvolutionEvent {
  readonly id: string;
  readonly timestamp: string;
  readonly title: string;
  readonly detail: string;
  readonly emphasis: 'birth' | 'champion' | 'mutation' | 'neutral';
}

export type StrategyFamily = 'BREAKOUT' | 'MEAN_REVERSION' | 'MOMENTUM' | 'VOLATILITY';
export type StrategyEvolutionStatus = 'ELIMINATED' | 'ELITE' | 'OFFSPRING' | 'SURVIVOR';

export interface EvolutionStrategy {
  readonly id: string;
  readonly generation: number;
  readonly family: StrategyFamily;
  readonly name: string;
  readonly structure: string;
  readonly fitness: number;
  readonly returnPct: number;
  readonly maxDrawdownPct: number;
  readonly status: StrategyEvolutionStatus;
  readonly parentIds: readonly string[];
  readonly survivalReasons: readonly string[];
  readonly eliminationReasons: readonly string[];
}

export interface EvolutionLabFixture {
  readonly selectionThreshold: number;
  readonly strategies: readonly EvolutionStrategy[];
}
