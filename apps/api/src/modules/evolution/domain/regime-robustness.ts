// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  HistoricalEvaluationResult,
  ResearchTrade,
} from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";
import {
  classifyMarketRegime,
  type MarketRegimeClassifierPolicy,
  type MarketTrendRegime,
  type MarketVolatilityRegime,
} from "./market-regime";

export interface RegimeRobustnessPolicy {
  readonly minimumTradesPerObservedRegime: number;
  readonly minimumObservedRegimes: number;
  readonly maximumRegimeDrawdownDecimal: number;
  readonly minimumRegimeExpectancy: number;
  readonly maximumLosingRegimeFraction: number;
  readonly maximumSingleRegimeDependencyFraction: number;
}

export type RegimeSampleStatus =
  "unobserved" | "insufficient_sample" | "sufficient";

export type RegimeDimension = "trend" | "volatility";
export type RegimeName = MarketTrendRegime | MarketVolatilityRegime;

export interface RegimeAttributedTrade {
  readonly trade: ResearchTrade;
  readonly trend: MarketTrendRegime;
  readonly volatility: MarketVolatilityRegime;
}

export interface RegimePerformance {
  readonly dimension: RegimeDimension;
  readonly regime: RegimeName;
  readonly observed: boolean;
  readonly sampleStatus: RegimeSampleStatus;
  readonly tradeCount: number;
  readonly netPnl: number;
  readonly returnOnInitialCapitalDecimal: number;
  readonly winRate: number;
  readonly expectancyCurrencyPerTrade: number;
  readonly profitFactor: number | null;
  readonly worstTradeNetPnl: number | null;
  readonly tradePnlDrawdownDecimal: number;
  readonly positivePnlDependencyFraction: number;
}

export type RegimeRobustnessFailureReason =
  | "insufficient_sufficiently_sampled_regimes"
  | "regime_expectancy_below_minimum"
  | "losing_regime_fraction_exceeded"
  | "single_regime_dependency_exceeded"
  | "catastrophic_regime_drawdown";

export interface RegimeRobustnessSummary {
  readonly observedRegimes: number;
  readonly sufficientlySampledRegimes: number;
  readonly losingRegimeFraction: number;
  readonly maximumSingleRegimeDependencyFraction: number;
}

export interface RegimeRobustnessResult {
  readonly passed: boolean;
  readonly failureReasons: readonly RegimeRobustnessFailureReason[];
  readonly trendRegimes: readonly RegimePerformance[];
  readonly volatilityRegimes: readonly RegimePerformance[];
  readonly summary: RegimeRobustnessSummary;
}

export const DEFAULT_REGIME_ROBUSTNESS_POLICY: RegimeRobustnessPolicy =
  Object.freeze({
    minimumTradesPerObservedRegime: 3,
    minimumObservedRegimes: 3,
    maximumRegimeDrawdownDecimal: 0.2,
    minimumRegimeExpectancy: 0,
    maximumLosingRegimeFraction: 0.5,
    maximumSingleRegimeDependencyFraction: 0.9,
  });

const trendRegimes: readonly MarketTrendRegime[] = [
  "bullish",
  "bearish",
  "sideways",
];
const volatilityRegimes: readonly MarketVolatilityRegime[] = [
  "low",
  "normal",
  "high",
];

const isFraction = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

export const validateRegimeRobustnessPolicy = (
  policy: RegimeRobustnessPolicy,
): void => {
  if (
    !Number.isInteger(policy.minimumTradesPerObservedRegime) ||
    policy.minimumTradesPerObservedRegime < 1
  ) {
    throw new Error(
      "minimumTradesPerObservedRegime must be a positive integer.",
    );
  }
  if (
    !Number.isInteger(policy.minimumObservedRegimes) ||
    policy.minimumObservedRegimes < 1 ||
    policy.minimumObservedRegimes > 6
  ) {
    throw new Error("minimumObservedRegimes must be between 1 and 6.");
  }
  if (
    !isFraction(policy.maximumRegimeDrawdownDecimal) ||
    !isFraction(policy.maximumLosingRegimeFraction) ||
    !isFraction(policy.maximumSingleRegimeDependencyFraction)
  ) {
    throw new Error("Regime robustness limits must be between 0 and 1.");
  }
  if (!Number.isFinite(policy.minimumRegimeExpectancy)) {
    throw new Error("minimumRegimeExpectancy must be finite.");
  }
};

const timestampKey = (timestamp: Date): number => timestamp.getTime();

