import { strategyGeneBounds, type NumericRange } from "./gene-bounds";
import type { OptionStructure, StrategyGenome } from "./strategy-genome";
export interface GenomeValidationResult {
  readonly isValid: boolean;
  readonly errors: readonly string[];
}
const supportedStructures: readonly OptionStructure[] = [
  "long_call",
  "long_put",
  "bull_call_spread",
  "bear_put_spread",
];
const validateRange = (
  errors: string[],
  field: string,
  value: number,
  range: NumericRange,
): void => {
  if (!Number.isFinite(value) || value < range.minimum || value > range.maximum)
    errors.push(
      `${field} must be between ${range.minimum} and ${range.maximum}.`,
    );
};
export const validateStrategyGenome = (
  genome: StrategyGenome,
): GenomeValidationResult => {
  const errors: string[] = [];
  if (!Number.isInteger(genome.schemaVersion) || genome.schemaVersion < 1)
    errors.push("schemaVersion must be a positive integer.");
  if (!/^[A-Z]{1,10}$/.test(genome.underlying))
    errors.push("underlying must be an uppercase market symbol.");
  validateRange(
    errors,
    "rsi.period",
    genome.entry.rsi.period,
    strategyGeneBounds.rsiPeriod,
  );
  validateRange(
    errors,
    "rsi.min",
    genome.entry.rsi.min,
    strategyGeneBounds.rsiMinimum,
  );
  validateRange(
    errors,
    "rsi.max",
    genome.entry.rsi.max,
    strategyGeneBounds.rsiMaximum,
  );
  if (genome.entry.rsi.min >= genome.entry.rsi.max)
    errors.push("rsi.min must be less than rsi.max.");
  validateRange(
    errors,
    "movingAverage.fastPeriod",
    genome.entry.movingAverage.fastPeriod,
    strategyGeneBounds.emaFast,
  );
  validateRange(
    errors,
    "movingAverage.slowPeriod",
    genome.entry.movingAverage.slowPeriod,
    strategyGeneBounds.emaSlow,
  );
  if (
    genome.entry.movingAverage.fastPeriod >=
    genome.entry.movingAverage.slowPeriod
  )
    errors.push(
      "movingAverage.fastPeriod must be less than movingAverage.slowPeriod.",
    );
  validateRange(
    errors,
    "momentum.lookback",
    genome.entry.momentum.lookback,
    strategyGeneBounds.momentumLookback,
  );
  validateRange(
    errors,
    "momentum.minimumReturnPct",
    genome.entry.momentum.minimumReturnPct,
    strategyGeneBounds.momentumReturnPct,
  );
  validateRange(
    errors,
    "breakout.lookback",
    genome.entry.breakout.lookback,
    strategyGeneBounds.breakoutLookback,
  );
  validateRange(
    errors,
    "volume.lookback",
    genome.entry.volume.lookback,
    strategyGeneBounds.volumeLookback,
  );
  validateRange(
    errors,
    "volume.minimumMultiplier",
    genome.entry.volume.minimumMultiplier,
    strategyGeneBounds.volumeMultiplier,
  );
  validateRange(
    errors,
    "volatility.atrPeriod",
    genome.entry.volatility.atrPeriod,
    strategyGeneBounds.atrPeriod,
  );
  if (genome.entry.volatility.minimumAtrPct !== undefined)
    validateRange(
      errors,
      "volatility.minimumAtrPct",
      genome.entry.volatility.minimumAtrPct,
      strategyGeneBounds.atrPct,
    );
  if (genome.entry.volatility.maximumAtrPct !== undefined)
    validateRange(
      errors,
      "volatility.maximumAtrPct",
      genome.entry.volatility.maximumAtrPct,
      strategyGeneBounds.atrPct,
    );
  if (
    genome.entry.volatility.minimumAtrPct !== undefined &&
    genome.entry.volatility.maximumAtrPct !== undefined &&
    genome.entry.volatility.minimumAtrPct >
      genome.entry.volatility.maximumAtrPct
  )
    errors.push(
      "volatility.minimumAtrPct must not exceed volatility.maximumAtrPct.",
    );
  validateRange(
    errors,
    "option.minDte",
    genome.option.minDte,
    strategyGeneBounds.minDte,
  );
  validateRange(
    errors,
    "option.maxDte",
    genome.option.maxDte,
    strategyGeneBounds.maxDte,
  );
  validateRange(
    errors,
    "option.targetDelta",
    genome.option.targetDelta,
    strategyGeneBounds.targetDelta,
  );
  validateRange(
    errors,
    "option.maxBidAskSpreadPct",
    genome.option.maxBidAskSpreadPct,
    strategyGeneBounds.bidAskSpreadPct,
  );
  if (genome.option.minDte > genome.option.maxDte)
    errors.push("option.minDte must not exceed option.maxDte.");
  if (!supportedStructures.includes(genome.option.structure))
    errors.push("option.structure is not supported.");
  if (
    genome.thesis.direction === "bullish" &&
    (genome.option.structure === "long_put" ||
      genome.option.structure === "bear_put_spread")
  )
    errors.push("Bullish thesis requires a bullish option structure.");
  if (
    genome.thesis.direction === "bearish" &&
    (genome.option.structure === "long_call" ||
      genome.option.structure === "bull_call_spread")
  )
    errors.push("Bearish thesis requires a bearish option structure.");
  validateRange(
    errors,
    "risk.maxCapitalPct",
    genome.risk.maxCapitalPct,
    strategyGeneBounds.maxCapitalPct,
  );
  validateRange(
    errors,
    "risk.maxLossPct",
    genome.risk.maxLossPct,
    strategyGeneBounds.maxLossPct,
  );
  validateRange(
    errors,
    "risk.stopLossPct",
    genome.risk.stopLossPct,
    strategyGeneBounds.stopLossPct,
  );
  validateRange(
    errors,
    "risk.takeProfitPct",
    genome.risk.takeProfitPct,
    strategyGeneBounds.takeProfitPct,
  );
  validateRange(
    errors,
    "risk.maxOpenPositions",
    genome.risk.maxOpenPositions,
    strategyGeneBounds.maxOpenPositions,
  );
  validateRange(
    errors,
    "exit.maxHoldingDays",
    genome.exit.maxHoldingDays,
    strategyGeneBounds.maxHoldingDays,
  );
  validateRange(
    errors,
    "exit.exitDte",
    genome.exit.exitDte,
    strategyGeneBounds.exitDte,
  );
  if (genome.exit.exitDte >= genome.option.maxDte)
    errors.push("exit.exitDte must be less than option.maxDte.");
  if (genome.exit.atrTrailingStopMultiplier !== undefined)
    validateRange(
      errors,
      "exit.atrTrailingStopMultiplier",
      genome.exit.atrTrailingStopMultiplier,
      strategyGeneBounds.atrTrailingStopMultiplier,
    );
  if (genome.regime.ivRank !== undefined)
    validateRange(
      errors,
      "regime.ivRank",
      genome.regime.ivRank,
      strategyGeneBounds.ivRank,
    );
  return { isValid: errors.length === 0, errors };
};
