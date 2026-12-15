import {
  averageTrueRange,
  exponentialMovingAverage,
  type MarketBar,
} from "../../strategies/domain/indicators";
import { validateChronologicalBars } from "./chronological-split";

export type MarketTrendRegime = "bullish" | "bearish" | "sideways";
export type MarketVolatilityRegime = "low" | "normal" | "high";

export interface MarketRegimeClassifierPolicy {
  readonly fastEmaPeriod: number;
  readonly slowEmaPeriod: number;
  readonly minimumTrendSeparationDecimal: number;
  readonly atrPeriod: number;
  readonly volatilityBaselineLookback: number;
  readonly lowVolatilityMultiplier: number;
  readonly highVolatilityMultiplier: number;
}

export interface MarketRegimeClassification {
  readonly timestamp: Date;
  readonly trend: MarketTrendRegime;
  readonly volatility: MarketVolatilityRegime;
  readonly fastEma: number | null;
  readonly slowEma: number | null;
  readonly trendSeparationDecimal: number | null;
  readonly atrPercentDecimal: number | null;
  readonly volatilityBaselineDecimal: number | null;
}

export const DEFAULT_MARKET_REGIME_CLASSIFIER_POLICY: MarketRegimeClassifierPolicy =
  Object.freeze({
    fastEmaPeriod: 10,
    slowEmaPeriod: 30,
    minimumTrendSeparationDecimal: 0.002,
    atrPeriod: 14,
    volatilityBaselineLookback: 30,
    lowVolatilityMultiplier: 0.8,
    highVolatilityMultiplier: 1.2,
  });

const isPositiveInteger = (value: number): boolean =>
  Number.isInteger(value) && value > 0;

const validateRegimeBars = (bars: readonly MarketBar[]): void => {
  if (
    bars.some(
      (bar) =>
        ![bar.open, bar.high, bar.low, bar.close, bar.volume].every(
          Number.isFinite,
        ) ||
        bar.close <= 0 ||
        bar.high < bar.low ||
        bar.open < bar.low ||
        bar.open > bar.high ||
        bar.close < bar.low ||
        bar.close > bar.high ||
        bar.volume < 0,
    )
  ) {
    throw new Error(
      "Market regime bars must contain valid finite OHLCV values.",
    );
  }
};

export const validateMarketRegimeClassifierPolicy = (
  policy: MarketRegimeClassifierPolicy,
): void => {
  if (
    !isPositiveInteger(policy.fastEmaPeriod) ||
    !isPositiveInteger(policy.slowEmaPeriod) ||
    policy.fastEmaPeriod >= policy.slowEmaPeriod
  ) {
    throw new Error("EMA periods must be positive with fast less than slow.");
  }
  if (
    !Number.isFinite(policy.minimumTrendSeparationDecimal) ||
    policy.minimumTrendSeparationDecimal < 0
  ) {
    throw new Error(
      "minimumTrendSeparationDecimal must be non-negative and finite.",
    );
  }
  if (
    !isPositiveInteger(policy.atrPeriod) ||
    !isPositiveInteger(policy.volatilityBaselineLookback)
  ) {
    throw new Error("ATR and volatility baseline periods must be positive.");
  }
  if (
    !Number.isFinite(policy.lowVolatilityMultiplier) ||
    policy.lowVolatilityMultiplier <= 0 ||
    policy.lowVolatilityMultiplier >= 1 ||
    !Number.isFinite(policy.highVolatilityMultiplier) ||
    policy.highVolatilityMultiplier <= 1
  ) {
    throw new Error(
      "Volatility multipliers must place low below 1 and high above 1.",
    );
  }
};

const calculateAtrPercent = (
  bars: readonly MarketBar[],
  endIndex: number,
  atrPeriod: number,
): number | undefined => {
  const current = bars[endIndex];
  if (current === undefined || current.close <= 0) return undefined;
  const atr = averageTrueRange(bars.slice(0, endIndex + 1), atrPeriod);
  if (atr === undefined) return undefined;
  const atrPercent = atr / current.close;
  return Number.isFinite(atrPercent) ? atrPercent : undefined;
};

const calculateVolatilityBaseline = (
  bars: readonly MarketBar[],
  endIndex: number,
  policy: MarketRegimeClassifierPolicy,
): number | undefined => {
  const baselineStart = Math.max(
    policy.atrPeriod,
    endIndex - policy.volatilityBaselineLookback,
  );
  const samples: number[] = [];
  for (let index = baselineStart; index < endIndex; index += 1) {
    const atrPercent = calculateAtrPercent(bars, index, policy.atrPeriod);
    if (atrPercent !== undefined) samples.push(atrPercent);
  }
  if (samples.length === 0) return undefined;
  return samples.reduce((sum, value) => sum + value, 0) / samples.length;
};

const classifyTrend = (
  fastEma: number | undefined,
  slowEma: number | undefined,
  close: number,
  threshold: number,
): readonly [MarketTrendRegime, number | undefined] => {
  if (fastEma === undefined || slowEma === undefined || close <= 0) {
    return ["sideways", undefined];
  }
  const separation = (fastEma - slowEma) / close;
  if (separation > threshold) return ["bullish", separation];
  if (separation < -threshold) return ["bearish", separation];
  return ["sideways", separation];
};

const classifyVolatility = (
  atrPercent: number | undefined,
  baseline: number | undefined,
  policy: MarketRegimeClassifierPolicy,
): MarketVolatilityRegime => {
  if (atrPercent === undefined || baseline === undefined || baseline <= 0) {
    return "normal";
  }
  if (atrPercent < baseline * policy.lowVolatilityMultiplier) return "low";
  if (atrPercent > baseline * policy.highVolatilityMultiplier) return "high";
  return "normal";
};

export const classifyMarketRegime = (
  bars: readonly MarketBar[],
  barIndex: number,
  policy: MarketRegimeClassifierPolicy = DEFAULT_MARKET_REGIME_CLASSIFIER_POLICY,
): MarketRegimeClassification => {
  validateMarketRegimeClassifierPolicy(policy);
  validateChronologicalBars(bars);
  validateRegimeBars(bars);
  if (!Number.isInteger(barIndex) || barIndex < 0 || barIndex >= bars.length) {
    throw new Error("barIndex must identify a historical market bar.");
  }

  const current = bars[barIndex];
  if (current === undefined) {
    throw new Error("barIndex must identify a historical market bar.");
  }
  const availableBars = bars.slice(0, barIndex + 1);
  const closes = availableBars.map((bar) => bar.close);
  const fastEma = exponentialMovingAverage(closes, policy.fastEmaPeriod);
  const slowEma = exponentialMovingAverage(closes, policy.slowEmaPeriod);
  const [trend, trendSeparation] = classifyTrend(
    fastEma,
    slowEma,
    current.close,
    policy.minimumTrendSeparationDecimal,
  );
  const atrPercent = calculateAtrPercent(bars, barIndex, policy.atrPeriod);
  const volatilityBaseline = calculateVolatilityBaseline(
    bars,
    barIndex,
    policy,
  );

  return {
    timestamp: current.timestamp,
    trend,
    volatility: classifyVolatility(atrPercent, volatilityBaseline, policy),
    fastEma: fastEma ?? null,
    slowEma: slowEma ?? null,
    trendSeparationDecimal: trendSeparation ?? null,
    atrPercentDecimal: atrPercent ?? null,
    volatilityBaselineDecimal: volatilityBaseline ?? null,
  };
};