export const attributeTradesToEntryRegimes = (
  evaluation: HistoricalEvaluationResult,
  bars: readonly MarketBar[],
  classifierPolicy: MarketRegimeClassifierPolicy,
): readonly RegimeAttributedTrade[] => {
  const barIndexByTimestamp = new Map(
    bars.map((bar, index) => [timestampKey(bar.timestamp), index]),
  );
  return evaluation.trades.map((trade) => {
    const entryIndex = barIndexByTimestamp.get(
      timestampKey(trade.entryTimestamp),
    );
    if (entryIndex === undefined || entryIndex === 0) {
      throw new Error(
        "Every trade entry must match a bar with a completed predecessor.",
      );
    }
    // Entry executes at the current open, so only the regime classified from
    // bars completed through the previous close is known at entry.
    const regime = classifyMarketRegime(bars, entryIndex - 1, classifierPolicy);
    return {
      trade,
      trend: regime.trend,
      volatility: regime.volatility,
    };
  });
};

const calculateTradePnlDrawdown = (
  trades: readonly ResearchTrade[],
  initialCapital: number,
): number => {
  let cumulativePnl = 0;
  let peakPnl = 0;
  let maximumDrawdown = 0;
  trades.forEach((trade) => {
    cumulativePnl += trade.netPnl;
    peakPnl = Math.max(peakPnl, cumulativePnl);
    maximumDrawdown = Math.min(
      maximumDrawdown,
      (cumulativePnl - peakPnl) / initialCapital,
    );
  });
  return maximumDrawdown;
};

const calculateRegimePerformance = (
  dimension: RegimeDimension,
  regime: RegimeName,
  trades: readonly ResearchTrade[],
  initialCapital: number,
  policy: RegimeRobustnessPolicy,
): RegimePerformance => {
  const wins = trades.filter((trade) => trade.netPnl > 0);
  const losses = trades.filter((trade) => trade.netPnl < 0);
  const netPnl = trades.reduce((sum, trade) => sum + trade.netPnl, 0);
  const grossProfit = wins.reduce((sum, trade) => sum + trade.netPnl, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.netPnl, 0);
  const observed = trades.length > 0;

  return {
    dimension,
    regime,
    observed,
    sampleStatus: !observed
      ? "unobserved"
      : trades.length < policy.minimumTradesPerObservedRegime
        ? "insufficient_sample"
        : "sufficient",
    tradeCount: trades.length,
    netPnl,
    returnOnInitialCapitalDecimal: netPnl / initialCapital,
    winRate: trades.length === 0 ? 0 : wins.length / trades.length,
    expectancyCurrencyPerTrade:
      trades.length === 0 ? 0 : netPnl / trades.length,
    profitFactor:
      losses.length === 0 ? null : grossProfit / Math.abs(grossLoss),
    worstTradeNetPnl:
      trades.length === 0
        ? null
        : Math.min(...trades.map((trade) => trade.netPnl)),
    tradePnlDrawdownDecimal: calculateTradePnlDrawdown(trades, initialCapital),
    positivePnlDependencyFraction: 0,
  };
};

const addDependencyFractions = (
  performances: readonly RegimePerformance[],
): readonly RegimePerformance[] => {
  const sufficientlySampled = performances.filter(
    ({ sampleStatus }) => sampleStatus === "sufficient",
  );

  const totalPositivePnl = sufficientlySampled.reduce(
    (sum, performance) => sum + Math.max(performance.netPnl, 0),
    0,
  );

  return performances.map((performance) => ({
    ...performance,

    positivePnlDependencyFraction:
      performance.sampleStatus !== "sufficient" ||
      performance.netPnl <= 0 ||
      totalPositivePnl === 0
        ? 0
        : performance.netPnl / totalPositivePnl,
  }));
};

const calculateLosingRegimeFraction = (
  performances: readonly RegimePerformance[],
): number => {
  if (performances.length === 0) {
    return 0;
  }

  const losingRegimes = performances.filter(({ netPnl }) => netPnl < 0).length;

  return losingRegimes / performances.length;
};

const calculateAggregateExpectancy = (
  performances: readonly RegimePerformance[],
): number => {
  const tradeCount = performances.reduce(
    (sum, performance) => sum + performance.tradeCount,
    0,
  );

  if (tradeCount === 0) {
    return 0;
  }

  const netPnl = performances.reduce(
    (sum, performance) => sum + performance.netPnl,
    0,
  );

  return netPnl / tradeCount;
};

