export interface ValidationPolicy {
  readonly minimumValidationTrades: number;
  readonly maximumDrawdownDecimal: number;
  readonly requirePositiveReturn: boolean;
  readonly requirePositiveExpectancy: boolean;
  readonly minimumProfitFactor: number;
  readonly maximumPerformanceDegradation: number;
  readonly degradationEpsilon: number;
}

export interface WalkForwardPolicy {
  readonly numberOfFolds: number;
  readonly initialTrainingFraction: number;
  readonly minimumFolds: number;
  readonly minimumActiveFolds: number;
  readonly minimumPositiveReturnFraction: number;
  readonly minimumPositiveExpectancyFraction: number;
  readonly maximumFoldDrawdownDecimal: number;
}

export const DEFAULT_VALIDATION_POLICY: ValidationPolicy = Object.freeze({
  minimumValidationTrades: 3,
  maximumDrawdownDecimal: 0.35,
  requirePositiveReturn: true,
  requirePositiveExpectancy: true,
  minimumProfitFactor: 1,
  maximumPerformanceDegradation: 0.6,
  degradationEpsilon: 1e-12,
});

export const DEFAULT_WALK_FORWARD_POLICY: WalkForwardPolicy = Object.freeze({
  numberOfFolds: 3,
  initialTrainingFraction: 0.4,
  minimumFolds: 3,
  minimumActiveFolds: 2,
  minimumPositiveReturnFraction: 2 / 3,
  minimumPositiveExpectancyFraction: 2 / 3,
  maximumFoldDrawdownDecimal: 0.35,
});

const isFraction = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

const isPositiveInteger = (value: number): boolean =>
  Number.isInteger(value) && value > 0;

export const validateValidationPolicy = (policy: ValidationPolicy): void => {
  if (
    !Number.isInteger(policy.minimumValidationTrades) ||
    policy.minimumValidationTrades < 0
  ) {
    throw new Error("minimumValidationTrades must be a non-negative integer.");
  }
  if (!isFraction(policy.maximumDrawdownDecimal)) {
    throw new Error("maximumDrawdownDecimal must be between 0 and 1.");
  }
  if (
    !Number.isFinite(policy.minimumProfitFactor) ||
    policy.minimumProfitFactor < 0
  ) {
    throw new Error("minimumProfitFactor must be non-negative and finite.");
  }
  if (
    !Number.isFinite(policy.maximumPerformanceDegradation) ||
    policy.maximumPerformanceDegradation < 0
  ) {
    throw new Error(
      "maximumPerformanceDegradation must be non-negative and finite.",
    );
  }
  if (
    !Number.isFinite(policy.degradationEpsilon) ||
    policy.degradationEpsilon <= 0
  ) {
    throw new Error("degradationEpsilon must be positive and finite.");
  }
};

export const validateWalkForwardPolicy = (policy: WalkForwardPolicy): void => {
  if (
    !isPositiveInteger(policy.numberOfFolds) ||
    !isPositiveInteger(policy.minimumFolds)
  ) {
    throw new Error("Walk-forward fold counts must be positive integers.");
  }

  if (policy.minimumFolds > policy.numberOfFolds) {
    throw new Error("minimumFolds must not exceed numberOfFolds.");
  }

  if (
    !Number.isInteger(policy.minimumActiveFolds) ||
    policy.minimumActiveFolds < 1 ||
    policy.minimumActiveFolds > policy.numberOfFolds
  ) {
    throw new Error("minimumActiveFolds must be between 1 and numberOfFolds.");
  }

  if (
    !Number.isFinite(policy.initialTrainingFraction) ||
    policy.initialTrainingFraction <= 0 ||
    policy.initialTrainingFraction >= 1
  ) {
    throw new Error("initialTrainingFraction must be between 0 and 1.");
  }

  if (
    !isFraction(policy.minimumPositiveReturnFraction) ||
    !isFraction(policy.minimumPositiveExpectancyFraction)
  ) {
    throw new Error("Walk-forward pass fractions must be between 0 and 1.");
  }

  if (!isFraction(policy.maximumFoldDrawdownDecimal)) {
    throw new Error("maximumFoldDrawdownDecimal must be between 0 and 1.");
  }
};
