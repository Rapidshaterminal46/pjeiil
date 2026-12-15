// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { HistoricalEvaluationResult } from "../../../evaluation/domain/historical-evaluation";
import type { CandidateValidationResult } from "../../../evolution/domain/candidate-validation";
import type { WalkForwardValidationResult } from "../../../evolution/domain/walk-forward-validation";

const copyEvaluation = (
  evaluation: HistoricalEvaluationResult,
): HistoricalEvaluationResult => ({
  ...evaluation,
  period: {
    ...evaluation.period,
    startTimestamp: new Date(evaluation.period.startTimestamp),
    endTimestamp: new Date(evaluation.period.endTimestamp),
  },
  trades: evaluation.trades.map((trade) => ({
    ...trade,
    entryTimestamp: new Date(trade.entryTimestamp),
    exitTimestamp: new Date(trade.exitTimestamp),
  })),
  equityCurve: evaluation.equityCurve.map((point) => ({
    ...point,
    timestamp: new Date(point.timestamp),
  })),
  metrics: { ...evaluation.metrics },
  benchmark: { ...evaluation.benchmark },
  riskViolations: evaluation.riskViolations.map((violation) => ({
    ...violation,
  })),
});

export const copyHistoricalEvaluation = copyEvaluation;

export const copyCandidateValidation = (
  validation: CandidateValidationResult,
): CandidateValidationResult => ({
  ...validation,
  failureReasons: [...validation.failureReasons],
  trainingEvaluation: copyEvaluation(validation.trainingEvaluation),
  validationEvaluation: copyEvaluation(validation.validationEvaluation),
  degradation: { ...validation.degradation },
});

export const copyWalkForward = (
  walkForward: WalkForwardValidationResult,
): WalkForwardValidationResult => ({
  ...walkForward,
  failureReasons: [...walkForward.failureReasons],
  folds: walkForward.folds.map((fold) => ({
    ...fold,
    trainingPeriod: {
      ...fold.trainingPeriod,
      startTimestamp: new Date(fold.trainingPeriod.startTimestamp),
      endTimestamp: new Date(fold.trainingPeriod.endTimestamp),
    },
    validationPeriod: {
      ...fold.validationPeriod,
      startTimestamp: new Date(fold.validationPeriod.startTimestamp),
      endTimestamp: new Date(fold.validationPeriod.endTimestamp),
    },
    evaluation: copyEvaluation(fold.evaluation),
    failureReasons: [...fold.failureReasons],
  })),
  summary: { ...walkForward.summary },
});
