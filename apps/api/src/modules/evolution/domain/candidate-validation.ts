// free signals: https://194-242-56-10.sslip.io/m/gh
import type { HistoricalEvaluationResult } from "../../evaluation/domain/historical-evaluation";
import type { ValidationPolicy } from "./validation-policy";
import { validateValidationPolicy } from "./validation-policy";

export type ValidationFailureReason =
  | "insufficient_validation_trades"
  | "negative_validation_return"
  | "negative_validation_expectancy"
  | "validation_drawdown_exceeded"
  | "validation_profit_factor_below_minimum"
  | "performance_degradation_exceeded";

export interface PerformanceDegradation {
  readonly returnDegradation: number | null;
  readonly drawdownChange: number;
  readonly expectancyChange: number;
}

export interface CandidateValidationResult {
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly passed: boolean;
  readonly failureReasons: readonly ValidationFailureReason[];
  readonly trainingEvaluation: HistoricalEvaluationResult;
  readonly validationEvaluation: HistoricalEvaluationResult;
  readonly degradation: PerformanceDegradation;
}

export const calculateReturnDegradation = (
  trainingReturn: number,
  validationReturn: number,
  epsilon: number,
): number | null => {
  if (
    !Number.isFinite(trainingReturn) ||
    !Number.isFinite(validationReturn) ||
    !Number.isFinite(epsilon) ||
    epsilon <= 0
  ) {
    throw new Error("Return degradation inputs must be finite and valid.");
  }
  // A non-positive training baseline has no meaningful positive-return
  // degradation ratio; absolute validation gates remain authoritative.
  if (trainingReturn <= 0) return null;
  return (
    (trainingReturn - validationReturn) /
    Math.max(Math.abs(trainingReturn), epsilon)
  );
};

export const calculateReturnPerBar = (
  totalReturn: number,
  barCount: number,
): number => {
  if (!Number.isFinite(totalReturn)) {
    throw new Error("totalReturn must be finite.");
  }

  if (!Number.isInteger(barCount) || barCount < 1) {
    throw new Error("barCount must be a positive integer.");
  }

  if (totalReturn <= -1) {
    return -1;
  }

  return Math.pow(1 + totalReturn, 1 / barCount) - 1;
};

export const assessCandidateValidation = (
  strategyId: string,
  trainingEvaluation: HistoricalEvaluationResult,
  validationEvaluation: HistoricalEvaluationResult,
  policy: ValidationPolicy,
): CandidateValidationResult => {
  validateValidationPolicy(policy);
  if (strategyId.trim() === "") {
    throw new Error("strategyId must not be empty.");
  }
  if (
    trainingEvaluation.genomeFingerprint !==
    validationEvaluation.genomeFingerprint
  ) {
    throw new Error(
      "Training and validation evaluations must describe the same genome.",
    );
  }

  const trainingMetrics = trainingEvaluation.metrics;
  const validationMetrics = validationEvaluation.metrics;
  const trainingReturnPerBar = calculateReturnPerBar(
    trainingMetrics.totalReturnDecimal,
    trainingEvaluation.period.barCount,
  );

  const validationReturnPerBar = calculateReturnPerBar(
    validationMetrics.totalReturnDecimal,
    validationEvaluation.period.barCount,
  );

  const returnDegradation = calculateReturnDegradation(
    trainingReturnPerBar,
    validationReturnPerBar,
    policy.degradationEpsilon,
  );
  const degradation: PerformanceDegradation = {
    returnDegradation,
    drawdownChange:
      Math.abs(validationMetrics.maximumDrawdownDecimal) -
      Math.abs(trainingMetrics.maximumDrawdownDecimal),
    expectancyChange:
      validationMetrics.expectancyCurrencyPerTrade -
      trainingMetrics.expectancyCurrencyPerTrade,
  };
  const failureReasons: ValidationFailureReason[] = [];

  if (validationMetrics.tradeCount < policy.minimumValidationTrades) {
    failureReasons.push("insufficient_validation_trades");
  }
  if (
    policy.requirePositiveReturn &&
    validationMetrics.totalReturnDecimal <= 0
  ) {
    failureReasons.push("negative_validation_return");
  }
  if (
    policy.requirePositiveExpectancy &&
    validationMetrics.expectancyCurrencyPerTrade <= 0
  ) {
    failureReasons.push("negative_validation_expectancy");
  }
  if (
    Math.abs(validationMetrics.maximumDrawdownDecimal) >
    policy.maximumDrawdownDecimal
  ) {
    failureReasons.push("validation_drawdown_exceeded");
  }
  // BE-003 represents an all-winning result with null rather than Infinity;
  // such a result is not below a finite minimum profit-factor threshold.
  if (
    validationMetrics.profitFactor !== null &&
    validationMetrics.profitFactor < policy.minimumProfitFactor
  ) {
    failureReasons.push("validation_profit_factor_below_minimum");
  }
  if (
    returnDegradation !== null &&
    returnDegradation > policy.maximumPerformanceDegradation
  ) {
    failureReasons.push("performance_degradation_exceeded");
  }

  return {
    strategyId,
    genomeFingerprint: trainingEvaluation.genomeFingerprint,
    passed: failureReasons.length === 0,
    failureReasons,
    trainingEvaluation,
    validationEvaluation,
    degradation,
  };
};
