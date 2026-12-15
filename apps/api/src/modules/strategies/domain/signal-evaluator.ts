import {
  averageTrueRange,
  averageVolume,
  exponentialMovingAverage,
  percentageReturn,
  relativeStrengthIndex,
  rollingHighestHigh,
  rollingLowestLow,
  type MarketBar,
} from "./indicators";
import type { StrategyGenome } from "./strategy-genome";
export type StrategySignal = "enter_long" | "enter_short" | "hold";
export interface SignalCondition {
  readonly name: string;
  readonly passed: boolean;
  readonly actual: number | undefined;
  readonly required: number | undefined;
}
export interface SignalEvaluation {
  readonly signal: StrategySignal;
  readonly conditions: readonly SignalCondition[];
}
const condition = (
  name: string,
  actual: number | undefined,
  required: number | undefined,
  passed: boolean,
): SignalCondition => ({ name, actual, required, passed });
const directionSignal = (
  direction: StrategyGenome["thesis"]["direction"],
): StrategySignal =>
  direction === "bullish"
    ? "enter_long"
    : direction === "bearish"
      ? "enter_short"
      : "hold";
export const evaluateStrategySignal = (
  genome: StrategyGenome,
  bars: readonly MarketBar[],
): SignalEvaluation => {
  const lastBar = bars.at(-1);
  if (lastBar === undefined)
    return {
      signal: "hold",
      conditions: [condition("market_data", undefined, undefined, false)],
    };
  const conditions: SignalCondition[] = [];
  const add = (
    name: string,
    actual: number | undefined,
    required: number | undefined,
    passed: boolean,
  ): void => {
    conditions.push(condition(name, actual, required, passed));
  };
  if (genome.entry.momentum.enabled) {
    const actual = percentageReturn(bars, genome.entry.momentum.lookback);
    const required = genome.entry.momentum.minimumReturnPct / 100;
    const passed =
      actual !== undefined &&
      (genome.thesis.direction === "bearish"
        ? actual <= -required
        : actual >= required);
    add("momentum", actual, required, passed);
  }
  if (genome.entry.movingAverage.enabled) {
    const values = bars.map((bar) => bar.close);
    const fast = exponentialMovingAverage(
      values,
      genome.entry.movingAverage.fastPeriod,
    );
    const slow = exponentialMovingAverage(
      values,
      genome.entry.movingAverage.slowPeriod,
    );
    const passed =
      fast !== undefined &&
      slow !== undefined &&
      (genome.thesis.direction === "bearish" ? fast < slow : fast > slow);
    add(
      "ema_trend",
      fast !== undefined && slow !== undefined ? fast - slow : undefined,
      0,
      passed,
    );
  }
  if (genome.entry.rsi.enabled && genome.thesis.family !== "mean_reversion") {
    const actual = relativeStrengthIndex(
      bars.map((bar) => bar.close),
      genome.entry.rsi.period,
    );

    const passed =
      actual !== undefined &&
      actual >= genome.entry.rsi.min &&
      actual <= genome.entry.rsi.max;

    add("rsi", actual, genome.entry.rsi.min, passed);
  }
  if (genome.entry.volume.enabled) {
    const historical = averageVolume(
      bars.slice(0, -1),
      genome.entry.volume.lookback,
    );
    const actual =
      historical === undefined || historical === 0
        ? undefined
        : lastBar.volume / historical;
    add(
      "volume",
      actual,
      genome.entry.volume.minimumMultiplier,
      actual !== undefined && actual >= genome.entry.volume.minimumMultiplier,
    );
  }
  const previousBars = bars.slice(0, -1);
  if (genome.entry.breakout.enabled) {
    const level =
      genome.thesis.direction === "bearish"
        ? rollingLowestLow(previousBars, genome.entry.breakout.lookback)
        : rollingHighestHigh(previousBars, genome.entry.breakout.lookback);
    const passed =
      level !== undefined &&
      (genome.thesis.direction === "bearish"
        ? lastBar.low < level
        : lastBar.high > level);
    add("breakout_previous_range", lastBar.close, level, passed);
  }
  const atr = averageTrueRange(bars, genome.entry.volatility.atrPeriod);
  const atrPct =
    atr === undefined || lastBar.close === 0
      ? undefined
      : (atr / lastBar.close) * 100;
  if (
    genome.entry.volatility.minimumAtrPct !== undefined &&
    genome.thesis.family !== "volatility_expansion"
  )
    add(
      "minimum_atr_pct",
      atrPct,
      genome.entry.volatility.minimumAtrPct,
      atrPct !== undefined && atrPct >= genome.entry.volatility.minimumAtrPct,
    );

  if (
    genome.entry.volatility.maximumAtrPct !== undefined &&
    genome.thesis.family !== "volatility_contraction"
  )
    add(
      "maximum_atr_pct",
      atrPct,
      genome.entry.volatility.maximumAtrPct,
      atrPct !== undefined && atrPct <= genome.entry.volatility.maximumAtrPct,
    );
  if (genome.thesis.family === "mean_reversion" && genome.entry.rsi.enabled) {
    const rsi = relativeStrengthIndex(
      bars.map((bar) => bar.close),
      genome.entry.rsi.period,
    );
    const passed =
      rsi !== undefined &&
      (genome.thesis.direction === "bearish"
        ? rsi >= genome.entry.rsi.max
        : rsi <= genome.entry.rsi.min);
    add(
      "mean_reversion_rsi_extreme",
      rsi,
      genome.thesis.direction === "bearish"
        ? genome.entry.rsi.max
        : genome.entry.rsi.min,
      passed,
    );
  }
  if (genome.thesis.family === "volatility_expansion")
    add(
      "volatility_expansion",
      atrPct,
      genome.entry.volatility.minimumAtrPct,
      atrPct !== undefined &&
        genome.entry.volatility.minimumAtrPct !== undefined &&
        atrPct >= genome.entry.volatility.minimumAtrPct,
    );
  if (genome.thesis.family === "volatility_contraction")
    add(
      "volatility_contraction",
      atrPct,
      genome.entry.volatility.maximumAtrPct,
      atrPct !== undefined &&
        genome.entry.volatility.maximumAtrPct !== undefined &&
        atrPct <= genome.entry.volatility.maximumAtrPct,
    );
  return {
    signal:
      conditions.length > 0 && conditions.every((item) => item.passed)
        ? directionSignal(genome.thesis.direction)
        : "hold",
    conditions,
  };
};
