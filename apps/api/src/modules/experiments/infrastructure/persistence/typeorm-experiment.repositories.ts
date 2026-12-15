// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import type {
  Experiment,
  ExperimentConfiguration,
} from "../../domain/experiment";
import { validateExperimentConfiguration } from "../../domain/experiment";
import type {
  EvolutionRun,
  PersistedGeneration,
  PersistedLineage,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  StrategyLineageGraph,
} from "../../domain/research-run";
import type {
  ExperimentRepository,
  ListExperimentsQuery,
  PageRequest,
  PageResult,
  PersistGenerationCheckpointInput,
  ResearchRunRepository,
} from "../../application/ports/experiment-repositories";
import { ExperimentEntity } from "./experiment.entity";
import { EvolutionRunEntity } from "./evolution-run.entity";
import { GenerationEntity } from "./generation.entity";
import { LineageEntity } from "./lineage.entity";
import { QualificationEvidenceEntity } from "./qualification-evidence.entity";
import { StrategyInstanceEntity } from "./strategy-instance.entity";
import {
  copyCandidateValidation,
  copyHistoricalEvaluation,
  copyWalkForward,
} from "./research-value-mapper";

const cloneConfiguration = (
  configuration: ExperimentConfiguration,
): ExperimentConfiguration => structuredClone(configuration);

const toExperiment = (entity: ExperimentEntity): Experiment => {
  validateExperimentConfiguration(entity.configuration);
  return {
    id: entity.id,
    name: entity.name,
    description: entity.description,
    symbol: entity.symbol,
    status: entity.status,
    configuration: cloneConfiguration(entity.configuration),
    createdAt: new Date(entity.createdAt),
    updatedAt: new Date(entity.updatedAt),
    latestRunId: entity.latestRunId,
  };
};

const toRun = (entity: EvolutionRunEntity): EvolutionRun => ({
  ...entity,
  configurationSnapshot: cloneConfiguration(entity.configurationSnapshot),
  dataset: {
    ...entity.dataset,
    startTimestamp: new Date(entity.dataset.startTimestamp),
    endTimestamp: new Date(entity.dataset.endTimestamp),
  },
  startedAt: new Date(entity.startedAt),
  completedAt:
    entity.completedAt === null ? null : new Date(entity.completedAt),
  createdAt: new Date(entity.createdAt),
});

const toGeneration = (entity: GenerationEntity): PersistedGeneration => ({
  ...entity,
  generationSeed: Number(entity.generationSeed),
  createdAt: new Date(entity.createdAt),
});

const toStrategy = (
  entity: StrategyInstanceEntity,
): PersistedStrategyInstance => ({
  ...entity,
  genome: structuredClone(entity.genome),
  parentIds: [...entity.parentIds],
  crossover:
    entity.crossover === null ? null : structuredClone(entity.crossover),
  mutations: structuredClone(entity.mutations),
  rawFitness: entity.rawFitness === null ? null : { ...entity.rawFitness },
  normalizedFitness:
    entity.normalizedFitness === null ? null : { ...entity.normalizedFitness },
  eligibilityReasons: [...entity.eligibilityReasons],
  evaluation: copyHistoricalEvaluation(entity.evaluation),
  createdAt: new Date(entity.createdAt),
});

const toLineage = (entity: LineageEntity): PersistedLineage => ({
  ...entity,
  crossover:
    entity.crossover === null ? null : structuredClone(entity.crossover),
  mutations: structuredClone(entity.mutations),
});

const toQualification = (
  entity: QualificationEvidenceEntity,
): PersistedQualificationEvidence => ({
  ...entity,
  candidateValidation:
    entity.candidateValidation === null
      ? null
      : copyCandidateValidation(entity.candidateValidation),
  walkForward:
    entity.walkForward === null ? null : copyWalkForward(entity.walkForward),
  sealedTestEvaluation:
    entity.sealedTestEvaluation === null
      ? null
      : copyHistoricalEvaluation(entity.sealedTestEvaluation),
  regime: entity.regime === null ? null : structuredClone(entity.regime),
  disqualificationReasons: [...entity.disqualificationReasons],
  evidenceReferences: [...entity.evidenceReferences],
  createdAt: new Date(entity.createdAt),
});

