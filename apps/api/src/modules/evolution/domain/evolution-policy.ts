export interface EvolutionPolicy {
  readonly targetPopulationSize: number;
  readonly eliteCarryover: boolean;
  readonly mutationProbability: number;
  readonly mutationStrength: number;
  readonly maxMutationAttempts: number;
  readonly maxOffspringAttempts: number;
  readonly parentSelectionBias: number;
}

export const DEFAULT_EVOLUTION_POLICY: EvolutionPolicy = Object.freeze({
  targetPopulationSize: 24,
  eliteCarryover: true,
  mutationProbability: 0.35,
  mutationStrength: 0.1,
  maxMutationAttempts: 12,
  maxOffspringAttempts: 200,
  parentSelectionBias: 1.5,
});

const isProbability = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1;

const isPositiveInteger = (value: number): boolean =>
  Number.isInteger(value) && value > 0;

export const validateEvolutionPolicy = (policy: EvolutionPolicy): void => {
  if (!isPositiveInteger(policy.targetPopulationSize)) {
    throw new Error("targetPopulationSize must be a positive integer.");
  }
  if (!isProbability(policy.mutationProbability)) {
    throw new Error("mutationProbability must be between 0 and 1.");
  }
  if (
    !Number.isFinite(policy.mutationStrength) ||
    policy.mutationStrength <= 0 ||
    policy.mutationStrength > 1
  ) {
    throw new Error("mutationStrength must be greater than 0 and at most 1.");
  }
  if (
    !isPositiveInteger(policy.maxMutationAttempts) ||
    !isPositiveInteger(policy.maxOffspringAttempts)
  ) {
    throw new Error("Evolution attempt limits must be positive integers.");
  }
  if (
    !Number.isFinite(policy.parentSelectionBias) ||
    policy.parentSelectionBias <= 0
  ) {
    throw new Error("parentSelectionBias must be positive and finite.");
  }
};
