import { randomUUID } from "node:crypto";
import {
  DEFAULT_CHRONOLOGICAL_SPLIT_POLICY,
  validateChronologicalSplitPolicy,
} from "../../evolution/domain/chronological-split";
import { DEFAULT_CHAMPION_QUALIFICATION_POLICY } from "../../evolution/domain/champion-qualification";
import {
  DEFAULT_EVOLUTION_POLICY,
  validateEvolutionPolicy,
} from "../../evolution/domain/evolution-policy";
import {
  DEFAULT_FITNESS_POLICY,
  validateFitnessPolicy,
} from "../../evolution/domain/fitness-policy";
import {
  DEFAULT_MARKET_REGIME_CLASSIFIER_POLICY,
  validateMarketRegimeClassifierPolicy,
} from "../../evolution/domain/market-regime";
import {
  DEFAULT_REGIME_ROBUSTNESS_POLICY,
  validateRegimeRobustnessPolicy,
} from "../../evolution/domain/regime-robustness";
import {
  DEFAULT_VALIDATION_POLICY,
  DEFAULT_WALK_FORWARD_POLICY,
  validateValidationPolicy,
  validateWalkForwardPolicy,
} from "../../evolution/domain/validation-policy";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  createExperiment,
  DEFAULT_RESEARCH_DATA_SPECIFICATION,
  EXPERIMENT_CONFIGURATION_VERSION,
  ExperimentNotFoundError,
  type Experiment,
  type ExperimentConfiguration,
  type ExperimentStatus,
  type ResearchDataSpecification,
  validateExperimentConfiguration,
} from "../domain/experiment";
import type {
  ExperimentRepository,
  PageResult,
  ResearchRunRepository,
} from "./ports/experiment-repositories";
import type {
  EvolutionRun,
  PersistedQualificationEvidence,
} from "../domain/research-run";

export interface CreateExperimentInput {
  readonly name: string;
  readonly description?: string;
  readonly symbol: string;
  readonly populationSize: number;
  readonly generationCount: number;
  readonly seed: number;
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly researchData?: ResearchDataSpecification;
  readonly initialPopulation: readonly StrategyGenome[];
  readonly createdAt: Date;
}

const createConfiguration = (
  input: CreateExperimentInput,
): ExperimentConfiguration => {
  const fitnessPolicy = structuredClone(DEFAULT_FITNESS_POLICY);
  const configuration: ExperimentConfiguration = {
    configurationVersion: EXPERIMENT_CONFIGURATION_VERSION,
    symbol: input.symbol,
    populationSize: input.populationSize,
    generationCount: input.generationCount,
    seed: input.seed,
    initialCapital: input.initialCapital,
    transactionCostBps: input.transactionCostBps,
    slippageBps: input.slippageBps,
    researchData: structuredClone(
      input.researchData ?? DEFAULT_RESEARCH_DATA_SPECIFICATION,
    ),
    initialPopulation: input.initialPopulation.map((genome, index) => ({
      strategyReference: `initial-${String(index + 1).padStart(3, "0")}`,
      genome: structuredClone(genome),
      genomeFingerprint: calculateGenomeFingerprint(genome),
    })),
    fitnessPolicy,
    selectionPolicy: {
      eliteFraction: fitnessPolicy.eliteFraction,
      survivorFraction: fitnessPolicy.survivorFraction,
    },
    evolutionPolicy: {
      ...structuredClone(DEFAULT_EVOLUTION_POLICY),
      targetPopulationSize: input.populationSize,
    },
    splitPolicy: structuredClone(DEFAULT_CHRONOLOGICAL_SPLIT_POLICY),
    validationPolicy: structuredClone(DEFAULT_VALIDATION_POLICY),
    walkForwardPolicy: structuredClone(DEFAULT_WALK_FORWARD_POLICY),
    regimeClassifierPolicy: structuredClone(
      DEFAULT_MARKET_REGIME_CLASSIFIER_POLICY,
    ),
    regimePolicy: structuredClone(DEFAULT_REGIME_ROBUSTNESS_POLICY),
    qualificationPolicy: structuredClone(DEFAULT_CHAMPION_QUALIFICATION_POLICY),
  };
  validateExperimentConfiguration(configuration);
  validateFitnessPolicy(configuration.fitnessPolicy);
  validateEvolutionPolicy(configuration.evolutionPolicy);
  validateChronologicalSplitPolicy(configuration.splitPolicy);
  validateValidationPolicy(configuration.validationPolicy);
  validateWalkForwardPolicy(configuration.walkForwardPolicy);
  validateMarketRegimeClassifierPolicy(configuration.regimeClassifierPolicy);
  validateRegimeRobustnessPolicy(configuration.regimePolicy);
  return configuration;
};

export class CreateExperimentUseCase {
  public constructor(private readonly experiments: ExperimentRepository) {}

  public execute(input: CreateExperimentInput): Promise<Experiment> {
    const configuration = createConfiguration(input);
    return this.experiments.create(
      createExperiment({
        id: randomUUID(),
        name: input.name.trim(),
        description: input.description?.trim() || null,
        symbol: input.symbol,
        status: "ready",
        configuration,
        createdAt: new Date(input.createdAt),
        updatedAt: new Date(input.createdAt),
        latestRunId: null,
      }),
    );
  }
}

export interface ListExperimentsInput {
  readonly offset: number;
  readonly limit: number;
  readonly status?: ExperimentStatus;
  readonly symbol?: string;
}

export class ListExperimentsUseCase {
  public constructor(private readonly experiments: ExperimentRepository) {}
  public execute(input: ListExperimentsInput): Promise<PageResult<Experiment>> {
    if (
      !Number.isInteger(input.offset) ||
      input.offset < 0 ||
      !Number.isInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 100
    ) {
      throw new Error(
        "Experiment pagination must use offset >= 0 and limit 1..100.",
      );
    }
    return this.experiments.list(input);
  }
}

export interface ExperimentDetail {
  readonly experiment: Experiment;
  readonly latestRun: EvolutionRun | null;
  readonly qualification: PersistedQualificationEvidence | null;
}

export class GetExperimentUseCase {
  public constructor(
    private readonly experiments: ExperimentRepository,
    private readonly runs: ResearchRunRepository,
  ) {}
  public async execute(experimentId: string): Promise<ExperimentDetail> {
    const experiment = await this.experiments.findById(experimentId);
    if (experiment === null)
      throw new ExperimentNotFoundError("Experiment not found.");
    const latestRun =
      experiment.latestRunId === null
        ? null
        : await this.runs.findRunById(experiment.id, experiment.latestRunId);
    const qualification =
      latestRun === null
        ? null
        : await this.runs.findQualificationByRun(latestRun.id);
    return { experiment, latestRun, qualification };
  }
}
