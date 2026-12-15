// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { ExperimentNotFoundError } from "../domain/experiment";
import type {
  EvolutionRun,
  FrontendSafeReasoningEvidence,
  PersistedGeneration,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  StrategyLineageGraph,
} from "../domain/research-run";
import type {
  ExperimentRepository,
  PageRequest,
  PageResult,
  ResearchRunRepository,
} from "./ports/experiment-repositories";

const validatePage = (page: PageRequest): void => {
  if (
    !Number.isInteger(page.offset) ||
    page.offset < 0 ||
    !Number.isInteger(page.limit) ||
    page.limit < 1 ||
    page.limit > 100
  ) {
    throw new Error("Pagination must use offset >= 0 and limit 1..100.");
  }
};

export class GetEvolutionRunUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public async execute(
    experimentId: string,
    runId: string,
  ): Promise<EvolutionRun> {
    const run = await this.runs.findRunById(experimentId, runId);
    if (run === null)
      throw new ExperimentNotFoundError("Evolution run not found.");
    return run;
  }
}

export class ListGenerationsUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public execute(
    runId: string,
    page: PageRequest,
  ): Promise<PageResult<PersistedGeneration>> {
    validatePage(page);
    return this.runs.listGenerations(runId, page);
  }
}

export interface GenerationDetail {
  readonly generation: PersistedGeneration;
  readonly strategies: PageResult<PersistedStrategyInstance>;
}

export class GetGenerationDetailUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public async execute(
    runId: string,
    generationNumber: number,
    page: PageRequest,
  ): Promise<GenerationDetail> {
    validatePage(page);
    const generation = await this.runs.findGeneration(runId, generationNumber);
    if (generation === null)
      throw new ExperimentNotFoundError("Generation not found.");
    return {
      generation,
      strategies: await this.runs.listStrategiesByGeneration(
        generation.id,
        page,
      ),
    };
  }
}

export interface StrategyDetail {
  readonly strategy: PersistedStrategyInstance;
  readonly qualification: PersistedQualificationEvidence | null;
}

export class GetStrategyDetailUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public async execute(strategyId: string): Promise<StrategyDetail> {
    const strategy = await this.runs.findStrategy(strategyId);
    if (strategy === null)
      throw new ExperimentNotFoundError("Strategy instance not found.");
    return {
      strategy,
      qualification: await this.runs.findQualificationByStrategy(strategyId),
    };
  }
}

export class GetStrategyLineageUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public async execute(
    strategyId: string,
    ancestorDepth: number,
    descendantDepth: number,
  ): Promise<StrategyLineageGraph> {
    if (
      ![ancestorDepth, descendantDepth].every(
        (depth) => Number.isInteger(depth) && depth >= 0 && depth <= 5,
      )
    )
      throw new Error("Lineage depth must be between 0 and 5.");
    const strategy = await this.runs.findStrategy(strategyId);
    if (strategy === null)
      throw new ExperimentNotFoundError("Strategy instance not found.");
    return this.runs.getLineageGraph(
      strategyId,
      ancestorDepth,
      descendantDepth,
    );
  }
}

export class GetRunQualificationUseCase {
  public constructor(private readonly runs: ResearchRunRepository) {}
  public async execute(runId: string): Promise<PersistedQualificationEvidence> {
    const evidence = await this.runs.findQualificationByRun(runId);
    if (evidence === null)
      throw new ExperimentNotFoundError("Qualification evidence not found.");
    return evidence;
  }
}

export interface ResearchEvidenceQueryPort {
  getExperiment(experimentId?: string): Promise<FrontendSafeReasoningEvidence>;
  getStrategy(strategyId: string): Promise<FrontendSafeReasoningEvidence>;
  getGeneration(
    runId: string,
    generationNumber: number,
  ): Promise<FrontendSafeReasoningEvidence>;
  getLineage(strategyId: string): Promise<FrontendSafeReasoningEvidence>;
  getValidation(strategyId: string): Promise<FrontendSafeReasoningEvidence>;
  getRegime(strategyId: string): Promise<FrontendSafeReasoningEvidence>;
  compareStrategies(
    strategyIds: readonly string[],
  ): Promise<FrontendSafeReasoningEvidence>;
}

