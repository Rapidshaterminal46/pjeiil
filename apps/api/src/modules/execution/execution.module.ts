import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import type { AppEnvironment } from "../../config/environment";
import { ChatModule } from "../chat/chat.module";
import { ExperimentsModule } from "../experiments/experiments.module";
import { GetStrategyDetailUseCase } from "../experiments/application/read-research.use-cases";
import {
  GetApprovalRequestUseCase,
  ListApprovalRequestsUseCase,
} from "../chat/application/read-chat-records.use-cases";
import { RequestActionApprovalUseCase } from "../chat/application/request-action-approval.use-case";
import { EvaluateOrderIntentRiskUseCase } from "../risk/application/evaluate-order-intent-risk.use-case";
import type {
  PaperDeploymentRepository,
  ExecutionAuditRepository,
} from "./application/ports/execution-repositories";
import type { PaperOrderApprovalPort } from "./application/ports/order-approval";
import { EvaluatePaperDeploymentUseCase } from "./application/evaluate-paper-deployment.use-case";
import {
  ActivatePaperDeploymentUseCase,
  CreatePaperDeploymentUseCase,
  CreateQualifiedPaperDeploymentUseCase,
  GetPaperDeploymentUseCase,
  ListPaperDeploymentsUseCase,
  PausePaperDeploymentUseCase,
  StopPaperDeploymentUseCase,
} from "./application/paper-deployment.use-cases";
import {
  GetDeploymentAuditTrailUseCase,
  SubmitApprovedPaperOrderUseCase,
} from "./application/submission-and-audit.use-cases";
import { ChatOrderApprovalAdapter } from "./infrastructure/chat-order-approval.adapter";
import { DecisionAuditEntity } from "./infrastructure/persistence/decision-audit.entity";
import { OrderAuditEntity } from "./infrastructure/persistence/order-audit.entity";
import { OrderStatusEventEntity } from "./infrastructure/persistence/order-status-event.entity";
import { PaperDeploymentEntity } from "./infrastructure/persistence/paper-deployment.entity";
import {
  TypeOrmExecutionAuditRepository,
  TypeOrmPaperDeploymentRepository,
} from "./infrastructure/persistence/typeorm-execution.repositories";
import { PaperDeploymentController } from "./presentation/paper-deployment.controller";
import { PaperBrokerController } from "./presentation/paper-broker.controller";
import type { PaperBrokerPort } from "./domain/paper-broker";
import type { MarketDataPort } from "./application/ports/market-data.port";
import {
  AlpacaMarketDataAdapter,
  AlpacaPaperBrokerAdapter,
} from "./infrastructure/alpaca/alpaca-paper.adapters";
import { DisabledAlpacaPaperAdapter } from "./infrastructure/alpaca/disabled-alpaca.adapters";
import { FetchAlpacaHttpTransport } from "./infrastructure/alpaca/alpaca-http.transport";
import {
  ALPACA_PAPER_READ_PORT,
  PAPER_BROKER_PORT,
  PAPER_MARKET_DATA_PORT,
} from "./execution.tokens";
import {
  ExecuteApprovedPaperActionUseCase,
  ReconcilePaperOrderUseCase,
  RunPaperDeploymentCycleUseCase,
} from "./application/paper-runtime.use-cases";

const DEPLOYMENTS = Symbol("PAPER_DEPLOYMENT_REPOSITORY");
const AUDITS = Symbol("PAPER_EXECUTION_AUDIT_REPOSITORY");
const APPROVALS = Symbol("PAPER_ORDER_APPROVAL_PORT");
const ALPACA_ADAPTER = Symbol("ALPACA_ADAPTER");

