import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  ServiceUnavailableException,
  UnprocessableEntityException,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiAcceptedResponse,
} from "@nestjs/swagger";
import { toStrategyGenome } from "../../strategies/contracts/strategy-genome.dto";
import {
  CreateExperimentUseCase,
  GetExperimentUseCase,
  ListExperimentsUseCase,
} from "../application/experiment.use-cases";
import {
  GetEvolutionRunUseCase,
  GetGenerationDetailUseCase,
  GetRunQualificationUseCase,
  GetStrategyDetailUseCase,
  GetStrategyLineageUseCase,
  ListGenerationsUseCase,
} from "../application/read-research.use-cases";
import { RunExperimentUseCase } from "../application/run-experiment.use-case";
import {
  InsufficientHistoricalDataError,
  InvalidHistoricalDataError,
  ResearchDataUnavailableError,
} from "../application/research-data";
import {
  ExperimentConflictError,
  ExperimentNotFoundError,
  ExperimentValidationError,
} from "../domain/experiment";
import {
  CreateExperimentRequestDto,
  ExperimentListQueryDto,
  LineageQueryDto,
  ResearchPageQueryDto,
} from "./dto/experiment.request.dto";
import {
  ExperimentDetailResponseDto,
  ExperimentListResponseDto,
  ExperimentSummaryResponseDto,
  GenerationDetailResponseDto,
  GenerationListResponseDto,
  ResearchRunResponseDto,
  toExperimentDetailResponse,
  toExperimentListResponse,
  toGenerationDetailResponse,
  toGenerationListResponse,
  toLineageResponse,
  toQualificationResponse,
  toRunExperimentResponse,
  toRunResponse,
  toStrategyDetailResponse,
} from "./dto/research.response.dto";

const mapExperimentError = (error: unknown): never => {
  if (error instanceof ResearchDataUnavailableError)
    throw new ServiceUnavailableException(error.message);
  if (
    error instanceof InsufficientHistoricalDataError ||
    error instanceof InvalidHistoricalDataError
  )
    throw new UnprocessableEntityException(error.message);
  if (error instanceof ExperimentNotFoundError)
    throw new NotFoundException(error.message);
  if (error instanceof ExperimentConflictError)
    throw new ConflictException(error.message);
  if (error instanceof ExperimentValidationError || error instanceof Error)
    throw new BadRequestException(error.message);
  throw error;
};

@ApiTags("experiments")
@Controller("experiments")
export class ExperimentsController {
  public constructor(
    private readonly createExperiment: CreateExperimentUseCase,
    private readonly listExperiments: ListExperimentsUseCase,
    private readonly getExperiment: GetExperimentUseCase,
    private readonly runExperiment: RunExperimentUseCase,
    private readonly getRun: GetEvolutionRunUseCase,
    private readonly listGenerations: ListGenerationsUseCase,
    private readonly getGeneration: GetGenerationDetailUseCase,
    private readonly getQualification: GetRunQualificationUseCase,
  ) {}

