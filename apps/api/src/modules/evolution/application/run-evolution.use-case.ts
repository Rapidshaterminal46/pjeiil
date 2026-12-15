// free signals: https://194-242-56-10.sslip.io/m/gh
import { RunHistoricalEvaluationUseCase } from "../../evaluation/application/run-historical-evaluation.use-case";
import type { HistoricalEvaluationResult } from "../../evaluation/domain/historical-evaluation";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";
import {
  deriveGenerationSeed,
  type ChampionCandidate,
  type EvaluatedEvolutionStrategy,
  type EvolutionRunResult,
  type EvolutionStrategyCandidate,
  type GenerationResult,
  type RunEvolutionInput,
} from "../domain/evolution-run";
import { validateEvolutionPolicy } from "../domain/evolution-policy";
import { validateFitnessPolicy } from "../domain/fitness-policy";
import type {
  FitnessCandidate,
  PopulationSelectionResult,
  RankedStrategy,
} from "../domain/fitness-selection";
import type {
  NextGenerationMember,
  NextGenerationResult,
} from "../domain/next-generation";
import { EvaluatePopulationFitnessUseCase } from "./evaluate-population-fitness.use-case";
import { GenerateNextGenerationUseCase } from "./generate-next-generation.use-case";

interface EvaluationRecord {
  readonly strategy: EvolutionStrategyCandidate;
  readonly evaluation: HistoricalEvaluationResult;
}

const formatStrategyId = (
  generationIndex: number,
  strategyIndex: number,
): string =>
  `G${String(generationIndex).padStart(2, "0")}-S${String(strategyIndex + 1).padStart(3, "0")}`;

const validatePopulation = (
  population: readonly EvolutionStrategyCandidate[],
  generationIndex: number,
): void => {
  if (population.length === 0) {
    throw new Error("Evolution population must not be empty.");
  }

  const strategyIds = new Set<string>();
  const fingerprints = new Set<string>();
  population.forEach((strategy) => {
    if (strategy.strategyId.trim() === "") {
      throw new Error("Evolution strategy IDs must not be empty.");
    }
    if (strategyIds.has(strategy.strategyId)) {
      throw new Error("Evolution strategy IDs must be unique per generation.");
    }
    strategyIds.add(strategy.strategyId);

    if (strategy.generationIndex !== generationIndex) {
      throw new Error(
        `Strategy ${strategy.strategyId} has an invalid generation index.`,
      );
    }

    const validation = validateStrategyGenome(strategy.genome);
    if (!validation.isValid) {
      throw new Error(
        `Strategy ${strategy.strategyId} has an invalid genome: ${validation.errors.join(" ")}`,
      );
    }
    const fingerprint = calculateGenomeFingerprint(strategy.genome);
    if (fingerprint !== strategy.genomeFingerprint) {
      throw new Error(
        `Strategy ${strategy.strategyId} does not match its genome fingerprint.`,
      );
    }
    if (fingerprints.has(fingerprint)) {
      throw new Error(
        "Evolution populations must not contain duplicate genomes.",
      );
    }
    fingerprints.add(fingerprint);
  });
};

const validateInitialPopulation = (
  population: readonly EvolutionStrategyCandidate[],
): void => {
  validatePopulation(population, 0);
  population.forEach((strategy) => {
    if (
      strategy.origin !== "initial" ||
      strategy.parentIds.length > 0 ||
      strategy.crossover !== undefined ||
      strategy.mutations.length > 0
    ) {
      throw new Error(
        "Initial strategies must have initial origin and no lineage parents or operators.",
      );
    }
  });
};

const validateInput = (input: RunEvolutionInput): void => {
  if (!Number.isInteger(input.generations) || input.generations <= 0) {
    throw new Error("generations must be a positive integer.");
  }
  if (!Number.isSafeInteger(input.seed)) {
    throw new Error("seed must be a safe integer.");
  }
  validateFitnessPolicy(input.fitnessPolicy);
  validateEvolutionPolicy(input.evolutionPolicy);
  validateInitialPopulation(input.initialPopulation);
};

