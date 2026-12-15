// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import {
  runUnderlyingSignalBacktest,
  type EvaluationPeriod,
  type HistoricalEvaluationInput,
  type HistoricalEvaluationResult,
} from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  createEvaluationPeriod,
  validateChronologicalBars,
} from "./chronological-split";
import type { WalkForwardPolicy } from "./validation-policy";
import { validateWalkForwardPolicy } from "./validation-policy";

export type WalkForwardFoldFailureReason =
  | "no_trades_in_fold"
  | "non_positive_fold_return"
  | "non_positive_fold_expectancy"
  | "fold_drawdown_exceeded";

export type WalkForwardFailureReason =
  | "insufficient_folds"
  | "insufficient_active_folds"
  | "insufficient_positive_return_folds"
  | "insufficient_positive_expectancy_folds"
  | "catastrophic_fold_drawdown";

export interface WalkForwardFoldResult {
  readonly foldIndex: number;
  readonly trainingPeriod: EvaluationPeriod;
  readonly validationPeriod: EvaluationPeriod;
  readonly evaluation: HistoricalEvaluationResult;
  readonly active: boolean;
  readonly passed: boolean;
  readonly failureReasons: readonly WalkForwardFoldFailureReason[];
}

export interface WalkForwardSummary {
  readonly foldCount: number;
  readonly activeFoldCount: number;
  readonly positiveReturnFolds: number;
  readonly positiveExpectancyFolds: number;
  readonly positiveReturnFraction: number;
  readonly positiveExpectancyFraction: number;
  readonly averageReturnDecimal: number;
  readonly worstReturnDecimal: number;
  readonly averageDrawdownDecimal: number;
  readonly worstDrawdownDecimal: number;
  readonly averageExpectancyCurrencyPerTrade: number;
  readonly averageProfitFactor: number | null;
}

export interface WalkForwardValidationResult {
  readonly passed: boolean;
  readonly failureReasons: readonly WalkForwardFailureReason[];
  readonly folds: readonly WalkForwardFoldResult[];
  readonly summary: WalkForwardSummary;
}

export interface RunWalkForwardValidationInput {
  readonly genome: StrategyGenome;
  readonly bars: readonly MarketBar[];
  readonly signalContextBars?: readonly MarketBar[];
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly policy: WalkForwardPolicy;
}

interface FoldWindow {
  readonly foldIndex: number;
  readonly trainingBars: readonly MarketBar[];
  readonly validationBars: readonly MarketBar[];
}

const createFoldWindows = (
  bars: readonly MarketBar[],
  policy: WalkForwardPolicy,
): readonly FoldWindow[] => {
  const initialTrainingCount = Math.floor(
    bars.length * policy.initialTrainingFraction,
  );

  const remainingCount = bars.length - initialTrainingCount;

  if (initialTrainingCount === 0 || remainingCount < policy.numberOfFolds) {
    throw new Error(
      "Walk-forward data must provide non-empty training and validation windows for every fold.",
    );
  }

  const baseValidationSize = Math.floor(remainingCount / policy.numberOfFolds);

  const remainder = remainingCount % policy.numberOfFolds;

  const windows: FoldWindow[] = [];

  let validationStart = initialTrainingCount;

  for (let foldIndex = 0; foldIndex < policy.numberOfFolds; foldIndex += 1) {
    const validationSize = baseValidationSize + (foldIndex < remainder ? 1 : 0);

    const validationEnd = validationStart + validationSize;

    windows.push({
      foldIndex,

      trainingBars: bars.slice(0, validationStart),

      validationBars: bars.slice(validationStart, validationEnd),
    });

    validationStart = validationEnd;
  }

  return windows;
};

