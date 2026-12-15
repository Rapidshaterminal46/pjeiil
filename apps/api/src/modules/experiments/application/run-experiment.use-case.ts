// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { randomUUID } from "node:crypto";
import type { MarketBar } from "../../strategies/domain/indicators";
import { validateChronologicalBars } from "../../evolution/domain/chronological-split";
import type {
  EvolutionStrategyCandidate,
  GenerationResult,
} from "../../evolution/domain/evolution-run";
import { RunValidatedEvolutionUseCase } from "../../evolution/application/run-validated-evolution.use-case";
import { QualifyResearchChampionUseCase } from "../../evolution/application/qualify-research-champion.use-case";
import {
  ExperimentConflictError,
  ExperimentNotFoundError,
  transitionExperiment,
  type Experiment,
} from "../domain/experiment";
import { calculateDatasetFingerprint } from "../domain/dataset-fingerprint";
import type {
  EvolutionRun,
  PersistedGeneration,
  PersistedLineage,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  ResearchRunPhase,
  StrategyCreationOrigin,
} from "../domain/research-run";
import type {
  ExperimentRepository,
  ResearchRunRepository,
} from "./ports/experiment-repositories";
import type { ResearchMarketDataPort } from "./ports/research-market-data.port";
import {
  canonicalizeResearchBars,
  ResearchDataUnavailableError,
} from "./research-data";

export interface RunExperimentInput {
  readonly experimentId: string;
  readonly bars?: readonly MarketBar[];
  readonly datasetSource?: string;
  readonly timeframe?: string;
  readonly currentTime: Date;
}

export interface RunExperimentResult {
  readonly run: EvolutionRun;
  readonly qualification: PersistedQualificationEvidence | null;
  readonly wasExisting: boolean;
}

interface PreparedRunContext {
  readonly experiment: Experiment;
  readonly bars: readonly MarketBar[];
  readonly datasetSource: string;
  readonly timeframe: string;
  readonly datasetFingerprint: string;
  readonly firstBar: MarketBar;
  readonly lastBar: MarketBar;
}

const createInitialPopulation = (
  experiment: Experiment,
): readonly EvolutionStrategyCandidate[] =>
  experiment.configuration.initialPopulation.map((initial, index) => ({
    strategyId: `G00-S${String(index + 1).padStart(3, "0")}`,
    generationIndex: 0,
    origin: "initial",
    genome: structuredClone(initial.genome),
    genomeFingerprint: initial.genomeFingerprint,
    parentIds: [],
    mutations: [],
  }));

const creationOrigin = (
  strategy: EvolutionStrategyCandidate,
): StrategyCreationOrigin => {
  if (strategy.origin === "initial") return "initial";
  if (strategy.origin === "elite_carryover") return "elite";
  if (strategy.crossover !== undefined && strategy.mutations.length > 0)
    return "crossover_mutation";
  if (strategy.crossover !== undefined) return "crossover";
  return "mutation";
};