const indexFitnessResults = (
  selection: PopulationSelectionResult,
): ReadonlyMap<string, RankedStrategy> =>
  new Map(
    [...selection.ranked, ...selection.ineligible].map((strategy) => [
      strategy.strategyId,
      strategy,
    ]),
  );

const combineEvaluationAndFitness = (
  records: readonly EvaluationRecord[],
  selection: PopulationSelectionResult,
): readonly EvaluatedEvolutionStrategy[] => {
  const fitnessByStrategyId = indexFitnessResults(selection);
  return records.map(({ strategy, evaluation }) => {
    const fitness = fitnessByStrategyId.get(strategy.strategyId);
    if (fitness === undefined) {
      throw new Error(
        `Missing fitness evidence for strategy ${strategy.strategyId}.`,
      );
    }
    return { strategy, evaluation, fitness };
  });
};

const findBestStrategy = (
  evaluatedStrategies: readonly EvaluatedEvolutionStrategy[],
  selection: PopulationSelectionResult,
): EvaluatedEvolutionStrategy | null => {
  const bestRanked = selection.ranked[0];
  if (bestRanked === undefined) return null;
  return (
    evaluatedStrategies.find(
      ({ strategy }) => strategy.strategyId === bestRanked.strategyId,
    ) ?? null
  );
};

const createChampionCandidate = (
  bestStrategy: EvaluatedEvolutionStrategy | null,
): ChampionCandidate | null => {
  if (bestStrategy === null) return null;
  const { strategy, evaluation, fitness } = bestStrategy;
  if (
    !fitness.eligible ||
    fitness.fitness === null ||
    fitness.raw === null ||
    fitness.normalized === null
  ) {
    throw new Error(
      "The best ranked strategy must have complete fitness evidence.",
    );
  }

  return {
    strategyId: strategy.strategyId,
    generationIndex: strategy.generationIndex,
    origin: strategy.origin,
    genome: strategy.genome,
    genomeFingerprint: strategy.genomeFingerprint,
    fitness: fitness.fitness,
    rawFitness: fitness.raw,
    normalizedFitness: fitness.normalized,
    historicalMetrics: evaluation.metrics,
    benchmark: evaluation.benchmark,
    parentIds: strategy.parentIds,
    ...(strategy.crossover === undefined
      ? {}
      : { crossover: strategy.crossover }),
    mutations: strategy.mutations,
  };
};

const asEvolutionStrategy = (
  member: NextGenerationMember,
  generationIndex: number,
  strategyIndex: number,
): EvolutionStrategyCandidate => {
  const common = {
    strategyId: formatStrategyId(generationIndex, strategyIndex),
    generationIndex,
    genome: member.genome,
    genomeFingerprint: member.genomeFingerprint,
    parentIds: member.parentIds,
  };

  if (member.origin === "elite_carryover") {
    return {
      ...common,
      origin: "elite_carryover",
      mutations: [],
    };
  }

  return {
    ...common,
    origin: "offspring",
    crossover: member.crossover,
    mutations: member.mutations,
  };
};

const asNextPopulation = (
  result: NextGenerationResult,
  generationIndex: number,
): readonly EvolutionStrategyCandidate[] =>
  result.genomes.map((member, index) =>
    asEvolutionStrategy(member, generationIndex, index),
  );

const hasReproductionPool = (selection: PopulationSelectionResult): boolean =>
  selection.elites.length + selection.survivors.length > 0;

const yieldToEventLoop = (): Promise<void> =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

type GenerationCompleteHandler = (
  generation: GenerationResult,
) => Promise<void>;

export class RunEvolutionUseCase {
  private readonly historicalEvaluation = new RunHistoricalEvaluationUseCase();

