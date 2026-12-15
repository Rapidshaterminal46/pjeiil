import type { EvaluationPeriod } from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";

export interface ChronologicalSplitPolicy {
  readonly trainingFraction: number;
  readonly validationFraction: number;
  readonly testFraction: number;
}

export interface ChronologicalPartition {
  readonly bars: readonly MarketBar[];
  readonly period: EvaluationPeriod;
}

export interface ChronologicalDataSplit {
  readonly training: ChronologicalPartition;
  readonly validation: ChronologicalPartition;
  readonly test: ChronologicalPartition;
}

export const DEFAULT_CHRONOLOGICAL_SPLIT_POLICY: ChronologicalSplitPolicy =
  Object.freeze({
    trainingFraction: 0.6,
    validationFraction: 0.2,
    testFraction: 0.2,
  });

const fractionTolerance = 1e-9;

const isPositiveFraction = (value: number): boolean =>
  Number.isFinite(value) && value > 0 && value < 1;

export const validateChronologicalSplitPolicy = (
  policy: ChronologicalSplitPolicy,
): void => {
  const fractions = [
    policy.trainingFraction,
    policy.validationFraction,
    policy.testFraction,
  ];
  if (!fractions.every(isPositiveFraction)) {
    throw new Error("Chronological split fractions must be between 0 and 1.");
  }
  const total = fractions.reduce((sum, fraction) => sum + fraction, 0);
  if (Math.abs(total - 1) > fractionTolerance) {
    throw new Error("Chronological split fractions must sum to 1.");
  }
};

export const validateChronologicalBars = (bars: readonly MarketBar[]): void => {
  if (bars.length === 0) {
    throw new Error("Historical bars must not be empty.");
  }
  bars.forEach((bar, index) => {
    if (!Number.isFinite(bar.timestamp.getTime())) {
      throw new Error("Historical bar timestamps must be valid dates.");
    }
    const previous = bars[index - 1];
    if (previous !== undefined && previous.timestamp >= bar.timestamp) {
      throw new Error(
        "Historical bars must have strictly increasing timestamps.",
      );
    }
  });
};

export const createEvaluationPeriod = (
  bars: readonly MarketBar[],
): EvaluationPeriod => {
  const first = bars[0];
  const last = bars.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error("A chronological partition must not be empty.");
  }
  return {
    startTimestamp: first.timestamp,
    endTimestamp: last.timestamp,
    barCount: bars.length,
  };
};

const createPartition = (
  bars: readonly MarketBar[],
): ChronologicalPartition => ({
  bars,
  period: createEvaluationPeriod(bars),
});

export const splitChronologicalBars = (
  bars: readonly MarketBar[],
  policy: ChronologicalSplitPolicy = DEFAULT_CHRONOLOGICAL_SPLIT_POLICY,
): ChronologicalDataSplit => {
  validateChronologicalSplitPolicy(policy);
  validateChronologicalBars(bars);

  const trainingCount = Math.floor(bars.length * policy.trainingFraction);
  const validationCount = Math.floor(bars.length * policy.validationFraction);
  const testCount = bars.length - trainingCount - validationCount;
  if (trainingCount === 0 || validationCount === 0 || testCount === 0) {
    throw new Error(
      "Historical data must produce non-empty training, validation, and test partitions.",
    );
  }

  const validationStart = trainingCount;
  const testStart = trainingCount + validationCount;
  return {
    training: createPartition(bars.slice(0, validationStart)),
    validation: createPartition(bars.slice(validationStart, testStart)),
    test: createPartition(bars.slice(testStart)),
  };
};