const persistGeneration = async (
  repositories: ResearchRunRepository,
  runId: string,
  result: GenerationResult,
  strategyIds: ReadonlyMap<string, string>,
  currentTime: Date,
): Promise<void> => {
  const generationId = randomUUID();
  const bestSourceId = result.bestStrategy?.strategy.strategyId;
  const generation: PersistedGeneration = {
    id: generationId,
    runId,
    generationNumber: result.generationIndex,
    generationSeed: result.seed,
    populationCount: result.populationSize,
    eligibleCount: result.selection.ranked.length,
    survivorCount: result.selection.survivors.length,
    eliteCount: result.selection.elites.length,
    eliminatedCount:
      result.selection.eliminated.length + result.selection.ineligible.length,
    bestStrategyId:
      bestSourceId === undefined
        ? null
        : (strategyIds.get(bestSourceId) ?? null),
    bestFitness: result.bestStrategy?.fitness.fitness ?? null,
    createdAt: new Date(currentTime),
  };
  const strategies: PersistedStrategyInstance[] =
    result.evaluatedStrategies.map(({ strategy, evaluation, fitness }) => ({
      id: strategyIds.get(strategy.strategyId) ?? "",
      sourceStrategyReference: strategy.strategyId,
      runId,
      generationId,
      generationNumber: result.generationIndex,
      genome: structuredClone(strategy.genome),
      genomeFingerprint: strategy.genomeFingerprint,
      origin: creationOrigin(strategy),
      evolutionOrigin: strategy.origin,
      parentIds: strategy.parentIds.map(
        (parentId) => strategyIds.get(parentId) ?? parentId,
      ),
      crossover:
        strategy.crossover === undefined
          ? null
          : structuredClone(strategy.crossover),
      mutations: structuredClone(strategy.mutations),
      selectionStatus: fitness.selectionStatus,
      eligible: fitness.eligible,
      fitness: fitness.fitness,
      rank: fitness.rank,
      rawFitness: fitness.raw === null ? null : { ...fitness.raw },
      normalizedFitness:
        fitness.normalized === null ? null : { ...fitness.normalized },
      eligibilityReasons: [...fitness.eligibilityReasons],
      evaluation,
      createdAt: new Date(currentTime),
    }));
  const lineage: PersistedLineage[] = result.evaluatedStrategies
    .filter(({ strategy }) => strategy.parentIds.length > 0)
    .map(({ strategy }) => {
      const parentA = strategy.parentIds[0];
      const parentB = strategy.parentIds[1];
      return {
        id: randomUUID(),
        runId,
        childStrategyId: strategyIds.get(strategy.strategyId) ?? "",
        parentAId:
          parentA === undefined ? null : (strategyIds.get(parentA) ?? null),
        parentBId:
          parentB === undefined ? null : (strategyIds.get(parentB) ?? null),
        crossover:
          strategy.crossover === undefined
            ? null
            : structuredClone(strategy.crossover),
        mutations: structuredClone(strategy.mutations),
        originGeneration: result.generationIndex - 1,
        targetGeneration: result.generationIndex,
      };
    });
  await repositories.persistGeneration({ generation, strategies, lineage });
};

export class RunExperimentUseCase {
  private readonly validatedEvolution = new RunValidatedEvolutionUseCase();

  private readonly qualification = new QualifyResearchChampionUseCase();

  public constructor(
    private readonly experiments: ExperimentRepository,

    private readonly runs: ResearchRunRepository,

    private readonly researchMarketData?: ResearchMarketDataPort,
  ) {}

  private async prepare(
    input: RunExperimentInput,
  ): Promise<PreparedRunContext> {
    const experiment = await this.experiments.findById(input.experimentId);

    if (experiment === null) {
      throw new ExperimentNotFoundError("Experiment not found.");
    }

    if (
      experiment.status !== "ready" &&
      experiment.status !== "completed" &&
      experiment.status !== "failed"
    ) {
      throw new ExperimentConflictError(
        "Experiment must be ready or terminal before a run starts.",
      );
    }

    let bars = input.bars;
    let datasetSource = input.datasetSource;
    let timeframe = input.timeframe;

    if (bars === undefined) {
      const specification = experiment.configuration.researchData;

      if (
        specification === undefined ||
        this.researchMarketData === undefined
      ) {
        throw new ResearchDataUnavailableError(
          "Historical research data is not configured.",
        );
      }

      try {
        bars = await this.researchMarketData.getHistoricalBars({
          symbol: experiment.symbol,

          timeframe: specification.timeframe,

          start: new Date(specification.start),

          end: new Date(specification.end),

          limit: specification.limit,
        });
      } catch (error: unknown) {
        if (error instanceof ResearchDataUnavailableError) {
          throw error;
        }

        throw new ResearchDataUnavailableError(
          "Historical research data is temporarily unavailable.",
        );
      }

      datasetSource = specification.source;

      timeframe = specification.timeframe;
    }

    const canonicalBars = canonicalizeResearchBars(bars);

    validateChronologicalBars(canonicalBars);

    const firstBar = canonicalBars[0];

    const lastBar = canonicalBars.at(-1);

    if (
      firstBar === undefined ||
      lastBar === undefined ||
      datasetSource === undefined ||
      timeframe === undefined ||
      datasetSource.trim() === "" ||
      timeframe.trim() === ""
    ) {
      throw new ExperimentConflictError("Run dataset metadata is incomplete.");
    }

    const datasetFingerprint = calculateDatasetFingerprint(
      experiment.symbol,
      timeframe,
      canonicalBars,
    );

    return {
      experiment,
      bars: canonicalBars,
      datasetSource,
      timeframe,
      datasetFingerprint,
      firstBar,
      lastBar,
    };
  }

