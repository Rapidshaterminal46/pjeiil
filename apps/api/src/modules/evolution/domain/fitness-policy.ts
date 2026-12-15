export interface FitnessWeights {
  readonly excessReturn: number;
  readonly drawdown: number;
  readonly returnToDrawdown: number;
  readonly expectancy: number;
  readonly profitFactor: number;
  readonly efficiency: number;
}

export interface FitnessPolicy {
  readonly minimumTrades: number;
  readonly maximumDrawdownDecimal: number;
  readonly requirePositiveExpectancy: boolean;
  readonly allowRiskViolations: boolean;
  readonly eliteFraction: number;
  readonly survivorFraction: number;
  readonly profitFactorCap: number;
  readonly comparableRatioCap: number;
  readonly divisionEpsilon: number;
  readonly weights: FitnessWeights;
}

const weightTolerance = 1e-9;

export const DEFAULT_FITNESS_POLICY: FitnessPolicy = Object.freeze({
  minimumTrades: 7,
  maximumDrawdownDecimal: 0.35,
  requirePositiveExpectancy: true,
  allowRiskViolations: false,
  eliteFraction: 0.2,
  survivorFraction: 0.5,
  profitFactorCap: 5,
  comparableRatioCap: 100,
  divisionEpsilon: 1e-12,
  weights: Object.freeze({
    excessReturn: 0.3,
    drawdown: 0.25,
    returnToDrawdown: 0.15,
    expectancy: 0.15,
    profitFactor: 0.1,
    efficiency: 0.05,
  }),
});

const isFraction = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

export const validateFitnessPolicy = (policy: FitnessPolicy): void => {
  if (!Number.isInteger(policy.minimumTrades) || policy.minimumTrades < 0) {
    throw new Error("minimumTrades must be a non-negative integer.");
  }
  if (!isFraction(policy.maximumDrawdownDecimal)) {
    throw new Error("maximumDrawdownDecimal must be between 0 and 1.");
  }
  if (
    !isFraction(policy.eliteFraction) ||
    !isFraction(policy.survivorFraction)
  ) {
    throw new Error("Selection fractions must be between 0 and 1.");
  }
  if (policy.eliteFraction + policy.survivorFraction > 1 + weightTolerance) {
    throw new Error("eliteFraction and survivorFraction must not exceed 1.");
  }
  if (
    !Number.isFinite(policy.profitFactorCap) ||
    policy.profitFactorCap <= 0 ||
    !Number.isFinite(policy.comparableRatioCap) ||
    policy.comparableRatioCap <= 0 ||
    !Number.isFinite(policy.divisionEpsilon) ||
    policy.divisionEpsilon <= 0
  ) {
    throw new Error("Fitness comparison limits must be positive and finite.");
  }

  const weightValues: readonly number[] = [
    policy.weights.excessReturn,
    policy.weights.drawdown,
    policy.weights.returnToDrawdown,
    policy.weights.expectancy,
    policy.weights.profitFactor,
    policy.weights.efficiency,
  ];
  if (weightValues.some((weight) => !Number.isFinite(weight) || weight < 0)) {
    throw new Error("Fitness weights must be non-negative finite values.");
  }
  const weightTotal = weightValues.reduce((sum, weight) => sum + weight, 0);
  if (Math.abs(weightTotal - 1) > weightTolerance) {
    throw new Error("Fitness weights must sum to 1.");
  }
};
