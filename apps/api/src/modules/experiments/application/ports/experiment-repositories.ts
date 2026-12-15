import type { Experiment, ExperimentStatus } from "../../domain/experiment";
import type {
  EvolutionRun,
  PersistedGeneration,
  PersistedLineage,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  StrategyLineageGraph,
} from "../../domain/research-run";

export interface PageRequest {
  readonly offset: number;
  readonly limit: number;
}

export interface PageResult<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export interface ListExperimentsQuery extends PageRequest {
  readonly status?: ExperimentStatus;
  readonly symbol?: string;
}

export interface ExperimentRepository {
  create(experiment: Experiment): Promise<Experiment>;
  save(experiment: Experiment): Promise<Experiment>;
  findById(experimentId: string): Promise<Experiment | null>;
  list(query: ListExperimentsQuery): Promise<PageResult<Experiment>>;
}

export interface PersistGenerationCheckpointInput {
  readonly generation: PersistedGeneration;
  readonly strategies: readonly PersistedStrategyInstance[];
  readonly lineage: readonly PersistedLineage[];
}

export interface ResearchRunRepository {
  createRun(run: EvolutionRun): Promise<EvolutionRun>;
  saveRun(run: EvolutionRun): Promise<EvolutionRun>;
  findRunById(
    experimentId: string,
    runId: string,
  ): Promise<EvolutionRun | null>;
  findRunByIdempotency(
    experimentId: string,
    datasetFingerprint: string,
  ): Promise<EvolutionRun | null>;
  persistGeneration(input: PersistGenerationCheckpointInput): Promise<void>;
  saveQualification(
    evidence: PersistedQualificationEvidence,
  ): Promise<PersistedQualificationEvidence>;
  listGenerations(
    runId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedGeneration>>;
  findGeneration(
    runId: string,
    generationNumber: number,
  ): Promise<PersistedGeneration | null>;
  listStrategiesByGeneration(
    generationId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedStrategyInstance>>;
  findStrategy(strategyId: string): Promise<PersistedStrategyInstance | null>;
  findStrategies(
    strategyIds: readonly string[],
  ): Promise<readonly PersistedStrategyInstance[]>;
  findQualificationByRun(
    runId: string,
  ): Promise<PersistedQualificationEvidence | null>;
  findQualificationByStrategy(
    strategyId: string,
  ): Promise<PersistedQualificationEvidence | null>;
  getLineageGraph(
    strategyId: string,
    ancestorDepth: number,
    descendantDepth: number,
  ): Promise<StrategyLineageGraph>;
}