  private async findExistingResult(
    context: PreparedRunContext,
  ): Promise<RunExperimentResult | null> {
    const existing = await this.runs.findRunByIdempotency(
      context.experiment.id,
      context.datasetFingerprint,
    );

    if (existing === null) {
      return null;
    }

    return {
      run: existing,

      qualification: await this.runs.findQualificationByRun(existing.id),

      wasExisting: true,
    };
  }

  private createBaseRun(
    context: PreparedRunContext,
    input: RunExperimentInput,
    status: "queued" | "running",
    phase: ResearchRunPhase,
  ): EvolutionRun {
    const experiment = context.experiment;

    return {
      id: randomUUID(),

      experimentId: experiment.id,

      status,
      phase,

      seed: experiment.configuration.seed,

      requestedGenerationCount: experiment.configuration.generationCount,

      completedGenerationCount: 0,

      populationSize: experiment.configuration.populationSize,

      configurationSnapshot: structuredClone(experiment.configuration),

      dataset: {
        source: context.datasetSource,

        symbol: experiment.symbol,

        timeframe: context.timeframe,

        startTimestamp: new Date(context.firstBar.timestamp),

        endTimestamp: new Date(context.lastBar.timestamp),

        barCount: context.bars.length,

        datasetFingerprint: context.datasetFingerprint,

        ...(experiment.configuration.researchData === undefined
          ? {}
          : {
              requestedStartTimestamp: new Date(
                experiment.configuration.researchData.start,
              ),

              requestedEndTimestamp: new Date(
                experiment.configuration.researchData.end,
              ),
            }),
      },

      startedAt: new Date(input.currentTime),

      completedAt: null,

      provisionalChampionStrategyId: null,

      qualifiedChampionStrategyId: null,

      terminationReason: null,

      failureCategory: null,

      createdAt: new Date(input.currentTime),
    };
  }

  private async initialiseRun(
    context: PreparedRunContext,
    input: RunExperimentInput,
    status: "queued" | "running",
    phase: ResearchRunPhase,
  ): Promise<EvolutionRun> {
    const run = await this.runs.createRun(
      this.createBaseRun(context, input, status, phase),
    );

    await this.experiments.save(
      transitionExperiment(
        context.experiment,
        "running",
        input.currentTime,
        run.id,
      ),
    );

    return run;
  }

