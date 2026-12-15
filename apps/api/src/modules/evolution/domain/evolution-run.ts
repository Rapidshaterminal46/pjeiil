import type {
  BenchmarkMetrics,
  HistoricalEvaluationResult,
  PerformanceMetrics,
} from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type { EvolutionPolicy } from "./evolution-policy";
import type { FitnessPolicy } from "./fitness-policy";
import type {
  FitnessNormalizedMetrics,
  PopulationSelectionResult,
  RankedStrategy,
  FitnessRawMetrics,
} from "./fitness-selection";
import type { CrossoverEvent } from "./genome-crossover";
import type { MutationEvent } from "./genome-mutation";
import type { NextGenerationResult } from "./next-generation";
import { createSeededRandom } from "./seeded-random";

export type EvolutionStrategyOrigin =
  "initial" | "elite_carryover" | "offspring";

export interface EvolutionStrategyCandidate {
  readonly strategyId: string;
  readonly generationIndex: number;
  readonly origin: EvolutionStrategyOrigin;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
  readonly parentIds: readonly string[];
  readonly crossover?: CrossoverEvent;
  readonly mutations: readonly MutationEvent[];
}

export interface RunEvolutionInput {
  readonly initialPopulation: readonly EvolutionStrategyCandidate[];
  readonly bars: readonly MarketBar[];
  readonly generations: number;
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly fitnessPolicy: FitnessPolicy;
  readonly evolutionPolicy: EvolutionPolicy;
  readonly seed: number;
}

export interface EvaluatedEvolutionStrategy {
  readonly strategy: EvolutionStrategyCandidate;
  readonly evaluation: HistoricalEvaluationResult;
  readonly fitness: RankedStrategy;
}

export interface GenerationResult {
  readonly generationIndex: number;
  readonly seed: number;
  readonly populationSize: number;
  readonly evaluatedStrategies: readonly EvaluatedEvolutionStrategy[];
  readonly selection: PopulationSelectionResult;
  readonly bestStrategy: EvaluatedEvolutionStrategy | null;
  readonly nextGeneration?: NextGenerationResult;
}

export interface ChampionCandidate {
  readonly strategyId: string;
  readonly generationIndex: number;
  readonly origin: EvolutionStrategyOrigin;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
  readonly fitness: number;
  readonly rawFitness: FitnessRawMetrics;
  readonly normalizedFitness: FitnessNormalizedMetrics;
  readonly historicalMetrics: PerformanceMetrics;
  readonly benchmark: BenchmarkMetrics;
  readonly parentIds: readonly string[];
  readonly crossover?: CrossoverEvent;
  readonly mutations: readonly MutationEvent[];
}

export type EvolutionRunStatus = "completed" | "population_extinct";

export interface EvolutionRunResult {
  readonly status: EvolutionRunStatus;
  readonly seed: number;
  readonly requestedGenerations: number;
  readonly completedGenerations: number;
  readonly generations: readonly GenerationResult[];
  readonly championCandidate: ChampionCandidate | null;
}

const seedSpace = 4_294_967_296;

export const deriveGenerationSeed = (
  runSeed: number,
  generationIndex: number,
): number => {
  if (!Number.isSafeInteger(runSeed)) {
    throw new Error("seed must be a safe integer.");
  }
  if (!Number.isInteger(generationIndex) || generationIndex < 0) {
    throw new Error("generationIndex must be a non-negative integer.");
  }

  const random = createSeededRandom(runSeed);
  let generationSeed = 0;
  for (let index = 0; index <= generationIndex; index += 1) {
    generationSeed = Math.floor(random.next() * seedSpace);
  }
  return generationSeed;
};
