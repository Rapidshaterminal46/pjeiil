// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import {
  CreateExperimentUseCase,
  GetExperimentUseCase,
  ListExperimentsUseCase,
} from "../../src/modules/experiments/application/experiment.use-cases";
import type {
  ExperimentRepository,
  ListExperimentsQuery,
  PageRequest,
  PageResult,
  PersistGenerationCheckpointInput,
  ResearchRunRepository,
} from "../../src/modules/experiments/application/ports/experiment-repositories";
import {
  GetGenerationDetailUseCase,
  GetStrategyDetailUseCase,
  GetStrategyLineageUseCase,
  QueryResearchEvidenceUseCase,
} from "../../src/modules/experiments/application/read-research.use-cases";
import { RunExperimentUseCase } from "../../src/modules/experiments/application/run-experiment.use-case";
import { calculateDatasetFingerprint } from "../../src/modules/experiments/domain/dataset-fingerprint";
import type { Experiment } from "../../src/modules/experiments/domain/experiment";
import type {
  EvolutionRun,
  PersistedGeneration,
  PersistedLineage,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  StrategyLineageGraph,
} from "../../src/modules/experiments/domain/research-run";
import { createResearchEvidenceAgentTools } from "../../src/modules/chat/application/tools/research-evidence-agent.tools";
import {
  CreatePaperDeploymentUseCase,
  CreateQualifiedPaperDeploymentUseCase,
} from "../../src/modules/execution/application/paper-deployment.use-cases";
import type { PaperDeploymentRepository } from "../../src/modules/execution/application/ports/execution-repositories";
import type { PaperDeployment } from "../../src/modules/execution/domain/paper-deployment";

const createGenome = (index = 0): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction: "bullish" },
  regime: { trend: "any", volatility: "any" },
  entry: {
    rsi: { enabled: false, period: 14 + index, min: 30, max: 70 },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 8 + index,
      slowPeriod: 30 + index,
    },
    momentum: { enabled: false, lookback: 5 + index, minimumReturnPct: 1 },
    breakout: { enabled: true, lookback: 2 + index },
    volume: { enabled: false, lookback: 10 + index, minimumMultiplier: 1 },
    volatility: { atrPeriod: 14 + index },
  },
  option: {
    structure: "long_call",
    minDte: 7 + index,
    maxDte: 30 + index,
    targetDelta: 0.45 + index * 0.01,
    maxBidAskSpreadPct: 5 + index,
  },
  risk: {
    maxCapitalPct: 5 + index,
    maxLossPct: 5,
    stopLossPct: 50,
    takeProfitPct: 100,
    maxOpenPositions: 1 + index,
  },
  exit: { maxHoldingDays: 3 + index, exitDte: 1 + index },
});

const createBars = (count = 120): readonly MarketBar[] =>
  Array.from({ length: count }, (_, index) => {
    const open = 100 + index;
    return {
      timestamp: new Date(Date.UTC(2026, 0, index + 1)),
      open,
      high: open + 2,
      low: open - 1,
      close: open + 1,
      volume: 1_000 + index,
    };
  });

class MemoryExperimentRepository implements ExperimentRepository {
  public readonly records = new Map<string, Experiment>();
  public create(experiment: Experiment): Promise<Experiment> {
    this.records.set(experiment.id, structuredClone(experiment));
    return Promise.resolve(structuredClone(experiment));
  }
  public save(experiment: Experiment): Promise<Experiment> {
    return this.create(experiment);
  }
  public findById(experimentId: string): Promise<Experiment | null> {
    const value = this.records.get(experimentId);
    return Promise.resolve(value === undefined ? null : structuredClone(value));
  }
  public list(query: ListExperimentsQuery): Promise<PageResult<Experiment>> {
    const all = [...this.records.values()].filter(
      (item) =>
        (query.status === undefined || item.status === query.status) &&
        (query.symbol === undefined || item.symbol === query.symbol),
    );
    return Promise.resolve({
      items: all
        .slice(query.offset, query.offset + query.limit)
        .map((item) => structuredClone(item)),
      total: all.length,
      offset: query.offset,
      limit: query.limit,
    });
  }
}

class MemoryResearchRunRepository implements ResearchRunRepository {
  public readonly runs = new Map<string, EvolutionRun>();
  public readonly generations = new Map<string, PersistedGeneration>();
  public readonly strategies = new Map<string, PersistedStrategyInstance>();
  public readonly lineage = new Map<string, PersistedLineage>();
  public readonly qualifications = new Map<
    string,
    PersistedQualificationEvidence
  >();

