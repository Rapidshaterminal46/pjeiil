// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
export type StrategyFamily =
  | "momentum"
  | "mean_reversion"
  | "breakout"
  | "volatility_expansion"
  | "volatility_contraction";
export type StrategyDirection = "bullish" | "bearish" | "neutral";
export type TrendRegime = "any" | "bullish" | "bearish" | "sideways";
export type VolatilityRegime = "any" | "low" | "normal" | "high";
export type OptionStructure =
  "long_call" | "long_put" | "bull_call_spread" | "bear_put_spread";
export type StrategyStatus =
  "candidate" | "elite" | "survivor" | "eliminated" | "offspring" | "champion";

export interface StrategyThesis {
  readonly family: StrategyFamily;
  readonly direction: StrategyDirection;
}
export interface RegimeFilter {
  readonly trend: TrendRegime;
  readonly volatility: VolatilityRegime;
  readonly ivRank?: number;
}
export interface RsiGene {
  readonly enabled: boolean;
  readonly period: number;
  readonly min: number;
  readonly max: number;
}
export interface MovingAverageGene {
  readonly enabled: boolean;
  readonly type: "ema";
  readonly fastPeriod: number;
  readonly slowPeriod: number;
}
export interface MomentumGene {
  readonly enabled: boolean;
  readonly lookback: number;
  readonly minimumReturnPct: number;
}
export interface BreakoutGene {
  readonly enabled: boolean;
  readonly lookback: number;
}
export interface VolumeGene {
  readonly enabled: boolean;
  readonly lookback: number;
  readonly minimumMultiplier: number;
}
export interface VolatilityGene {
  readonly atrPeriod: number;
  readonly minimumAtrPct?: number;
  readonly maximumAtrPct?: number;
}
export interface EntryGenome {
  readonly rsi: RsiGene;
  readonly movingAverage: MovingAverageGene;
  readonly momentum: MomentumGene;
  readonly breakout: BreakoutGene;
  readonly volume: VolumeGene;
  readonly volatility: VolatilityGene;
}
export interface OptionGenome {
  readonly structure: OptionStructure;
  readonly minDte: number;
  readonly maxDte: number;
  readonly targetDelta: number;
  readonly maxBidAskSpreadPct: number;
}
export interface RiskGenome {
  readonly maxCapitalPct: number;
  readonly maxLossPct: number;
  readonly stopLossPct: number;
  readonly takeProfitPct: number;
  readonly maxOpenPositions: number;
}
export interface ExitGenome {
  readonly maxHoldingDays: number;
  readonly exitDte: number;
  readonly atrTrailingStopMultiplier?: number;
}
export interface StrategyGenome {
  readonly schemaVersion: number;
  readonly underlying: string;
  readonly thesis: StrategyThesis;
  readonly regime: RegimeFilter;
  readonly entry: EntryGenome;
  readonly option: OptionGenome;
  readonly risk: RiskGenome;
  readonly exit: ExitGenome;
}
export interface Strategy {
  readonly id: string;
  readonly generationId: string;
  readonly genome: StrategyGenome;
  readonly parentIds: readonly string[];
  readonly status: StrategyStatus;
  readonly createdAt: Date;
}
