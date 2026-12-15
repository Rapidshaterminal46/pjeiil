import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { AppEnvironment } from "../../config/environment";
import type {
  ExperimentRepository,
  ResearchRunRepository,
} from "./application/ports/experiment-repositories";
import {
  CreateExperimentUseCase,
  GetExperimentUseCase,
  ListExperimentsUseCase,
} from "./application/experiment.use-cases";
import {
  GetEvolutionRunUseCase,
  GetGenerationDetailUseCase,
  GetRunQualificationUseCase,
  GetStrategyDetailUseCase,
  GetStrategyLineageUseCase,
  ListGenerationsUseCase,
  QueryResearchEvidenceUseCase,
} from "./application/read-research.use-cases";
import { RunExperimentUseCase } from "./application/run-experiment.use-case";
import type { ResearchMarketDataPort } from "./application/ports/research-market-data.port";
import { ExperimentEntity } from "./infrastructure/persistence/experiment.entity";
import { EvolutionRunEntity } from "./infrastructure/persistence/evolution-run.entity";
import { GenerationEntity } from "./infrastructure/persistence/generation.entity";
import { LineageEntity } from "./infrastructure/persistence/lineage.entity";
import { QualificationEvidenceEntity } from "./infrastructure/persistence/qualification-evidence.entity";
import { StrategyInstanceEntity } from "./infrastructure/persistence/strategy-instance.entity";
import {
  TypeOrmExperimentRepository,
  TypeOrmResearchRunRepository,
} from "./infrastructure/persistence/typeorm-experiment.repositories";
import {
  ExperimentsController,
  ResearchStrategiesController,
} from "./presentation/experiments.controller";
import { AlpacaMarketDataAdapter } from "../execution/infrastructure/alpaca/alpaca-paper.adapters";
import { DisabledAlpacaPaperAdapter } from "../execution/infrastructure/alpaca/disabled-alpaca.adapters";
import { FetchAlpacaHttpTransport } from "../execution/infrastructure/alpaca/alpaca-http.transport";

export const RESEARCH_MARKET_DATA_PORT = Symbol("RESEARCH_MARKET_DATA_PORT");

export const EXPERIMENT_REPOSITORY = Symbol("EXPERIMENT_REPOSITORY");
export const RESEARCH_RUN_REPOSITORY = Symbol("RESEARCH_RUN_REPOSITORY");

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ExperimentEntity,
      EvolutionRunEntity,
      GenerationEntity,
      StrategyInstanceEntity,
      LineageEntity,
      QualificationEvidenceEntity,
    ]),
  ],
  controllers: [ExperimentsController, ResearchStrategiesController],
  providers: [
    TypeOrmExperimentRepository,
    TypeOrmResearchRunRepository,
    {
      provide: RESEARCH_MARKET_DATA_PORT,
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<AppEnvironment, true>,
      ): ResearchMarketDataPort => {
        const config = configService.getOrThrow("alpaca", { infer: true });
        if (!config.enabled) return new DisabledAlpacaPaperAdapter();
        return new AlpacaMarketDataAdapter(
          config,
          new FetchAlpacaHttpTransport(config),
        );
      },
    },
    {
      provide: EXPERIMENT_REPOSITORY,
      useExisting: TypeOrmExperimentRepository,
    },
    {
      provide: RESEARCH_RUN_REPOSITORY,
      useExisting: TypeOrmResearchRunRepository,
    },
    {
      provide: CreateExperimentUseCase,
      inject: [EXPERIMENT_REPOSITORY],
      useFactory: (experiments: ExperimentRepository) =>
        new CreateExperimentUseCase(experiments),
    },
    {
      provide: ListExperimentsUseCase,
      inject: [EXPERIMENT_REPOSITORY],
      useFactory: (experiments: ExperimentRepository) =>
        new ListExperimentsUseCase(experiments),
    },
    {
      provide: GetExperimentUseCase,
      inject: [EXPERIMENT_REPOSITORY, RESEARCH_RUN_REPOSITORY],
      useFactory: (
        experiments: ExperimentRepository,
        runs: ResearchRunRepository,
      ) => new GetExperimentUseCase(experiments, runs),
    },
    {
      provide: RunExperimentUseCase,
      inject: [
        EXPERIMENT_REPOSITORY,
        RESEARCH_RUN_REPOSITORY,
        RESEARCH_MARKET_DATA_PORT,
      ],
      useFactory: (
        experiments: ExperimentRepository,
        runs: ResearchRunRepository,
        marketData: ResearchMarketDataPort,
      ) => new RunExperimentUseCase(experiments, runs, marketData),
    },
    ...[
      GetEvolutionRunUseCase,
      ListGenerationsUseCase,
      GetGenerationDetailUseCase,
      GetStrategyDetailUseCase,
      GetStrategyLineageUseCase,
      GetRunQualificationUseCase,
    ].map((useCase) => ({
      provide: useCase,
      inject: [RESEARCH_RUN_REPOSITORY],
      useFactory: (runs: ResearchRunRepository) => new useCase(runs),
    })),
    {
      provide: QueryResearchEvidenceUseCase,
      inject: [EXPERIMENT_REPOSITORY, RESEARCH_RUN_REPOSITORY],
      useFactory: (
        experiments: ExperimentRepository,
        runs: ResearchRunRepository,
      ) => new QueryResearchEvidenceUseCase(experiments, runs),
    },
  ],
  exports: [
    QueryResearchEvidenceUseCase,
    GetStrategyDetailUseCase,
    GetRunQualificationUseCase,
  ],
})
export class ExperimentsModule {}