export class QueryResearchEvidenceUseCase implements ResearchEvidenceQueryPort {
  public constructor(
    private readonly experiments: ExperimentRepository,
    private readonly runs: ResearchRunRepository,
  ) {}

  public async getExperiment(
    experimentId?: string,
  ): Promise<FrontendSafeReasoningEvidence> {
    const experiment =
      experimentId === undefined
        ? ((await this.experiments.list({ offset: 0, limit: 1 })).items[0] ??
          null)
        : await this.experiments.findById(experimentId);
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
    const experimentReference = `experiment:${experiment.id}`;
    const runReference = latestRun === null ? null : `run:${latestRun.id}`;
    const qualificationReference =
      qualification === null ? null : `qualification:${qualification.id}`;
    return {
      intent:
        experimentId === undefined
          ? "inspect_current_research"
          : "inspect_experiment",
      conclusion:
        latestRun === null
          ? `Experiment ${experiment.name} is ${experiment.status}; no persisted run is available.`
          : `Experiment ${experiment.name} is ${experiment.status}; its latest run is ${latestRun.status} and qualification is ${qualification?.status ?? "not available"}.`,
      toolsUsed: ["getExperiment"],
      evidenceReferences: [
        experimentReference,
        ...(runReference === null ? [] : [runReference]),
        ...(qualification === null || qualificationReference === null
          ? []
          : [qualificationReference, ...qualification.evidenceReferences]),
      ],
      evidence: [
        {
          kind: "experiment",
          label: "status",
          value: experiment.status,
          sourceReference: experimentReference,
        },
        {
          kind: "experiment",
          label: "symbol",
          value: experiment.symbol,
          sourceReference: experimentReference,
        },
        {
          kind: "experiment",
          label: "configurationVersion",
          value: experiment.configuration.configurationVersion,
          sourceReference: experimentReference,
        },
        ...(latestRun === null || runReference === null
          ? []
          : [
              {
                kind: "generation" as const,
                label: "runStatus",
                value: latestRun.status,
                sourceReference: runReference,
              },
              {
                kind: "generation" as const,
                label: "completedGenerationCount",
                value: latestRun.completedGenerationCount,
                sourceReference: runReference,
              },
              {
                kind: "strategy" as const,
                label: "provisionalChampionStrategyId",
                value: latestRun.provisionalChampionStrategyId,
                sourceReference: runReference,
              },
              {
                kind: "strategy" as const,
                label: "qualifiedChampionStrategyId",
                value: latestRun.qualifiedChampionStrategyId,
                sourceReference: runReference,
              },
            ]),
        ...(qualification === null || qualificationReference === null
          ? []
          : [
              {
                kind: "qualification" as const,
                label: "qualificationStatus",
                value: qualification.status,
                status: qualification.status,
                sourceReference: qualificationReference,
              },
              {
                kind: "qualification" as const,
                label: "disqualificationReasons",
                value:
                  qualification.disqualificationReasons.join(", ") || "none",
                sourceReference: qualificationReference,
              },
            ]),
      ],
    };
  }

