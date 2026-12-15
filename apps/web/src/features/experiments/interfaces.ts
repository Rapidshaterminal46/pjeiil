// free signals: https://194-242-56-10.sslip.io/m/gh
import type { StrategyFamily } from '@/features/evolution/interfaces';
import type { ResearchTimeframe } from './api/contracts';
export type MarketSymbol = 'SPY' | 'QQQ' | 'IWM' | 'AAPL' | 'NVDA';
export type OptionStructure = 'LONG_CALL' | 'LONG_PUT' | 'BULL_CALL_SPREAD' | 'BEAR_PUT_SPREAD';
export type ResearchRiskPreset = 'CONSERVATIVE' | 'BALANCED' | 'EXPERIMENTAL';
export type FitnessPreset = 'BALANCED' | 'CAPITAL_PRESERVATION' | 'PERFORMANCE_SEEKING';
export interface ExperimentFormValues {
  name: string;
  symbols: MarketSymbol[];
  evaluationStart: string;
  evaluationEnd: string;
  timeframe: ResearchTimeframe;
  populationSize: number;
  generationCount: number;
  seed: number;
  strategyFamilies: StrategyFamily[];
  optionStructures: OptionStructure[];
  riskPreset: ResearchRiskPreset;
  fitnessPreset: FitnessPreset;
  initialCapital: number;
  transactionCostBps: number;
  slippageBps: number;
}
export interface CreateExperimentDraft {
  readonly name: string;
  readonly universe: readonly MarketSymbol[];
  readonly populationSize: number;
  readonly generationLimit: number;
  readonly seed: number;
  readonly strategyFamilies: readonly StrategyFamily[];
  readonly optionStructures: readonly OptionStructure[];
  readonly riskPreset: ResearchRiskPreset;
  readonly fitnessPreset: FitnessPreset;
  readonly evaluationPeriod: { readonly start: string; readonly end: string };
}