  public createRun(run: EvolutionRun): Promise<EvolutionRun> {
    this.runs.set(run.id, structuredClone(run));
    return Promise.resolve(structuredClone(run));
  }
  public saveRun(run: EvolutionRun): Promise<EvolutionRun> {
    return this.createRun(run);
  }
  public findRunById(
    experimentId: string,
    runId: string,
  ): Promise<EvolutionRun | null> {
    const run = this.runs.get(runId);
    return Promise.resolve(
      run?.experimentId === experimentId ? structuredClone(run) : null,
    );
  }
  public findRunByIdempotency(
    experimentId: string,
    datasetFingerprint: string,
  ): Promise<EvolutionRun | null> {
    const run = [...this.runs.values()].find(
      (item) =>
        item.experimentId === experimentId &&
        item.dataset.datasetFingerprint === datasetFingerprint,
    );
    return Promise.resolve(run === undefined ? null : structuredClone(run));
  }
  public persistGeneration(
    input: PersistGenerationCheckpointInput,
  ): Promise<void> {
    this.generations.set(
      input.generation.id,
      structuredClone(input.generation),
    );
    input.strategies.forEach((item) =>
      this.strategies.set(item.id, structuredClone(item)),
    );
    input.lineage.forEach((item) =>
      this.lineage.set(item.id, structuredClone(item)),
    );
    return Promise.resolve();
  }
  public saveQualification(
    evidence: PersistedQualificationEvidence,
  ): Promise<PersistedQualificationEvidence> {
    this.qualifications.set(evidence.id, structuredClone(evidence));
    return Promise.resolve(structuredClone(evidence));
  }
  public listGenerations(
    runId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedGeneration>> {
    const all = [...this.generations.values()]
      .filter((item) => item.runId === runId)
      .sort((left, right) => left.generationNumber - right.generationNumber);
    return Promise.resolve({
      items: structuredClone(all.slice(page.offset, page.offset + page.limit)),
      total: all.length,
      ...page,
    });
  }
  public findGeneration(
    runId: string,
    generationNumber: number,
  ): Promise<PersistedGeneration | null> {
    const item = [...this.generations.values()].find(
      (value) =>
        value.runId === runId && value.generationNumber === generationNumber,
    );
    return Promise.resolve(item === undefined ? null : structuredClone(item));
  }
  public listStrategiesByGeneration(
    generationId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedStrategyInstance>> {
    const all = [...this.strategies.values()].filter(
      (item) => item.generationId === generationId,
    );
    return Promise.resolve({
      items: structuredClone(all.slice(page.offset, page.offset + page.limit)),
      total: all.length,
      ...page,
    });
  }
  public findStrategy(
    strategyId: string,
  ): Promise<PersistedStrategyInstance | null> {
    const item = this.strategies.get(strategyId);
    return Promise.resolve(item === undefined ? null : structuredClone(item));
  }
  public findStrategies(
    strategyIds: readonly string[],
  ): Promise<readonly PersistedStrategyInstance[]> {
    return Promise.resolve(
      strategyIds.flatMap((id) => {
        const item = this.strategies.get(id);
        return item === undefined ? [] : [structuredClone(item)];
      }),
    );
  }
  public findQualificationByRun(
    runId: string,
  ): Promise<PersistedQualificationEvidence | null> {
    const item = [...this.qualifications.values()].find(
      (value) => value.runId === runId,
    );
    return Promise.resolve(item === undefined ? null : structuredClone(item));
  }
  public findQualificationByStrategy(
    strategyId: string,
  ): Promise<PersistedQualificationEvidence | null> {
    const item = [...this.qualifications.values()].find(
      (value) => value.strategyId === strategyId,
    );
    return Promise.resolve(item === undefined ? null : structuredClone(item));
  }
  public async getLineageGraph(
    strategyId: string,
    ancestorDepth: number,
    descendantDepth: number,
  ): Promise<StrategyLineageGraph> {
    const strategyIds = new Set([strategyId]);
    let frontier = [strategyId];
    const edges: PersistedLineage[] = [];
    for (let depth = 0; depth < ancestorDepth; depth += 1) {
      const found = [...this.lineage.values()].filter((edge) =>
        frontier.includes(edge.childStrategyId),
      );
      edges.push(...found);
      frontier = found.flatMap((edge) =>
        [edge.parentAId, edge.parentBId].filter(
          (id): id is string => id !== null,
        ),
      );
      frontier.forEach((id) => strategyIds.add(id));
    }
    frontier = [strategyId];
    for (let depth = 0; depth < descendantDepth; depth += 1) {
      const found = [...this.lineage.values()].filter(
        (edge) =>
          frontier.includes(edge.parentAId ?? "") ||
          frontier.includes(edge.parentBId ?? ""),
      );
      edges.push(...found);
      frontier = found.map((edge) => edge.childStrategyId);
      frontier.forEach((id) => strategyIds.add(id));
    }
    return {
      nodes: await this.findStrategies([...strategyIds]),
      edges: structuredClone([
        ...new Map(edges.map((edge) => [edge.id, edge])).values(),
      ]),
    };
  }
}

class MemoryDeploymentRepository implements PaperDeploymentRepository {
  public readonly records = new Map<string, PaperDeployment>();
  public create(input: {
    readonly deployment: PaperDeployment;
  }): Promise<PaperDeployment> {
    this.records.set(input.deployment.id, structuredClone(input.deployment));
    return Promise.resolve(structuredClone(input.deployment));
  }
  public findById(deploymentId: string): Promise<PaperDeployment | null> {
    const deployment = this.records.get(deploymentId);
    return Promise.resolve(
      deployment === undefined ? null : structuredClone(deployment),
    );
  }
  public list(): Promise<readonly PaperDeployment[]> {
    return Promise.resolve(structuredClone([...this.records.values()]));
  }
  public save(deployment: PaperDeployment): Promise<PaperDeployment> {
    return this.create({ deployment });
  }
}

const createInput = (populationSize = 1, generationCount = 1) => ({
  name: "Nova research",
  description: "Deterministic persistence test",
  symbol: "SPY",
  populationSize,
  generationCount,
  seed: 42_017,
  initialCapital: 100_000,
  transactionCostBps: 1,
  slippageBps: 1,
  initialPopulation: Array.from({ length: populationSize }, (_, index) =>
    createGenome(index),
  ),
  createdAt: new Date("2026-08-21T10:00:00.000Z"),
});

describe("experiment research persistence", () => {
  it("creates a validated, versioned experiment and rejects mismatched population configuration", async () => {
    const experiments = new MemoryExperimentRepository();
    const useCase = new CreateExperimentUseCase(experiments);
    const experiment = await useCase.execute(createInput());
    expect(experiment.status).toBe("ready");
    expect(experiment.configuration.configurationVersion).toBe(1);
    expect(
      experiment.configuration.initialPopulation[0]?.genomeFingerprint,
    ).toBe(calculateGenomeFingerprint(createGenome()));
    expect(() =>
      useCase.execute({ ...createInput(2), populationSize: 3 }),
    ).toThrow("configuration");
  });

  it("fingerprints identical canonical bars deterministically and detects changes", () => {
    const bars = createBars();
    expect(calculateDatasetFingerprint("SPY", "1Day", bars)).toBe(
      calculateDatasetFingerprint("SPY", "1Day", structuredClone(bars)),
    );
    expect(calculateDatasetFingerprint("SPY", "1Day", bars)).not.toBe(
      calculateDatasetFingerprint("SPY", "1Hour", bars),
    );
  });

  it("runs canonical research, preserves immutable configuration, generations, strategies, and qualification", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(4, 2),
    );
    const originalConfiguration = structuredClone(experiment.configuration);
    const result = await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    expect(result.run.completedGenerationCount).toBeGreaterThan(0);
    expect(runs.generations.size).toBe(result.run.completedGenerationCount);
    expect(runs.strategies.size).toBeGreaterThanOrEqual(4);
    expect(result.qualification).not.toBeNull();
    expect(result.run.configurationSnapshot).toEqual(originalConfiguration);
    const persistedExperiment = await experiments.findById(experiment.id);
    expect(persistedExperiment?.status).toBe("completed");
  });

  it("is idempotent for a retried run and preserves generation evidence", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(),
    );
    const useCase = new RunExperimentUseCase(experiments, runs);
    const input = {
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    };
    const first = await useCase.execute(input);
    const completed = await experiments.findById(experiment.id);
    if (completed === null) throw new Error("Experiment missing.");
    experiments.records.set(experiment.id, {
      ...completed,
      status: "ready",
    });
    const second = await useCase.execute(input);
    expect(second.wasExisting).toBe(true);
    expect(second.run.id).toBe(first.run.id);
    expect(runs.generations.size).toBe(first.run.completedGenerationCount);
  });

  it("reproduces logical generations, fingerprints, fitness, and qualification for the same seed and bars", async () => {
    const execute = async () => {
      const experiments = new MemoryExperimentRepository();
      const runs = new MemoryResearchRunRepository();
      const experiment = await new CreateExperimentUseCase(experiments).execute(
        createInput(4, 2),
      );
      const result = await new RunExperimentUseCase(experiments, runs).execute({
        experimentId: experiment.id,
        bars: createBars(),
        datasetSource: "fixture",
        timeframe: "1Day",
        currentTime: new Date("2026-08-21T10:01:00.000Z"),
      });
      return {
        generations: [...runs.generations.values()]
          .sort((left, right) => left.generationNumber - right.generationNumber)
          .map((generation) => ({
            number: generation.generationNumber,
            seed: generation.generationSeed,
            population: generation.populationCount,
            bestFitness: generation.bestFitness,
          })),
        strategies: [...runs.strategies.values()]
          .sort((left, right) =>
            left.sourceStrategyReference.localeCompare(
              right.sourceStrategyReference,
            ),
          )
          .map((strategy) => ({
            source: strategy.sourceStrategyReference,
            fingerprint: strategy.genomeFingerprint,
            fitness: strategy.fitness,
            status: strategy.selectionStatus,
          })),
        qualification: result.qualification?.status ?? null,
      };
    };
    expect(await execute()).toEqual(await execute());
  });

  it("bounds generation population pagination", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(4),
    );
    const result = await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    const detail = await new GetGenerationDetailUseCase(runs).execute(
      result.run.id,
      0,
      { offset: 0, limit: 2 },
    );
    expect(detail.strategies.items).toHaveLength(2);
    expect(detail.strategies.total).toBe(4);
    expect(() =>
      new ListExperimentsUseCase(experiments).execute({
        offset: 0,
        limit: 101,
      }),
    ).toThrow("1..100");
  });

  it("persists child-parent lineage for a multi-generation run", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(4, 2),
    );
    await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    const child = [...runs.strategies.values()].find(
      (strategy) =>
        strategy.generationNumber === 1 && strategy.parentIds.length > 0,
    );
    expect(child).toBeDefined();
    if (child === undefined) throw new Error("Lineage child missing.");
    const graph = await new GetStrategyLineageUseCase(runs).execute(
      child.id,
      2,
      0,
    );
    expect(graph.edges.length).toBeGreaterThan(0);
    expect(graph.nodes.some((node) => child.parentIds.includes(node.id))).toBe(
      true,
    );
  });

  it("exposes DB-backed domain truth and a frontend-safe reasoning contract", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(),
    );
    const result = await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    const strategyId =
      result.run.provisionalChampionStrategyId ??
      [...runs.strategies.keys()][0];
    if (strategyId === undefined) throw new Error("Strategy missing.");
    const queries = new QueryResearchEvidenceUseCase(experiments, runs);
    const currentEvidence = await queries.getExperiment();
    expect(currentEvidence.intent).toBe("inspect_current_research");
    expect(currentEvidence.evidenceReferences).toContain(
      `run:${result.run.id}`,
    );
    expect(currentEvidence.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: "qualificationStatus",
          value: result.qualification?.status,
        }),
      ]),
    );
    const evidence = await queries.getStrategy(strategyId);
    expect(
      evidence.evidence.some((item) => item.label === "maximumDrawdownDecimal"),
    ).toBe(true);
    expect(JSON.stringify(evidence)).not.toMatch(
      /chainOfThought|hiddenReasoning|internalThoughts|rawReasoning/,
    );
    const validationEvidence = await queries.getValidation(strategyId);
    const walkForwardEvidence = validationEvidence.evidence.find(
      (item) => item.label === "walkForwardPassed",
    );
    if (result.qualification?.walkForward === null) {
      expect(walkForwardEvidence).toMatchObject({
        value: null,
        status: "not_available",
      });
    }
    const tool = createResearchEvidenceAgentTools(queries).find(
      (candidate) => candidate.definition.name === "getStrategyEvidence",
    );
    expect(
      await tool?.execute(
        { conversationId: "conversation", sourceMessageId: "message" },
        { strategyId },
      ),
    ).toMatchObject({
      status: "completed",
      resultReference: `strategy:${strategyId}`,
    });
    const currentExperimentTool = createResearchEvidenceAgentTools(
      queries,
    ).find((candidate) => candidate.definition.name === "getExperiment");
    const currentToolResult = await currentExperimentTool?.execute(
      { conversationId: "conversation", sourceMessageId: "message" },
      { experimentId: null },
    );
    expect(currentToolResult).toMatchObject({
      status: "completed",
      resultReference: `experiment:${experiment.id}`,
    });
    expect(JSON.stringify(currentToolResult).length).toBeLessThan(4_000);
    const missingExperimentTool = createResearchEvidenceAgentTools(
      new QueryResearchEvidenceUseCase(
        new MemoryExperimentRepository(),
        new MemoryResearchRunRepository(),
      ),
    ).find((candidate) => candidate.definition.name === "getExperiment");
    await expect(
      missingExperimentTool?.execute(
        { conversationId: "conversation", sourceMessageId: "message" },
        { experimentId: null },
      ),
    ).resolves.toMatchObject({
      status: "failed",
      errorCode: "tool_execution_failed",
    });
    expect(
      (await new GetStrategyDetailUseCase(runs).execute(strategyId)).strategy
        .id,
    ).toBe(strategyId);
  });

  it("reports extinction without inventing a champion", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(1, 2),
    );
    const flatBars = createBars().map((bar) => ({
      ...bar,
      open: 100,
      high: 100,
      low: 100,
      close: 100,
    }));
    const result = await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: flatBars,
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    expect(result.run.status).toBe("extinct");
    expect(result.run.provisionalChampionStrategyId).toBeNull();
    expect(result.run.qualifiedChampionStrategyId).toBeNull();
  });

  it("returns latest run and qualification in experiment detail", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(),
    );
    await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    const detail = await new GetExperimentUseCase(experiments, runs).execute(
      experiment.id,
    );
    expect(detail.latestRun).not.toBeNull();
    expect(detail.qualification).not.toBeNull();
  });

  it("creates a paper deployment from persisted qualification rather than client claims", async () => {
    const experiments = new MemoryExperimentRepository();
    const runs = new MemoryResearchRunRepository();
    const experiment = await new CreateExperimentUseCase(experiments).execute(
      createInput(),
    );
    experiments.records.set(experiment.id, {
      ...experiment,
      configuration: {
        ...experiment.configuration,
        validationPolicy: {
          ...experiment.configuration.validationPolicy,
          minimumValidationTrades: 0,
          requirePositiveReturn: false,
          requirePositiveExpectancy: false,
          minimumProfitFactor: 0,
          maximumPerformanceDegradation: 100,
        },
        walkForwardPolicy: {
          ...experiment.configuration.walkForwardPolicy,
          numberOfFolds: 2,
          minimumFolds: 2,
          minimumPositiveReturnFraction: 0,
          minimumPositiveExpectancyFraction: 0,
          maximumFoldDrawdownDecimal: 1,
        },
        regimePolicy: {
          ...experiment.configuration.regimePolicy,
          minimumTradesPerObservedRegime: 1,
          minimumObservedRegimes: 1,
          maximumLosingRegimeFraction: 1,
          maximumSingleRegimeDependencyFraction: 1,
          maximumRegimeDrawdownDecimal: 1,
        },
      },
    });
    const result = await new RunExperimentUseCase(experiments, runs).execute({
      experimentId: experiment.id,
      bars: createBars(),
      datasetSource: "fixture",
      timeframe: "1Day",
      currentTime: new Date("2026-08-21T10:01:00.000Z"),
    });
    expect(result.qualification?.status).toBe("qualified_research_champion");
    const qualification = result.qualification;
    if (qualification === null) throw new Error("Qualification missing.");
    const strategyId = result.run.qualifiedChampionStrategyId;
    if (strategyId === null) throw new Error("Qualified champion missing.");
    const deployments = new MemoryDeploymentRepository();
    const useCase = new CreateQualifiedPaperDeploymentUseCase(
      new GetStrategyDetailUseCase(runs),
      new CreatePaperDeploymentUseCase(deployments),
    );
    const deployment = await useCase.execute(
      strategyId,
      new Date("2026-08-21T10:02:00.000Z"),
    );
    expect(deployment.qualificationReference).toBe(
      `qualification:${qualification.id}`,
    );
    expect(deployment.qualificationStatus).toBe("qualified_research_champion");
  });
});