@Injectable()
export class TypeOrmExperimentRepository implements ExperimentRepository {
  public constructor(
    @InjectRepository(ExperimentEntity)
    private readonly repository: Repository<ExperimentEntity>,
  ) {}

  public async create(experiment: Experiment): Promise<Experiment> {
    return toExperiment(
      await this.repository.save(
        this.repository.create({
          ...experiment,
          configuration: cloneConfiguration(experiment.configuration),
          configurationVersion: experiment.configuration.configurationVersion,
        }),
      ),
    );
  }

  public async save(experiment: Experiment): Promise<Experiment> {
    return this.create(experiment);
  }

  public async findById(experimentId: string): Promise<Experiment | null> {
    const entity = await this.repository.findOneBy({ id: experimentId });
    return entity === null ? null : toExperiment(entity);
  }

  public async list(
    query: ListExperimentsQuery,
  ): Promise<PageResult<Experiment>> {
    const where = {
      ...(query.status === undefined ? {} : { status: query.status }),
      ...(query.symbol === undefined ? {} : { symbol: query.symbol }),
    };
    const [entities, total] = await this.repository.findAndCount({
      where,
      order: { createdAt: "DESC", id: "ASC" },
      skip: query.offset,
      take: query.limit,
    });
    return {
      items: entities.map(toExperiment),
      total,
      offset: query.offset,
      limit: query.limit,
    };
  }
}

@Injectable()
export class TypeOrmResearchRunRepository implements ResearchRunRepository {
  public constructor(
    @InjectRepository(EvolutionRunEntity)
    private readonly runs: Repository<EvolutionRunEntity>,
    @InjectRepository(GenerationEntity)
    private readonly generations: Repository<GenerationEntity>,
    @InjectRepository(StrategyInstanceEntity)
    private readonly strategies: Repository<StrategyInstanceEntity>,
    @InjectRepository(LineageEntity)
    private readonly lineage: Repository<LineageEntity>,
    @InjectRepository(QualificationEvidenceEntity)
    private readonly qualifications: Repository<QualificationEvidenceEntity>,
  ) {}

  public async createRun(run: EvolutionRun): Promise<EvolutionRun> {
    return toRun(
      await this.runs.save(
        this.runs.create({
          ...run,
          configurationSnapshot: cloneConfiguration(run.configurationSnapshot),
          dataset: { ...run.dataset },
        }),
      ),
    );
  }

  public saveRun(run: EvolutionRun): Promise<EvolutionRun> {
    return this.createRun(run);
  }

  public async findRunById(
    experimentId: string,
    runId: string,
  ): Promise<EvolutionRun | null> {
    const entity = await this.runs.findOneBy({ id: runId, experimentId });
    return entity === null ? null : toRun(entity);
  }

  public async findRunByIdempotency(
    experimentId: string,
    datasetFingerprint: string,
  ): Promise<EvolutionRun | null> {
    const entities = await this.runs.find({
      where: { experimentId },
      order: { createdAt: "DESC" },
    });
    const entity = entities.find(
      (candidate) =>
        candidate.dataset.datasetFingerprint === datasetFingerprint,
    );
    return entity === undefined ? null : toRun(entity);
  }

  public async persistGeneration(
    input: PersistGenerationCheckpointInput,
  ): Promise<void> {
    await this.generations.manager.transaction(async (manager) => {
      await manager.getRepository(GenerationEntity).save(
        manager.getRepository(GenerationEntity).create({
          ...input.generation,
          generationSeed: String(input.generation.generationSeed),
        }),
      );
      await manager
        .getRepository(StrategyInstanceEntity)
        .save(
          input.strategies.map((strategy) =>
            manager
              .getRepository(StrategyInstanceEntity)
              .create({ ...strategy }),
          ),
        );
      if (input.lineage.length > 0)
        await manager
          .getRepository(LineageEntity)
          .save(
            input.lineage.map((item) =>
              manager.getRepository(LineageEntity).create({ ...item }),
            ),
          );
    });
  }