  private readonly populationFitness = new EvaluatePopulationFitnessUseCase();

  private readonly nextGeneration = new GenerateNextGenerationUseCase();

  private *iterate(
    input: RunEvolutionInput,
  ): Generator<GenerationResult, EvolutionRunResult, void> {
    validateInput(input);

    let population: readonly EvolutionStrategyCandidate[] = [
      ...input.initialPopulation,
    ];

    const generations: GenerationResult[] = [];

    for (
      let generationIndex = 0;
      generationIndex < input.generations;
      generationIndex += 1
    ) {
      validatePopulation(population, generationIndex);

      const generationSeed = deriveGenerationSeed(input.seed, generationIndex);

      const evaluationRecords = population.map<EvaluationRecord>(
        (strategy) => ({
          strategy,

          evaluation: this.historicalEvaluation.execute({
            genome: strategy.genome,
            bars: input.bars,
            initialCapital: input.initialCapital,
            transactionCostBps: input.transactionCostBps,
            slippageBps: input.slippageBps,
          }),
        }),
      );

      const fitnessCandidates = evaluationRecords.map<FitnessCandidate>(
        ({ strategy, evaluation }) => ({
          strategyId: strategy.strategyId,

          genomeFingerprint: strategy.genomeFingerprint,

          evaluation,
        }),
      );

      const selection = this.populationFitness.execute(
        fitnessCandidates,
        input.fitnessPolicy,
      );

      const evaluatedStrategies = combineEvaluationAndFitness(
        evaluationRecords,
        selection,
      );

      const bestStrategy = findBestStrategy(evaluatedStrategies, selection);

      const isFinalGeneration = generationIndex === input.generations - 1;

      if (isFinalGeneration) {
        const generation: GenerationResult = {
          generationIndex,
          seed: generationSeed,
          populationSize: population.length,
          evaluatedStrategies,
          selection,
          bestStrategy,
        };

        generations.push(generation);

        yield generation;

        return {
          status: "completed",
          seed: input.seed,
          requestedGenerations: input.generations,
          completedGenerations: generations.length,
          generations,
          championCandidate: createChampionCandidate(bestStrategy),
        };
      }

      if (!hasReproductionPool(selection)) {
        const generation: GenerationResult = {
          generationIndex,
          seed: generationSeed,
          populationSize: population.length,
          evaluatedStrategies,
          selection,
          bestStrategy,
        };

        generations.push(generation);

        yield generation;

        return {
          status: "population_extinct",
          seed: input.seed,
          requestedGenerations: input.generations,
          completedGenerations: generations.length,
          generations,
          championCandidate: null,
        };
      }

      const generatedPopulation = this.nextGeneration.execute({
        selection,

        parentGenomes: population.map(({ strategyId, genome }) => ({
          strategyId,
          genome,
        })),

        seed: generationSeed,
        policy: input.evolutionPolicy,
      });

      const generation: GenerationResult = {
        generationIndex,
        seed: generationSeed,
        populationSize: population.length,
        evaluatedStrategies,
        selection,
        bestStrategy,
        nextGeneration: generatedPopulation,
      };

      generations.push(generation);

      yield generation;

      population = asNextPopulation(generatedPopulation, generationIndex + 1);
    }

    throw new Error("Evolution run ended without a terminal result.");
  }

  public execute(input: RunEvolutionInput): EvolutionRunResult {
    const iterator = this.iterate(input);

    let step = iterator.next();

    while (!step.done) {
      step = iterator.next();
    }

    return step.value;
  }

  public async executeIncremental(
    input: RunEvolutionInput,
    onGenerationComplete: GenerationCompleteHandler,
  ): Promise<EvolutionRunResult> {
    const iterator = this.iterate(input);

    let step = iterator.next();

    while (!step.done) {
      await onGenerationComplete(step.value);

      await yieldToEventLoop();

      step = iterator.next();
    }

    return step.value;
  }
}
