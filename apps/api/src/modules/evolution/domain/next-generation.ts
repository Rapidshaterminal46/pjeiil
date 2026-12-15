// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type {
  PopulationSelectionResult,
  RankedStrategy,
} from "./fitness-selection";
import {
  cloneStrategyGenome,
  crossoverGenomes,
  type CrossoverEvent,
  type CrossoverParent,
} from "./genome-crossover";
import { mutateGenome, type MutationEvent } from "./genome-mutation";
import {
  DEFAULT_EVOLUTION_POLICY,
  validateEvolutionPolicy,
  type EvolutionPolicy,
} from "./evolution-policy";
import { createSeededRandom, type SeededRandom } from "./seeded-random";

export interface EvolutionParentGenome {
  readonly strategyId: string;
  readonly genome: StrategyGenome;
}

export interface GenerateNextGenerationInput {
  readonly selection: PopulationSelectionResult;
  readonly parentGenomes: readonly EvolutionParentGenome[];
  readonly seed: number;
  readonly policy?: EvolutionPolicy;
}

export interface EliteCarryover {
  readonly origin: "elite_carryover";
  readonly logicalId: string;
  readonly sourceStrategyId: string;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
  readonly parentIds: readonly string[];
}

export interface Offspring {
  readonly origin: "offspring";
  readonly logicalId: string;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
  readonly parentIds: readonly string[];
  readonly crossover: CrossoverEvent;
  readonly mutations: readonly MutationEvent[];
}

export type NextGenerationMember = EliteCarryover | Offspring;

export interface NextGenerationResult {
  readonly seed: number;
  readonly targetPopulationSize: number;
  readonly eliteCarryovers: readonly EliteCarryover[];
  readonly offspring: readonly Offspring[];
  readonly genomes: readonly NextGenerationMember[];
}

interface ReproductionParent extends CrossoverParent {
  readonly genomeFingerprint: string;
  readonly rank: number;
}

interface ParentPool {
  readonly ranked: readonly ReproductionParent[];
  readonly byStrategyId: ReadonlyMap<string, ReproductionParent>;
}

const compareSelectedStrategies = (
  left: RankedStrategy,
  right: RankedStrategy,
): number =>
  (left.rank ?? Number.MAX_SAFE_INTEGER) -
    (right.rank ?? Number.MAX_SAFE_INTEGER) ||
  left.strategyId.localeCompare(right.strategyId);

const buildParentPool = (
  selection: PopulationSelectionResult,
  parentGenomes: readonly EvolutionParentGenome[],
): ParentPool => {
  const genomesByStrategyId = new Map<string, StrategyGenome>();
  parentGenomes.forEach((parent) => {
    if (genomesByStrategyId.has(parent.strategyId)) {
      throw new Error("Parent strategy IDs must be unique.");
    }
    genomesByStrategyId.set(parent.strategyId, parent.genome);
  });

  const selected = [...selection.elites, ...selection.survivors].sort(
    compareSelectedStrategies,
  );
  const selectedIds = new Set<string>();
  const ranked = selected.map<ReproductionParent>((selectedStrategy) => {
    if (selectedIds.has(selectedStrategy.strategyId)) {
      throw new Error("A strategy cannot occupy multiple parent-pool slots.");
    }
    selectedIds.add(selectedStrategy.strategyId);
    if (selectedStrategy.rank === null || selectedStrategy.rank < 1) {
      throw new Error("Selected parents must have a positive rank.");
    }
    if (
      selectedStrategy.selectionStatus !== "elite" &&
      selectedStrategy.selectionStatus !== "survivor"
    ) {
      throw new Error("Only elites and survivors may reproduce.");
    }

    const genome = genomesByStrategyId.get(selectedStrategy.strategyId);
    if (genome === undefined) {
      throw new Error(
        `Missing genome for selected strategy ${selectedStrategy.strategyId}.`,
      );
    }
    const validation = validateStrategyGenome(genome);
    if (!validation.isValid) {
      throw new Error(
        `Selected parent ${selectedStrategy.strategyId} has an invalid genome: ${validation.errors.join(" ")}`,
      );
    }
    const genomeFingerprint = calculateGenomeFingerprint(genome);
    if (genomeFingerprint !== selectedStrategy.genomeFingerprint) {
      throw new Error(
        `Selected parent ${selectedStrategy.strategyId} does not match its genome fingerprint.`,
      );
    }

    return {
      strategyId: selectedStrategy.strategyId,
      genome,
      genomeFingerprint,
      rank: selectedStrategy.rank,
    };
  });

  const underlying = ranked[0]?.genome.underlying;
  if (ranked.some((parent) => parent.genome.underlying !== underlying)) {
    throw new Error("All reproduction parents must share one underlying.");
  }

  return {
    ranked,
    byStrategyId: new Map(ranked.map((parent) => [parent.strategyId, parent])),
  };
};

const selectWeightedParent = (
  parents: readonly ReproductionParent[],
  random: SeededRandom,
  parentSelectionBias: number,
  excludedStrategyId?: string,
): ReproductionParent => {
  const available = parents.filter(
    (parent) => parent.strategyId !== excludedStrategyId,
  );
  const choices = available.length > 0 ? available : parents;
  const weightedChoices = choices.map((parent) => ({
    parent,
    weight: 1 / parent.rank ** parentSelectionBias,
  }));
  const totalWeight = weightedChoices.reduce(
    (sum, choice) => sum + choice.weight,
    0,
  );
  let threshold = random.next() * totalWeight;

  for (const choice of weightedChoices) {
    threshold -= choice.weight;
    if (threshold <= 0) return choice.parent;
  }

  const fallback = weightedChoices.at(-1)?.parent;
  if (fallback === undefined) {
    throw new Error("At least one reproduction parent is required.");
  }
  return fallback;
};