  private async runPipeline(
    context: PreparedRunContext,
    initialRun: EvolutionRun,
  ): Promise<RunExperimentResult> {
    let checkpointRun = await this.runs.saveRun({
      ...initialRun,
      status: "running",
      phase: "evolution",
    });

    const strategyIds = new Map<string, string>();

    try {
      const configuration = context.experiment.configuration;

      const validated = await this.validatedEvolution.executeIncremental(
        {
          initialPopulation: createInitialPopulation(context.experiment),

          bars: context.bars,

          generations: configuration.generationCount,

          initialCapital: configuration.initialCapital,

          transactionCostBps: configuration.transactionCostBps,

          slippageBps: configuration.slippageBps,

          splitPolicy: configuration.splitPolicy,

          fitnessPolicy: configuration.fitnessPolicy,

          evolutionPolicy: configuration.evolutionPolicy,

          validationPolicy: configuration.validationPolicy,

          walkForwardPolicy: configuration.walkForwardPolicy,

          regimeClassifierPolicy: configuration.regimeClassifierPolicy,

          regimePolicy: configuration.regimePolicy,

          seed: configuration.seed,
        },

        {
          onPhaseChange: async (phase) => {
            checkpointRun = await this.runs.saveRun({
              ...checkpointRun,
              phase,
            });
          },

          onGenerationComplete: async (generation) => {
            for (const candidate of generation.evaluatedStrategies) {
              const sourceId = candidate.strategy.strategyId;

              if (!strategyIds.has(sourceId)) {
                strategyIds.set(sourceId, randomUUID());
              }
            }

            const checkpointTime = new Date();

            await persistGeneration(
              this.runs,
              checkpointRun.id,
              generation,
              strategyIds,
              checkpointTime,
            );

            checkpointRun = await this.runs.saveRun({
              ...checkpointRun,

              phase: "evolution",

              completedGenerationCount: generation.generationIndex + 1,
            });
          },
        },
      );

      checkpointRun = await this.runs.saveRun({
        ...checkpointRun,
        phase: "qualification",
      });

      /*
       * Saving phase above yields to IO,
       * allowing the frontend to observe
       * the transition before qualification.
       */

      const qualificationResult = this.qualification.execute({
        validatedEvolution: validated,

        bars: context.bars,

        classifierPolicy: configuration.regimeClassifierPolicy,

        regimePolicy: configuration.regimePolicy,

        qualificationPolicy: configuration.qualificationPolicy,
      });

      const provisionalSource =
        validated.evolution.championCandidate?.strategyId;

      const provisionalId =
        provisionalSource === undefined
          ? null
          : (strategyIds.get(provisionalSource) ?? null);

      const qualifiedId =
        qualificationResult.status === "qualified_research_champion"
          ? provisionalId
          : null;

      const evidenceReferences = [
        `experiment:${context.experiment.id}`,
        `run:${checkpointRun.id}`,

        ...(provisionalId === null ? [] : [`strategy:${provisionalId}`]),
      ];

      const qualificationTime = new Date();

      const qualificationEvidence: PersistedQualificationEvidence = {
        id: randomUUID(),

        runId: checkpointRun.id,

        strategyId: provisionalId,

        status: qualificationResult.status,

        candidateValidation: validated.candidateValidation,

        walkForward: validated.walkForward,

        sealedTestEvaluation: validated.sealedTest?.evaluation ?? null,

        regime: qualificationResult.regimeEvidence,

        disqualificationReasons: [
          ...qualificationResult.disqualificationReasons,
        ],

        evidenceReferences,

        createdAt: qualificationTime,
      };

      await this.runs.saveQualification(qualificationEvidence);

      const runStatus =
        validated.evolution.status === "population_extinct"
          ? "extinct"
          : "completed";

      const completedTime = new Date();

      const completedRun = await this.runs.saveRun({
        ...checkpointRun,

        status: runStatus,

        phase: "finished",

        completedGenerationCount: validated.evolution.completedGenerations,

        completedAt: completedTime,

        provisionalChampionStrategyId: provisionalId,

        qualifiedChampionStrategyId: qualifiedId,

        terminationReason:
          runStatus === "extinct"
            ? "population_extinct"
            : "requested_generations_completed",
      });

      const runningExperiment = await this.experiments.findById(
        context.experiment.id,
      );

      if (runningExperiment !== null) {
        await this.experiments.save(
          transitionExperiment(
            runningExperiment,
            "completed",
            completedTime,
            completedRun.id,
          ),
        );
      }

      return {
        run: completedRun,

        qualification: qualificationEvidence,

        wasExisting: false,
      };
    } catch (error: unknown) {
      const failureTime = new Date();

      const failedRun = await this.runs.saveRun({
        ...checkpointRun,

        status: "failed",

        phase: "finished",

        completedAt: failureTime,

        terminationReason: "research_pipeline_failed",

        failureCategory:
          error instanceof Error ? error.name : "unknown_failure",
      });

      const runningExperiment = await this.experiments.findById(
        context.experiment.id,
      );

      if (
        runningExperiment !== null &&
        runningExperiment.status === "running"
      ) {
        await this.experiments.save(
          transitionExperiment(
            runningExperiment,
            "failed",
            failureTime,
            failedRun.id,
          ),
        );
      }

      throw new ExperimentConflictError(
        `Research run failed: ${
          failedRun.failureCategory ?? "unknown_failure"
        }.`,
      );
    }
  }

  /*
   * Existing synchronous API semantics are
   * preserved for tests and internal callers.
   */
  public async execute(
    input: RunExperimentInput,
  ): Promise<RunExperimentResult> {
    const context = await this.prepare(input);

    const existing = await this.findExistingResult(context);

    if (existing !== null) {
      return existing;
    }

    const run = await this.initialiseRun(
      context,
      input,
      "running",
      "evolution",
    );

    return this.runPipeline(context, run);
  }

  /*
   * UI-facing live execution.
   * Returns immediately after the run has
   * been persisted, then continues safely
   * in the same API process.
   */
  public async start(input: RunExperimentInput): Promise<RunExperimentResult> {
    const context = await this.prepare(input);

    const existing = await this.findExistingResult(context);

    if (existing !== null) {
      return existing;
    }

    const queuedRun = await this.initialiseRun(
      context,
      input,
      "queued",
      "preparing",
    );

    setImmediate(() => {
      void this.runPipeline(context, queuedRun).catch(() => {
        /*
         * runPipeline already persists the
         * failed terminal state. Prevent an
         * unhandled rejected background promise.
         */
      });
    });

    return {
      run: queuedRun,
      qualification: null,
      wasExisting: false,
    };
  }
}