export const assessRegimeRobustness = (
  attributedTrades: readonly RegimeAttributedTrade[],
  initialCapital: number,
  policy: RegimeRobustnessPolicy,
): RegimeRobustnessResult => {
  validateRegimeRobustnessPolicy(policy);
  if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
    throw new Error("initialCapital must be positive and finite.");
  }

  const trendPerformance = addDependencyFractions(
    trendRegimes.map((regime) =>
      calculateRegimePerformance(
        "trend",
        regime,
        attributedTrades
          .filter((item) => item.trend === regime)
          .map((item) => item.trade),
        initialCapital,
        policy,
      ),
    ),
  );
  const volatilityPerformance = addDependencyFractions(
    volatilityRegimes.map((regime) =>
      calculateRegimePerformance(
        "volatility",
        regime,
        attributedTrades
          .filter((item) => item.volatility === regime)
          .map((item) => item.trade),
        initialCapital,
        policy,
      ),
    ),
  );
  const allPerformance = [...trendPerformance, ...volatilityPerformance];

  const sufficientlySampledTrend = trendPerformance.filter(
    ({ sampleStatus }) => sampleStatus === "sufficient",
  );

  const sufficientlySampledVolatility = volatilityPerformance.filter(
    ({ sampleStatus }) => sampleStatus === "sufficient",
  );

  const sufficientlySampled = [
    ...sufficientlySampledTrend,
    ...sufficientlySampledVolatility,
  ];

  const trendLosingFraction = calculateLosingRegimeFraction(
    sufficientlySampledTrend,
  );

  const volatilityLosingFraction = calculateLosingRegimeFraction(
    sufficientlySampledVolatility,
  );

  /*
   * Treat trend and volatility as separate
   * dimensions. A trade belongs to one
   * regime in each dimension, so combining
   * both into one losing-regime denominator
   * would mix two different classifications.
   */
  const losingRegimeFraction = Math.max(
    trendLosingFraction,
    volatilityLosingFraction,
  );

  const maximumSingleRegimeDependencyFraction = Math.max(
    0,
    ...sufficientlySampled.map(
      ({ positivePnlDependencyFraction }) => positivePnlDependencyFraction,
    ),
  );

  const trendAggregateExpectancy = calculateAggregateExpectancy(
    sufficientlySampledTrend,
  );

  const volatilityAggregateExpectancy = calculateAggregateExpectancy(
    sufficientlySampledVolatility,
  );

  const failureReasons: RegimeRobustnessFailureReason[] = [];

  if (sufficientlySampled.length < policy.minimumObservedRegimes) {
    failureReasons.push("insufficient_sufficiently_sampled_regimes");
  }
  if (
    (sufficientlySampledTrend.length > 0 &&
      trendAggregateExpectancy < policy.minimumRegimeExpectancy) ||
    (sufficientlySampledVolatility.length > 0 &&
      volatilityAggregateExpectancy < policy.minimumRegimeExpectancy)
  ) {
    failureReasons.push("regime_expectancy_below_minimum");
  }
  if (losingRegimeFraction > policy.maximumLosingRegimeFraction) {
    failureReasons.push("losing_regime_fraction_exceeded");
  }
  if (
    maximumSingleRegimeDependencyFraction >
    policy.maximumSingleRegimeDependencyFraction
  ) {
    failureReasons.push("single_regime_dependency_exceeded");
  }
  if (
    sufficientlySampled.some(
      ({ tradePnlDrawdownDecimal }) =>
        Math.abs(tradePnlDrawdownDecimal) > policy.maximumRegimeDrawdownDecimal,
    )
  ) {
    failureReasons.push("catastrophic_regime_drawdown");
  }

  return {
    passed: failureReasons.length === 0,
    failureReasons,
    trendRegimes: trendPerformance,
    volatilityRegimes: volatilityPerformance,
    summary: {
      observedRegimes: allPerformance.filter(({ observed }) => observed).length,
      sufficientlySampledRegimes: sufficientlySampled.length,
      losingRegimeFraction,
      maximumSingleRegimeDependencyFraction,
    },
  };
};

export const analyzeRegimeRobustness = (
  evaluation: HistoricalEvaluationResult,
  bars: readonly MarketBar[],
  classifierPolicy: MarketRegimeClassifierPolicy,
  robustnessPolicy: RegimeRobustnessPolicy,
): RegimeRobustnessResult =>
  assessRegimeRobustness(
    attributeTradesToEntryRegimes(evaluation, bars, classifierPolicy),
    evaluation.metrics.initialCapital,
    robustnessPolicy,
  );
