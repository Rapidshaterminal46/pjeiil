import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { ExperimentDetail } from "../../application/experiment.use-cases";
import type {
  GenerationDetail,
  StrategyDetail,
} from "../../application/read-research.use-cases";
import type { RunExperimentResult } from "../../application/run-experiment.use-case";
import type { Experiment, ExperimentStatus } from "../../domain/experiment";
import type {
  EvolutionRun,
  PersistedGeneration,
  PersistedQualificationEvidence,
  PersistedStrategyInstance,
  StrategyLineageGraph,
} from "../../domain/research-run";
import type { PageResult } from "../../application/ports/experiment-repositories";

export class PageMetadataResponseDto {
  @ApiProperty() public total!: number;
  @ApiProperty() public offset!: number;
  @ApiProperty() public limit!: number;
}

export class ExperimentSummaryResponseDto {
  @ApiProperty() public id!: string;
  @ApiProperty() public name!: string;
  @ApiPropertyOptional() public description!: string | null;
  @ApiProperty() public symbol!: string;
  @ApiProperty() public status!: ExperimentStatus;
  @ApiProperty() public configurationVersion!: number;
  @ApiProperty() public populationSize!: number;
  @ApiProperty() public generationCount!: number;
  @ApiProperty() public seed!: number;
  @ApiPropertyOptional() public latestRunId!: string | null;
  @ApiProperty() public createdAt!: string;
  @ApiProperty() public updatedAt!: string;
  @ApiPropertyOptional() public researchData!: {
    source: string;
    timeframe: string;
    start: string;
    end: string;
    limit: number;
  } | null;
}

export class ExperimentListResponseDto extends PageMetadataResponseDto {
  @ApiProperty({ type: ExperimentSummaryResponseDto, isArray: true })
  public items!: ExperimentSummaryResponseDto[];
}

export class ResearchRunResponseDto {
  @ApiProperty() public id!: string;
  @ApiProperty() public experimentId!: string;
  @ApiProperty() public status!: string;
  @ApiProperty() public phase!: string;
  @ApiProperty() public requestedGenerationCount!: number;
  @ApiProperty() public completedGenerationCount!: number;
  @ApiProperty() public populationSize!: number;
  @ApiPropertyOptional() public provisionalChampionStrategyId!: string | null;
  @ApiPropertyOptional() public qualifiedChampionStrategyId!: string | null;
  @ApiPropertyOptional() public qualificationStatus!: string | null;
  @ApiProperty() public datasetFingerprint!: string;
  @ApiPropertyOptional() public datasetSource?: string;
  @ApiPropertyOptional() public timeframe?: string;
  @ApiPropertyOptional() public barCount?: number;
  @ApiPropertyOptional() public requestedStartTimestamp?: string;
  @ApiPropertyOptional() public requestedEndTimestamp?: string;
  @ApiPropertyOptional() public actualStartTimestamp?: string;
  @ApiPropertyOptional() public actualEndTimestamp?: string;
  @ApiProperty() public startedAt!: string;
  @ApiPropertyOptional() public completedAt!: string | null;
}

export class ExperimentDetailResponseDto {
  @ApiProperty({ type: ExperimentSummaryResponseDto })
  public experiment!: ExperimentSummaryResponseDto;
  @ApiPropertyOptional({ type: ResearchRunResponseDto })
  public latestRun!: ResearchRunResponseDto | null;
}

const toIsoTimestamp = (
  value: Date | string | undefined,
): string | undefined => {
  if (value === undefined) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
};

export class GenerationSummaryResponseDto {
  @ApiProperty() public id!: string;
  @ApiProperty() public runId!: string;
  @ApiProperty() public generationNumber!: number;
  @ApiProperty() public populationCount!: number;
  @ApiProperty() public eligibleCount!: number;
  @ApiProperty() public survivorCount!: number;
  @ApiProperty() public eliteCount!: number;
  @ApiProperty() public eliminatedCount!: number;
  @ApiPropertyOptional() public bestStrategyId!: string | null;
  @ApiPropertyOptional() public bestFitness!: number | null;
}