@Module({
  imports: [
    ChatModule,
    ExperimentsModule,
    TypeOrmModule.forFeature([
      PaperDeploymentEntity,
      DecisionAuditEntity,
      OrderAuditEntity,
      OrderStatusEventEntity,
    ]),
  ],
  controllers: [PaperDeploymentController, PaperBrokerController],
  providers: [
    TypeOrmPaperDeploymentRepository,
    TypeOrmExecutionAuditRepository,
    { provide: DEPLOYMENTS, useExisting: TypeOrmPaperDeploymentRepository },
    { provide: AUDITS, useExisting: TypeOrmExecutionAuditRepository },
    {
      provide: ALPACA_ADAPTER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnvironment, true>) => {
        const config = configService.getOrThrow("alpaca", { infer: true });
        if (!config.enabled) return new DisabledAlpacaPaperAdapter();
        const transport = new FetchAlpacaHttpTransport(config);
        return new AlpacaPaperBrokerAdapter(config, transport);
      },
    },
    { provide: PAPER_BROKER_PORT, useExisting: ALPACA_ADAPTER },
    { provide: ALPACA_PAPER_READ_PORT, useExisting: ALPACA_ADAPTER },
    {
      provide: PAPER_MARKET_DATA_PORT,
      inject: [ConfigService],
      useFactory: (
        configService: ConfigService<AppEnvironment, true>,
      ): MarketDataPort => {
        const config = configService.getOrThrow("alpaca", { infer: true });
        if (!config.enabled) return new DisabledAlpacaPaperAdapter();
        return new AlpacaMarketDataAdapter(
          config,
          new FetchAlpacaHttpTransport(config),
        );
      },
    },
    {
      provide: APPROVALS,
      inject: [
        RequestActionApprovalUseCase,
        GetApprovalRequestUseCase,
        ListApprovalRequestsUseCase,
      ],
      useFactory: (
        request: RequestActionApprovalUseCase,
        get: GetApprovalRequestUseCase,
        list: ListApprovalRequestsUseCase,
      ): PaperOrderApprovalPort =>
        new ChatOrderApprovalAdapter(request, get, list),
    },
    {
      provide: CreatePaperDeploymentUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new CreatePaperDeploymentUseCase(repository),
    },
    {
      provide: CreateQualifiedPaperDeploymentUseCase,
      inject: [GetStrategyDetailUseCase, CreatePaperDeploymentUseCase],
      useFactory: (
        strategies: GetStrategyDetailUseCase,
        createDeployment: CreatePaperDeploymentUseCase,
      ) =>
        new CreateQualifiedPaperDeploymentUseCase(strategies, createDeployment),
    },
    {
      provide: ListPaperDeploymentsUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new ListPaperDeploymentsUseCase(repository),
    },
    {
      provide: GetPaperDeploymentUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new GetPaperDeploymentUseCase(repository),
    },
    {
      provide: ActivatePaperDeploymentUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new ActivatePaperDeploymentUseCase(repository),
    },
    {
      provide: PausePaperDeploymentUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new PausePaperDeploymentUseCase(repository),
    },
    {
      provide: StopPaperDeploymentUseCase,
      inject: [DEPLOYMENTS],
      useFactory: (repository: PaperDeploymentRepository) =>
        new StopPaperDeploymentUseCase(repository),
    },
    {
      provide: GetDeploymentAuditTrailUseCase,
      inject: [DEPLOYMENTS, AUDITS],
      useFactory: (
        deployments: PaperDeploymentRepository,
        audits: ExecutionAuditRepository,
      ) => new GetDeploymentAuditTrailUseCase(deployments, audits),
    },
    {
      provide: EvaluatePaperDeploymentUseCase,
      inject: [DEPLOYMENTS, AUDITS, APPROVALS],
      useFactory: (
        deployments: PaperDeploymentRepository,
        audits: ExecutionAuditRepository,
        approvals: PaperOrderApprovalPort,
      ) =>
        new EvaluatePaperDeploymentUseCase(
          deployments,
          audits,
          approvals,
          new EvaluateOrderIntentRiskUseCase(),
        ),
    },
    {
      provide: SubmitApprovedPaperOrderUseCase,
      inject: [PAPER_BROKER_PORT, AUDITS],
      useFactory: (broker: PaperBrokerPort, audits: ExecutionAuditRepository) =>
        new SubmitApprovedPaperOrderUseCase(broker, audits),
    },
    {
      provide: RunPaperDeploymentCycleUseCase,
      inject: [
        DEPLOYMENTS,
        AUDITS,
        APPROVALS,
        PAPER_BROKER_PORT,
        PAPER_MARKET_DATA_PORT,
        SubmitApprovedPaperOrderUseCase,
      ],
      useFactory: (
        deployments: PaperDeploymentRepository,
        audits: ExecutionAuditRepository,
        approvals: PaperOrderApprovalPort,
        broker: PaperBrokerPort,
        marketData: MarketDataPort,
        submitOrder: SubmitApprovedPaperOrderUseCase,
      ) =>
        new RunPaperDeploymentCycleUseCase(
          deployments,
          audits,
          approvals,
          broker,
          marketData,
          new EvaluateOrderIntentRiskUseCase(),
          submitOrder,
        ),
    },
    {
      provide: ExecuteApprovedPaperActionUseCase,
      inject: [
        DEPLOYMENTS,
        AUDITS,
        APPROVALS,
        PAPER_BROKER_PORT,
        PAPER_MARKET_DATA_PORT,
        SubmitApprovedPaperOrderUseCase,
      ],
      useFactory: (
        deployments: PaperDeploymentRepository,
        audits: ExecutionAuditRepository,
        approvals: PaperOrderApprovalPort,
        broker: PaperBrokerPort,
        marketData: MarketDataPort,
        submitOrder: SubmitApprovedPaperOrderUseCase,
      ) =>
        new ExecuteApprovedPaperActionUseCase(
          deployments,
          audits,
          approvals,
          broker,
          marketData,
          new EvaluateOrderIntentRiskUseCase(),
          submitOrder,
        ),
    },
    {
      provide: ReconcilePaperOrderUseCase,
      inject: [AUDITS, PAPER_BROKER_PORT],
      useFactory: (audits: ExecutionAuditRepository, broker: PaperBrokerPort) =>
        new ReconcilePaperOrderUseCase(audits, broker),
    },
  ],
})
export class ExecutionModule {}