  public async getStrategy(
    strategyId: string,
  ): Promise<FrontendSafeReasoningEvidence> {
    const strategy = await this.requireStrategy(strategyId);
    const reference = `strategy:${strategy.id}`;
    return {
      intent: "inspect_strategy",
      conclusion: `${strategy.sourceStrategyReference} has persisted deterministic evaluation and fitness evidence.`,
      toolsUsed: ["getStrategyEvidence", "getFitnessEvidence"],
      evidenceReferences: [
        reference,
        `run:${strategy.runId}`,
        `generation:${strategy.generationNumber}`,
      ],
      evidence: [
        {
          kind: "evaluation",
          label: "totalReturnDecimal",
          value: strategy.evaluation.metrics.totalReturnDecimal,
          sourceReference: reference,
        },
        {
          kind: "evaluation",
          label: "maximumDrawdownDecimal",
          value: strategy.evaluation.metrics.maximumDrawdownDecimal,
          sourceReference: reference,
        },
        {
          kind: "evaluation",
          label: "tradeCount",
          value: strategy.evaluation.metrics.tradeCount,
          sourceReference: reference,
        },
        {
          kind: "evaluation",
          label: "expectancyCurrencyPerTrade",
          value: strategy.evaluation.metrics.expectancyCurrencyPerTrade,
          sourceReference: reference,
        },
        {
          kind: "evaluation",
          label: "profitFactor",
          value: strategy.evaluation.metrics.profitFactor,
          sourceReference: reference,
        },
        {
          kind: "fitness",
          label: "fitness",
          value: strategy.fitness,
          status: strategy.selectionStatus,
          sourceReference: reference,
        },
        {
          kind: "fitness",
          label: "eligible",
          value: strategy.eligible,
          status: strategy.eligibilityReasons.join(",") || "eligible",
          sourceReference: reference,
        },
      ],
    };
  }

  public async getGeneration(
    runId: string,
    generationNumber: number,
  ): Promise<FrontendSafeReasoningEvidence> {
    const generation = await this.runs.findGeneration(runId, generationNumber);
    if (generation === null)
      throw new ExperimentNotFoundError("Generation not found.");
    const reference = `generation:${generation.id}`;
    return {
      intent: "inspect_generation",
      conclusion: `Generation ${generationNumber} persisted ${generation.populationCount} strategies.`,
      toolsUsed: ["getGenerationEvidence"],
      evidenceReferences: [reference, `run:${runId}`],
      evidence: [
        {
          kind: "generation",
          label: "populationCount",
          value: generation.populationCount,
          sourceReference: reference,
        },
        {
          kind: "generation",
          label: "eligibleCount",
          value: generation.eligibleCount,
          sourceReference: reference,
        },
        {
          kind: "generation",
          label: "eliteCount",
          value: generation.eliteCount,
          sourceReference: reference,
        },
        {
          kind: "generation",
          label: "survivorCount",
          value: generation.survivorCount,
          sourceReference: reference,
        },
      ],
    };
  }

  public async getLineage(
    strategyId: string,
  ): Promise<FrontendSafeReasoningEvidence> {
    const graph = await this.runs.getLineageGraph(strategyId, 3, 1);
    if (graph.nodes.length === 0)
      throw new ExperimentNotFoundError("Strategy instance not found.");
    const reference = `strategy:${strategyId}`;
    return {
      intent: "inspect_lineage",
      conclusion: `Persisted lineage contains ${graph.nodes.length} nodes and ${graph.edges.length} edges.`,
      toolsUsed: ["getLineageEvidence"],
      evidenceReferences: [
        reference,
        ...graph.edges.map((edge) => `lineage:${edge.id}`),
      ],
      evidence: [
        {
          kind: "strategy",
          label: "lineageNodeCount",
          value: graph.nodes.length,
          sourceReference: reference,
        },
        {
          kind: "strategy",
          label: "lineageEdgeCount",
          value: graph.edges.length,
          sourceReference: reference,
        },
      ],
    };
  }