const selectParentPair = (
  parentPool: readonly ReproductionParent[],
  policy: EvolutionPolicy,
  random: SeededRandom,
): readonly [ReproductionParent, ReproductionParent] => {
  const parentA = selectWeightedParent(
    parentPool,
    random,
    policy.parentSelectionBias,
  );
  const parentB = selectWeightedParent(
    parentPool,
    random,
    policy.parentSelectionBias,
    parentPool.length > 1 ? parentA.strategyId : undefined,
  );
  return [parentA, parentB];
};

const createEliteCarryovers = (
  selection: PopulationSelectionResult,
  parentPool: ParentPool,
  policy: EvolutionPolicy,
): readonly EliteCarryover[] => {
  if (!policy.eliteCarryover) return [];

  return [...selection.elites]
    .sort(compareSelectedStrategies)
    .map<EliteCarryover>((elite, index) => {
      const parent = parentPool.byStrategyId.get(elite.strategyId);
      if (parent === undefined) {
        throw new Error(`Missing elite parent ${elite.strategyId}.`);
      }
      const genome = cloneStrategyGenome(parent.genome);
      const genomeFingerprint = calculateGenomeFingerprint(genome);
      return {
        origin: "elite_carryover",
        logicalId: `elite-${String(index + 1).padStart(3, "0")}`,
        sourceStrategyId: parent.strategyId,
        genome,
        genomeFingerprint,
        parentIds: [parent.strategyId],
      };
    });
};

const tryCreateOffspring = (
  ordinal: number,
  parentPool: readonly ReproductionParent[],
  existingFingerprints: ReadonlySet<string>,
  policy: EvolutionPolicy,
  random: SeededRandom,
): Offspring | undefined => {
  for (
    let offspringAttempt = 0;
    offspringAttempt < policy.maxOffspringAttempts;
    offspringAttempt += 1
  ) {
    const [parentA, parentB] = selectParentPair(parentPool, policy, random);
    const crossover = crossoverGenomes(parentA, parentB, random);

    for (
      let mutationAttempt = 0;
      mutationAttempt < policy.maxMutationAttempts;
      mutationAttempt += 1
    ) {
      const mutation = mutateGenome(crossover.genome, policy, random);
      const validation = validateStrategyGenome(mutation.genome);
      if (!validation.isValid) continue;

      const genomeFingerprint = calculateGenomeFingerprint(mutation.genome);
      if (existingFingerprints.has(genomeFingerprint)) continue;

      return {
        origin: "offspring",
        logicalId: `offspring-${String(ordinal).padStart(3, "0")}`,
        genome: mutation.genome,
        genomeFingerprint,
        parentIds:
          parentA.strategyId === parentB.strategyId
            ? [parentA.strategyId]
            : [parentA.strategyId, parentB.strategyId],
        crossover: crossover.event,
        mutations: mutation.mutations,
      };
    }
  }

  return undefined;
};

export const generateNextGeneration = (
  input: GenerateNextGenerationInput,
): NextGenerationResult => {
  const policy = input.policy ?? DEFAULT_EVOLUTION_POLICY;
  validateEvolutionPolicy(policy);
  const random = createSeededRandom(input.seed);
  const parentPool = buildParentPool(input.selection, input.parentGenomes);
  const eliteCarryovers = createEliteCarryovers(
    input.selection,
    parentPool,
    policy,
  );

  if (eliteCarryovers.length > policy.targetPopulationSize) {
    throw new Error(
      "targetPopulationSize must not be smaller than elite carryover count.",
    );
  }
  if (
    parentPool.ranked.length === 0 &&
    eliteCarryovers.length < policy.targetPopulationSize
  ) {
    throw new Error(
      "At least one elite or survivor is required for offspring.",
    );
  }

  const existingFingerprints = new Set<string>();
  eliteCarryovers.forEach((elite) => {
    if (existingFingerprints.has(elite.genomeFingerprint)) {
      throw new Error("Elite carryovers must have unique genomes.");
    }
    existingFingerprints.add(elite.genomeFingerprint);
  });

  const requiredOffspringCount =
    policy.targetPopulationSize - eliteCarryovers.length;
  const offspring: Offspring[] = [];
  while (offspring.length < requiredOffspringCount) {
    const child = tryCreateOffspring(
      offspring.length + 1,
      parentPool.ranked,
      existingFingerprints,
      policy,
      random,
    );
    if (child === undefined) {
      throw new Error(
        `Unable to create unique valid offspring ${offspring.length + 1} within configured attempt limits.`,
      );
    }
    offspring.push(child);
    existingFingerprints.add(child.genomeFingerprint);
  }

  const genomes: readonly NextGenerationMember[] = [
    ...eliteCarryovers,
    ...offspring,
  ];
  return {
    seed: input.seed,
    targetPopulationSize: policy.targetPopulationSize,
    eliteCarryovers,
    offspring,
    genomes,
  };
};
