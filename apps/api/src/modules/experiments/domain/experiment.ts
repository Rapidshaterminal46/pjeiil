// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { ChronologicalSplitPolicy } from "../../evolution/domain/chronological-split";
import type { EvolutionPolicy } from "../../evolution/domain/evolution-policy";
import type { FitnessPolicy } from "../../evolution/domain/fitness-policy";
import type { ChampionQualificationPolicy } from "../../evolution/domain/champion-qualification";
import type { MarketRegimeClassifierPolicy } from "../../evolution/domain/market-regime";
import type { RegimeRobustnessPolicy } from "../../evolution/domain/regime-robustness";
import type {
  ValidationPolicy,
  WalkForwardPolicy,
} from "../../evolution/domain/validation-policy";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";

export const EXPERIMENT_CONFIGURATION_VERSION = 1;

export type ExperimentStatus =
  "draft" | "ready" | "running" | "completed" | "failed" | "archived";

export interface InitialStrategyConfiguration {
  readonly strategyReference: string;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
}

export interface SelectionPolicySnapshot {
  readonly eliteFraction: number;
  readonly survivorFraction: number;
}

export type ResearchTimeframe = "1Min" | "5Min" | "15Min" | "1Hour" | "1Day";

export interface ResearchDataSpecification {
  readonly source: "alpaca_market_data";
  readonly timeframe: ResearchTimeframe;
  readonly start: string;
  readonly end: string;
  readonly limit: number;
}

export const DEFAULT_RESEARCH_DATA_SPECIFICATION: ResearchDataSpecification =
  Object.freeze({
    source: "alpaca_market_data",
    timeframe: "1Day",
    start: "2020-01-01T00:00:00.000Z",
    end: "2025-01-01T00:00:00.000Z",
    limit: 2_000,
  });

export interface ExperimentConfiguration {
  readonly configurationVersion: 1;
  readonly symbol: string;
  readonly populationSize: number;
  readonly generationCount: number;
  readonly seed: number;
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly researchData?: ResearchDataSpecification;
  readonly initialPopulation: readonly InitialStrategyConfiguration[];
  readonly fitnessPolicy: FitnessPolicy;
  readonly selectionPolicy: SelectionPolicySnapshot;
  readonly evolutionPolicy: EvolutionPolicy;
  readonly splitPolicy: ChronologicalSplitPolicy;
  readonly validationPolicy: ValidationPolicy;
  readonly walkForwardPolicy: WalkForwardPolicy;
  readonly regimeClassifierPolicy: MarketRegimeClassifierPolicy;
  readonly regimePolicy: RegimeRobustnessPolicy;
  readonly qualificationPolicy: ChampionQualificationPolicy;
}

export interface Experiment {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly symbol: string;
  readonly status: ExperimentStatus;
  readonly configuration: ExperimentConfiguration;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly latestRunId: string | null;
}

export class ExperimentValidationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ExperimentValidationError";
  }
}

export class ExperimentNotFoundError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ExperimentNotFoundError";
  }
}

export class ExperimentConflictError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ExperimentConflictError";
  }
}

const transitions: Readonly<
  Record<ExperimentStatus, readonly ExperimentStatus[]>
> = {
  draft: ["ready", "archived"],
  ready: ["running", "archived"],
  running: ["completed", "failed"],
  completed: ["running", "ready", "archived"],
  failed: ["running", "ready", "archived"],
  archived: [],
};

export const validateExperimentConfiguration = (
  configuration: ExperimentConfiguration,
): void => {
  const invalidPopulation =
    !Number.isInteger(configuration.populationSize) ||
    configuration.populationSize < 1 ||
    configuration.initialPopulation.length !== configuration.populationSize;
  if (
    configuration.configurationVersion !== EXPERIMENT_CONFIGURATION_VERSION ||
    !/^[A-Z]{1,10}$/.test(configuration.symbol) ||
    invalidPopulation ||
    !Number.isInteger(configuration.generationCount) ||
    configuration.generationCount < 1 ||
    !Number.isSafeInteger(configuration.seed) ||
    !Number.isFinite(configuration.initialCapital) ||
    configuration.initialCapital <= 0 ||
    !Number.isFinite(configuration.transactionCostBps) ||
    configuration.transactionCostBps < 0 ||
    !Number.isFinite(configuration.slippageBps) ||
    configuration.slippageBps < 0
  ) {
    throw new ExperimentValidationError("Experiment configuration is invalid.");
  }
  if (configuration.researchData !== undefined) {
    const start = new Date(configuration.researchData.start);
    const end = new Date(configuration.researchData.end);
    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      start >= end ||
      configuration.researchData.limit < 100 ||
      configuration.researchData.limit > 10_000
    )
      throw new ExperimentValidationError(
        "Research data specification is invalid.",
      );
  }
  const references = new Set<string>();
  const fingerprints = new Set<string>();
  for (const initial of configuration.initialPopulation) {
    const validation = validateStrategyGenome(initial.genome);
    const fingerprint = calculateGenomeFingerprint(initial.genome);
    if (
      initial.strategyReference.trim() === "" ||
      references.has(initial.strategyReference) ||
      fingerprints.has(initial.genomeFingerprint) ||
      initial.genome.underlying !== configuration.symbol ||
      !validation.isValid ||
      fingerprint !== initial.genomeFingerprint
    ) {
      throw new ExperimentValidationError(
        "Initial population contains invalid or duplicate strategies.",
      );
    }
    references.add(initial.strategyReference);
    fingerprints.add(initial.genomeFingerprint);
  }
};

export const createExperiment = (input: Experiment): Experiment => {
  validateExperimentConfiguration(input.configuration);
  if (
    input.id.trim() === "" ||
    input.name.trim() === "" ||
    input.symbol !== input.configuration.symbol ||
    !Number.isFinite(input.createdAt.getTime()) ||
    !Number.isFinite(input.updatedAt.getTime())
  ) {
    throw new ExperimentValidationError("Experiment identity is invalid.");
  }
  return input;
};

export const transitionExperiment = (
  experiment: Experiment,
  status: ExperimentStatus,
  updatedAt: Date,
  latestRunId: string | null = experiment.latestRunId,
): Experiment => {
  if (
    !transitions[experiment.status].includes(status) ||
    !Number.isFinite(updatedAt.getTime())
  ) {
    throw new ExperimentConflictError(
      `Experiment cannot transition from ${experiment.status} to ${status}.`,
    );
  }
  return { ...experiment, status, updatedAt, latestRunId };
};