  public async getValidation(
    strategyId: string,
  ): Promise<FrontendSafeReasoningEvidence> {
    const qualification = await this.requireQualification(strategyId);
    const reference = `qualification:${qualification.id}`;
    return {
      intent: "inspect_validation",
      conclusion: `Validation status is ${qualification.status}.`,
      toolsUsed: ["getValidationEvidence"],
      evidenceReferences: qualification.evidenceReferences,
      evidence: [
        {
          kind: "validation",
          label: "candidateValidationPassed",
          value: qualification.candidateValidation?.passed ?? null,
          status:
            qualification.candidateValidation === null
              ? "not_available"
              : qualification.candidateValidation.failureReasons.join(",") ||
                "passed",
          sourceReference: reference,
        },
        {
          kind: "validation",
          label: "walkForwardPassed",
          value: qualification.walkForward?.passed ?? null,
          status:
            qualification.walkForward === null
              ? "not_available"
              : qualification.walkForward.failureReasons.join(",") || "passed",
          sourceReference: reference,
        },
        {
          kind: "qualification",
          label: "qualificationStatus",
          value: qualification.status,
          sourceReference: reference,
        },
      ],
    };
  }

  public async getRegime(
    strategyId: string,
  ): Promise<FrontendSafeReasoningEvidence> {
    const qualification = await this.requireQualification(strategyId);
    const reference = `qualification:${qualification.id}`;
    return {
      intent: "inspect_regime_robustness",
      conclusion:
        qualification.regime === null
          ? "No regime evidence is available."
          : `Regime robustness ${qualification.regime.passed ? "passed" : "failed"}.`,
      toolsUsed: ["getRegimeEvidence"],
      evidenceReferences: qualification.evidenceReferences,
      evidence:
        qualification.regime === null
          ? []
          : [
              {
                kind: "regime",
                label: "passed",
                value: qualification.regime.passed,
                status:
                  qualification.regime.failureReasons.join(",") || "passed",
                sourceReference: reference,
              },
              {
                kind: "regime",
                label: "observedRegimes",
                value: qualification.regime.summary.observedRegimes,
                sourceReference: reference,
              },
              {
                kind: "regime",
                label: "sufficientlySampledRegimes",
                value: qualification.regime.summary.sufficientlySampledRegimes,
                sourceReference: reference,
              },
            ],
    };
  }

  public async compareStrategies(
    strategyIds: readonly string[],
  ): Promise<FrontendSafeReasoningEvidence> {
    if (strategyIds.length < 2 || strategyIds.length > 5)
      throw new Error("Compare between 2 and 5 strategies.");
    const strategies = await this.runs.findStrategies(strategyIds);
    if (strategies.length !== new Set(strategyIds).size)
      throw new ExperimentNotFoundError(
        "One or more strategies were not found.",
      );
    return {
      intent: "compare_strategies",
      conclusion:
        "Persisted authoritative evaluation and fitness evidence is available for comparison.",
      toolsUsed: ["compareStrategies"],
      evidenceReferences: strategies.map(
        (strategy) => `strategy:${strategy.id}`,
      ),
      evidence: strategies.flatMap((strategy) => {
        const sourceReference = `strategy:${strategy.id}`;
        return [
          {
            kind: "evaluation" as const,
            label: `${strategy.sourceStrategyReference}.totalReturnDecimal`,
            value: strategy.evaluation.metrics.totalReturnDecimal,
            sourceReference,
          },
          {
            kind: "evaluation" as const,
            label: `${strategy.sourceStrategyReference}.maximumDrawdownDecimal`,
            value: strategy.evaluation.metrics.maximumDrawdownDecimal,
            sourceReference,
          },
          {
            kind: "fitness" as const,
            label: `${strategy.sourceStrategyReference}.fitness`,
            value: strategy.fitness,
            status: strategy.selectionStatus,
            sourceReference,
          },
        ];
      }),
    };
  }

  private async requireStrategy(
    strategyId: string,
  ): Promise<PersistedStrategyInstance> {
    const strategy = await this.runs.findStrategy(strategyId);
    if (strategy === null)
      throw new ExperimentNotFoundError("Strategy instance not found.");
    return strategy;
  }

  private async requireQualification(
    strategyId: string,
  ): Promise<PersistedQualificationEvidence> {
    const qualification =
      await this.runs.findQualificationByStrategy(strategyId);
    if (qualification === null)
      throw new ExperimentNotFoundError("Qualification evidence not found.");
    return qualification;
  }
}