export class GenerationListResponseDto extends PageMetadataResponseDto {
  @ApiProperty({ type: GenerationSummaryResponseDto, isArray: true })
  public items!: GenerationSummaryResponseDto[];
}

export class StrategySummaryResponseDto {
  @ApiProperty() public id!: string;
  @ApiProperty() public sourceStrategyReference!: string;
  @ApiProperty() public genomeFingerprint!: string;
  @ApiProperty() public generationNumber!: number;
  @ApiProperty() public origin!: string;
  @ApiProperty() public selectionStatus!: string;
  @ApiProperty() public eligible!: boolean;
  @ApiPropertyOptional() public fitness!: number | null;
  @ApiPropertyOptional() public rank!: number | null;
  @ApiProperty() public totalReturnDecimal!: number;
  @ApiProperty() public maximumDrawdownDecimal!: number;
  @ApiProperty() public tradeCount!: number;
}

export class GenerationDetailResponseDto {
  @ApiProperty({ type: GenerationSummaryResponseDto })
  public generation!: GenerationSummaryResponseDto;
  @ApiProperty({ type: StrategySummaryResponseDto, isArray: true })
  public strategies!: StrategySummaryResponseDto[];
  @ApiProperty() public total!: number;
  @ApiProperty() public offset!: number;
  @ApiProperty() public limit!: number;
}

const toExperimentSummary = (
  experiment: Experiment,
): ExperimentSummaryResponseDto => ({
  id: experiment.id,
  name: experiment.name,
  description: experiment.description,
  symbol: experiment.symbol,
  status: experiment.status,
  configurationVersion: experiment.configuration.configurationVersion,
  populationSize: experiment.configuration.populationSize,
  generationCount: experiment.configuration.generationCount,
  seed: experiment.configuration.seed,
  latestRunId: experiment.latestRunId,
  createdAt: experiment.createdAt.toISOString(),
  updatedAt: experiment.updatedAt.toISOString(),
  researchData:
    experiment.configuration.researchData === undefined
      ? null
      : { ...experiment.configuration.researchData },
});

export const toRunResponse = (
  run: EvolutionRun,
  qualification: PersistedQualificationEvidence | null,
): ResearchRunResponseDto => ({
  id: run.id,
  experimentId: run.experimentId,
  status: run.status,
  phase: run.phase,
  requestedGenerationCount: run.requestedGenerationCount,
  completedGenerationCount: run.completedGenerationCount,
  populationSize: run.populationSize,
  provisionalChampionStrategyId: run.provisionalChampionStrategyId,
  qualifiedChampionStrategyId: run.qualifiedChampionStrategyId,
  qualificationStatus: qualification?.status ?? null,
  datasetFingerprint: run.dataset.datasetFingerprint,
  datasetSource: run.dataset.source,
  timeframe: run.dataset.timeframe,
  barCount: run.dataset.barCount,
  requestedStartTimestamp: toIsoTimestamp(run.dataset.requestedStartTimestamp),
  requestedEndTimestamp: toIsoTimestamp(run.dataset.requestedEndTimestamp),
  actualStartTimestamp: toIsoTimestamp(run.dataset.startTimestamp),
  actualEndTimestamp: toIsoTimestamp(run.dataset.endTimestamp),
  startedAt: run.startedAt.toISOString(),
  completedAt: run.completedAt?.toISOString() ?? null,
});

export const toExperimentListResponse = (
  page: PageResult<Experiment>,
): ExperimentListResponseDto => ({
  ...page,
  items: page.items.map(toExperimentSummary),
});

export const toExperimentDetailResponse = (
  detail: ExperimentDetail,
): ExperimentDetailResponseDto => ({
  experiment: toExperimentSummary(detail.experiment),
  latestRun:
    detail.latestRun === null
      ? null
      : toRunResponse(detail.latestRun, detail.qualification),
});

export const toRunExperimentResponse = (
  result: RunExperimentResult,
): ResearchRunResponseDto => toRunResponse(result.run, result.qualification);