  @Post()
  @ApiOperation({
    summary: "Create a versioned deterministic research experiment.",
  })
  @ApiCreatedResponse({ type: ExperimentSummaryResponseDto })
  @ApiBadRequestResponse({
    description: "Configuration or initial population is invalid.",
  })
  public async create(
    @Body() request: CreateExperimentRequestDto,
  ): Promise<ExperimentDetailResponseDto["experiment"]> {
    try {
      const experiment = await this.createExperiment.execute({
        ...request,
        researchData:
          request.timeframe === undefined &&
          request.historicalStart === undefined &&
          request.historicalEnd === undefined
            ? undefined
            : {
                source: "alpaca_market_data",
                timeframe: request.timeframe ?? "1Day",
                start: request.historicalStart ?? "2020-01-01T00:00:00.000Z",
                end: request.historicalEnd ?? "2025-01-01T00:00:00.000Z",
                limit: 2_000,
              },
        initialPopulation: request.initialPopulation.map(toStrategyGenome),
        createdAt: new Date(),
      });
      return toExperimentDetailResponse({
        experiment,
        latestRun: null,
        qualification: null,
      }).experiment;
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get()
  @ApiOperation({
    summary: "List experiments with bounded pagination and optional filters.",
  })
  @ApiOkResponse({ type: ExperimentListResponseDto })
  public async list(
    @Query() query: ExperimentListQueryDto,
  ): Promise<ExperimentListResponseDto> {
    try {
      return toExperimentListResponse(
        await this.listExperiments.execute(query),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":experimentId")
  @ApiOperation({
    summary: "Get experiment metadata, latest run, and champion status.",
  })
  @ApiOkResponse({ type: ExperimentDetailResponseDto })
  @ApiNotFoundResponse({ description: "Experiment not found." })
  public async detail(
    @Param("experimentId", new ParseUUIDPipe()) experimentId: string,
  ): Promise<ExperimentDetailResponseDto> {
    try {
      return toExperimentDetailResponse(
        await this.getExperiment.execute(experimentId),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Post(":experimentId/runs")
  @ApiOperation({
    summary:
      "Start the deterministic evolution, validation, and qualification pipeline.",
    description:
      "Creates a persisted research run immediately. Generation checkpoints and qualification phases continue asynchronously and are observable through the run and generation endpoints.",
  })
  @ApiAcceptedResponse({
    type: ResearchRunResponseDto,
  })
  @ApiConflictResponse({
    description: "Experiment is not ready or run failed safely.",
  })
  @HttpCode(HttpStatus.ACCEPTED)
  public async run(
    @Param("experimentId", new ParseUUIDPipe())
    experimentId: string,
  ): Promise<ResearchRunResponseDto> {
    try {
      return toRunExperimentResponse(
        await this.runExperiment.start({
          experimentId,
          currentTime: new Date(),
        }),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":experimentId/runs/:runId")
  @ApiOperation({
    summary: "Get compact evolution-run progress and champion references.",
  })
  @ApiOkResponse({ type: ResearchRunResponseDto })
  public async runDetail(
    @Param("experimentId", new ParseUUIDPipe()) experimentId: string,
    @Param("runId", new ParseUUIDPipe()) runId: string,
  ): Promise<ResearchRunResponseDto> {
    try {
      const run = await this.getRun.execute(experimentId, runId);
      let qualification = null;
      try {
        qualification = await this.getQualification.execute(runId);
      } catch {
        qualification = null;
      }
      return toRunResponse(run, qualification);
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":experimentId/runs/:runId/generations")
  @ApiOperation({ summary: "List compact persisted generation cards." })
  @ApiOkResponse({ type: GenerationListResponseDto })
  public async generations(
    @Param("runId", new ParseUUIDPipe()) runId: string,
    @Query() page: ResearchPageQueryDto,
  ): Promise<GenerationListResponseDto> {
    try {
      return toGenerationListResponse(
        await this.listGenerations.execute(runId, page),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":experimentId/runs/:runId/generations/:generationNumber")
  @ApiOperation({
    summary: "Get generation summary and bounded ranked population.",
  })
  @ApiOkResponse({ type: GenerationDetailResponseDto })
  public async generation(
    @Param("runId", new ParseUUIDPipe()) runId: string,
    @Param("generationNumber", ParseIntPipe) generationNumber: number,
    @Query() page: ResearchPageQueryDto,
  ): Promise<GenerationDetailResponseDto> {
    try {
      return toGenerationDetailResponse(
        await this.getGeneration.execute(runId, generationNumber, page),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":experimentId/runs/:runId/champion")
  @ApiOperation({
    summary: "Get deterministic provisional/qualified champion evidence.",
  })
  @ApiOkResponse({
    description: "Compact validation, regime, and qualification evidence.",
  })
  public async champion(
    @Param("runId", new ParseUUIDPipe()) runId: string,
  ): Promise<object> {
    try {
      return toQualificationResponse(
        await this.getQualification.execute(runId),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }
}

@ApiTags("research strategies")
@Controller("research/strategies")
export class ResearchStrategiesController {
  public constructor(
    private readonly getStrategy: GetStrategyDetailUseCase,
    private readonly getLineage: GetStrategyLineageUseCase,
  ) {}

  @Get(":strategyId")
  @ApiOperation({
    summary:
      "Get one persisted strategy instance with compact authoritative evidence.",
  })
  @ApiOkResponse({
    description:
      "Genome, origin, selection, evaluation, fitness, and qualification.",
  })
  public async detail(
    @Param("strategyId", new ParseUUIDPipe()) strategyId: string,
  ): Promise<object> {
    try {
      return toStrategyDetailResponse(
        await this.getStrategy.execute(strategyId),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":strategyId/lineage")
  @ApiOperation({ summary: "Get a bounded persisted lineage graph." })
  @ApiOkResponse({ description: "Lineage nodes and edges." })
  public async lineage(
    @Param("strategyId", new ParseUUIDPipe()) strategyId: string,
    @Query() query: LineageQueryDto,
  ): Promise<object> {
    try {
      return toLineageResponse(
        await this.getLineage.execute(
          strategyId,
          query.ancestorDepth,
          query.descendantDepth,
        ),
      );
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":strategyId/validation")
  @ApiOperation({
    summary: "Get compact deterministic validation and walk-forward evidence.",
  })
  @ApiOkResponse({
    description: "Validation evidence with explicit pass/fail reasons.",
  })
  public async validation(
    @Param("strategyId", new ParseUUIDPipe()) strategyId: string,
  ): Promise<object> {
    try {
      const detail = await this.getStrategy.execute(strategyId);
      if (detail.qualification === null)
        throw new ExperimentNotFoundError("Validation evidence not found.");
      return toQualificationResponse(detail.qualification);
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }

  @Get(":strategyId/regimes")
  @ApiOperation({
    summary: "Get compact deterministic regime-robustness evidence.",
  })
  @ApiOkResponse({
    description: "Trend/volatility regime results and qualification status.",
  })
  public async regimes(
    @Param("strategyId", new ParseUUIDPipe()) strategyId: string,
  ): Promise<object> {
    try {
      const detail = await this.getStrategy.execute(strategyId);
      if (detail.qualification === null)
        throw new ExperimentNotFoundError("Regime evidence not found.");
      return {
        strategyId,
        qualificationStatus: detail.qualification.status,
        regime: detail.qualification.regime,
      };
    } catch (error: unknown) {
      return mapExperimentError(error);
    }
  }
}