  public async saveQualification(
    evidence: PersistedQualificationEvidence,
  ): Promise<PersistedQualificationEvidence> {
    return toQualification(
      await this.qualifications.save(
        this.qualifications.create({ ...evidence }),
      ),
    );
  }

  public async listGenerations(
    runId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedGeneration>> {
    const [entities, total] = await this.generations.findAndCount({
      where: { runId },
      order: { generationNumber: "ASC" },
      skip: page.offset,
      take: page.limit,
    });
    return { items: entities.map(toGeneration), total, ...page };
  }

  public async findGeneration(
    runId: string,
    generationNumber: number,
  ): Promise<PersistedGeneration | null> {
    const entity = await this.generations.findOneBy({
      runId,
      generationNumber,
    });
    return entity === null ? null : toGeneration(entity);
  }

  public async listStrategiesByGeneration(
    generationId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedStrategyInstance>> {
    const [entities, total] = await this.strategies.findAndCount({
      where: { generationId },
      order: { rank: "ASC", id: "ASC" },
      skip: page.offset,
      take: page.limit,
    });
    return { items: entities.map(toStrategy), total, ...page };
  }

  public async findStrategy(
    strategyId: string,
  ): Promise<PersistedStrategyInstance | null> {
    const entity = await this.strategies.findOneBy({ id: strategyId });
    return entity === null ? null : toStrategy(entity);
  }

  public async findStrategies(
    strategyIds: readonly string[],
  ): Promise<readonly PersistedStrategyInstance[]> {
    if (strategyIds.length === 0) return [];
    return (await this.strategies.findBy({ id: In([...strategyIds]) })).map(
      toStrategy,
    );
  }

  public async findQualificationByRun(
    runId: string,
  ): Promise<PersistedQualificationEvidence | null> {
    const entity = await this.qualifications.findOneBy({ runId });
    return entity === null ? null : toQualification(entity);
  }

  public async findQualificationByStrategy(
    strategyId: string,
  ): Promise<PersistedQualificationEvidence | null> {
    const entity = await this.qualifications.findOneBy({ strategyId });
    return entity === null ? null : toQualification(entity);
  }

  public async getLineageGraph(
    strategyId: string,
    ancestorDepth: number,
    descendantDepth: number,
  ): Promise<StrategyLineageGraph> {
    const strategyIds = new Set<string>([strategyId]);
    const edges = new Map<string, PersistedLineage>();
    let frontier = [strategyId];
    for (
      let depth = 0;
      depth < ancestorDepth && frontier.length > 0;
      depth += 1
    ) {
      const found = await this.lineage.findBy({
        childStrategyId: In(frontier),
      });
      frontier = found.flatMap((item) =>
        [item.parentAId, item.parentBId].filter(
          (id): id is string => id !== null && !strategyIds.has(id),
        ),
      );
      found.forEach((item) => {
        edges.set(item.id, toLineage(item));
        if (item.parentAId !== null) strategyIds.add(item.parentAId);
        if (item.parentBId !== null) strategyIds.add(item.parentBId);
      });
    }
    frontier = [strategyId];
    for (
      let depth = 0;
      depth < descendantDepth && frontier.length > 0;
      depth += 1
    ) {
      const found = await this.lineage
        .createQueryBuilder("lineage")
        .where(
          "lineage.parent_a_id IN (:...ids) OR lineage.parent_b_id IN (:...ids)",
          { ids: frontier },
        )
        .getMany();
      frontier = found
        .map((item) => item.childStrategyId)
        .filter((id) => !strategyIds.has(id));
      found.forEach((item) => {
        edges.set(item.id, toLineage(item));
        strategyIds.add(item.childStrategyId);
      });
    }
    return {
      nodes: await this.findStrategies([...strategyIds]),
      edges: [...edges.values()],
    };
  }
}