const toGenerationSummary = (
  generation: PersistedGeneration,
): GenerationSummaryResponseDto => ({
  id: generation.id,
  runId: generation.runId,
  generationNumber: generation.generationNumber,
  populationCount: generation.populationCount,
  eligibleCount: generation.eligibleCount,
  survivorCount: generation.survivorCount,
  eliteCount: generation.eliteCount,
  eliminatedCount: generation.eliminatedCount,
  bestStrategyId: generation.bestStrategyId,
  bestFitness: generation.bestFitness,
});

const toStrategySummary = (
  strategy: PersistedStrategyInstance,
): StrategySummaryResponseDto => ({
  id: strategy.id,
  sourceStrategyReference: strategy.sourceStrategyReference,
  genomeFingerprint: strategy.genomeFingerprint,
  generationNumber: strategy.generationNumber,
  origin: strategy.origin,
  selectionStatus: strategy.selectionStatus,
  eligible: strategy.eligible,
  fitness: strategy.fitness,
  rank: strategy.rank,
  totalReturnDecimal: strategy.evaluation.metrics.totalReturnDecimal,
  maximumDrawdownDecimal: strategy.evaluation.metrics.maximumDrawdownDecimal,
  tradeCount: strategy.evaluation.metrics.tradeCount,
});

export const toGenerationListResponse = (
  page: PageResult<PersistedGeneration>,
): GenerationListResponseDto => ({
  ...page,
  items: page.items.map(toGenerationSummary),
});

export const toGenerationDetailResponse = (
  detail: GenerationDetail,
): GenerationDetailResponseDto => ({
  generation: toGenerationSummary(detail.generation),
  strategies: detail.strategies.items.map(toStrategySummary),
  total: detail.strategies.total,
  offset: detail.strategies.offset,
  limit: detail.strategies.limit,
});

export const toStrategyDetailResponse = (detail: StrategyDetail): object => ({
  ...toStrategySummary(detail.strategy),
  genome: detail.strategy.genome,
  parentIds: detail.strategy.parentIds,
  eligibilityReasons: detail.strategy.eligibilityReasons,
  evaluation: {
    evaluationMode: detail.strategy.evaluation.evaluationMode,
    period: detail.strategy.evaluation.period,
    metrics: detail.strategy.evaluation.metrics,
    benchmark: detail.strategy.evaluation.benchmark,
    trades: detail.strategy.evaluation.trades.map((trade) => ({
      ...trade,
      entryTimestamp: trade.entryTimestamp.toISOString(),
      exitTimestamp: trade.exitTimestamp.toISOString(),
    })),
    riskViolations: detail.strategy.evaluation.riskViolations,
    equityCurve: detail.strategy.evaluation.equityCurve.map((point) => ({
      timestamp: point.timestamp.toISOString(),
      equity: point.equity,
    })),
  },
  rawFitness: detail.strategy.rawFitness,
  normalizedFitness: detail.strategy.normalizedFitness,
  qualificationStatus: detail.qualification?.status ?? null,
});

export const toLineageResponse = (graph: StrategyLineageGraph): object => ({
  nodes: graph.nodes.map(toStrategySummary),
  edges: graph.edges,
});

export const toQualificationResponse = (
  evidence: PersistedQualificationEvidence,
): object => ({
  id: evidence.id,
  runId: evidence.runId,
  strategyId: evidence.strategyId,
  status: evidence.status,
  candidateValidation:
    evidence.candidateValidation === null
      ? null
      : {
          passed: evidence.candidateValidation.passed,
          failureReasons: evidence.candidateValidation.failureReasons,
          degradation: evidence.candidateValidation.degradation,
        },
  walkForward:
    evidence.walkForward === null
      ? null
      : {
          passed: evidence.walkForward.passed,
          failureReasons: evidence.walkForward.failureReasons,
          summary: evidence.walkForward.summary,
        },
  sealedTest:
    evidence.sealedTestEvaluation === null
      ? null
      : {
          evaluationMode: evidence.sealedTestEvaluation.evaluationMode,
          metrics: evidence.sealedTestEvaluation.metrics,
          benchmark: evidence.sealedTestEvaluation.benchmark,
        },
  regime: evidence.regime,
  disqualificationReasons: evidence.disqualificationReasons,
  evidenceReferences: evidence.evidenceReferences,
});