const evaluateFold = (
  input: RunWalkForwardValidationInput,
  window: FoldWindow,
): WalkForwardFoldResult => {
  const evaluationInput: HistoricalEvaluationInput = {
    genome: input.genome,

    bars: window.validationBars,

    signalContextBars: [
      ...(input.signalContextBars ?? []),
      ...window.trainingBars,
    ],

    initialCapital: input.initialCapital,

    transactionCostBps: input.transactionCostBps,

    slippageBps: input.slippageBps,
  };

  const evaluation = runUnderlyingSignalBacktest(evaluationInput);

  const active = evaluation.metrics.tradeCount > 0;

  const failureReasons: WalkForwardFoldFailureReason[] = [];

  /*
   * No-trade windows are not losing windows.
   *
   * They are tracked separately as inactive.
   * The run-level policy requires enough
   * genuinely active folds before the
   * strategy can pass.
   */
  if (!active) {
    failureReasons.push("no_trades_in_fold");
  } else {
    if (evaluation.metrics.totalReturnDecimal <= 0) {
      failureReasons.push("non_positive_fold_return");
    }

    if (evaluation.metrics.expectancyCurrencyPerTrade <= 0) {
      failureReasons.push("non_positive_fold_expectancy");
    }
  }

  if (
    Math.abs(evaluation.metrics.maximumDrawdownDecimal) >
    input.policy.maximumFoldDrawdownDecimal
  ) {
    failureReasons.push("fold_drawdown_exceeded");
  }

  return {
    foldIndex: window.foldIndex,

    trainingPeriod: createEvaluationPeriod(window.trainingBars),

    validationPeriod: createEvaluationPeriod(window.validationBars),

    evaluation,
    active,

    passed: active && failureReasons.length === 0,

    failureReasons,
  };
};

const average = (values: readonly number[]): number =>
  values.length === 0
    ? 0
    : values.reduce((sum, value) => sum + value, 0) / values.length;

const summarizeFolds = (
  folds: readonly WalkForwardFoldResult[],
): WalkForwardSummary => {
  const returns = folds.map(
    ({ evaluation }) => evaluation.metrics.totalReturnDecimal,
  );

  const drawdowns = folds.map(
    ({ evaluation }) => evaluation.metrics.maximumDrawdownDecimal,
  );

  const expectancies = folds.map(
    ({ evaluation }) => evaluation.metrics.expectancyCurrencyPerTrade,
  );

  const activeFolds = folds.filter(({ active }) => active);

  const positiveReturnFolds = activeFolds.filter(
    ({ evaluation }) => evaluation.metrics.totalReturnDecimal > 0,
  ).length;

  const positiveExpectancyFolds = activeFolds.filter(
    ({ evaluation }) => evaluation.metrics.expectancyCurrencyPerTrade > 0,
  ).length;

  const profitFactors = activeFolds.flatMap(({ evaluation }) =>
    evaluation.metrics.profitFactor === null
      ? []
      : [evaluation.metrics.profitFactor],
  );

  const activeFoldCount = activeFolds.length;

  return {
    foldCount: folds.length,

    activeFoldCount,

    positiveReturnFolds,

    positiveExpectancyFolds,

    positiveReturnFraction:
      activeFoldCount === 0 ? 0 : positiveReturnFolds / activeFoldCount,

    positiveExpectancyFraction:
      activeFoldCount === 0 ? 0 : positiveExpectancyFolds / activeFoldCount,

    averageReturnDecimal: average(returns),

    worstReturnDecimal: returns.length === 0 ? 0 : Math.min(...returns),

    averageDrawdownDecimal: average(drawdowns),

    worstDrawdownDecimal: drawdowns.length === 0 ? 0 : Math.min(...drawdowns),

    averageExpectancyCurrencyPerTrade: average(expectancies),

    averageProfitFactor:
      profitFactors.length === 0 ? null : average(profitFactors),
  };
};

export const runWalkForwardValidation = (
  input: RunWalkForwardValidationInput,
): WalkForwardValidationResult => {
  validateWalkForwardPolicy(input.policy);

  validateChronologicalBars(input.bars);

  const folds = createFoldWindows(input.bars, input.policy).map((window) =>
    evaluateFold(input, window),
  );

  const summary = summarizeFolds(folds);

  const failureReasons: WalkForwardFailureReason[] = [];

  if (summary.foldCount < input.policy.minimumFolds) {
    failureReasons.push("insufficient_folds");
  }

  if (summary.activeFoldCount < input.policy.minimumActiveFolds) {
    failureReasons.push("insufficient_active_folds");
  }

  if (
    summary.positiveReturnFraction < input.policy.minimumPositiveReturnFraction
  ) {
    failureReasons.push("insufficient_positive_return_folds");
  }

  if (
    summary.positiveExpectancyFraction <
    input.policy.minimumPositiveExpectancyFraction
  ) {
    failureReasons.push("insufficient_positive_expectancy_folds");
  }

  if (
    folds.some(
      ({ evaluation }) =>
        Math.abs(evaluation.metrics.maximumDrawdownDecimal) >
        input.policy.maximumFoldDrawdownDecimal,
    )
  ) {
    failureReasons.push("catastrophic_fold_drawdown");
  }

  return {
    passed: failureReasons.length === 0,

    failureReasons,
    folds,
    summary,
  };
};
