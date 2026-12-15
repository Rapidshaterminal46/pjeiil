// free signals: https://194-242-56-10.sslip.io/m/gh
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import { Repository } from "typeorm";
import { cloneStrategyGenome } from "../../../evolution/domain/genome-crossover";
import { validateStrategyGenome } from "../../../strategies/domain/genome-validation";
import type {
  DecisionAuditRecord,
  OrderAuditRecord,
} from "../../domain/execution-audit";
import { ExecutionValidationError } from "../../domain/execution-errors";
import type { PaperDeployment } from "../../domain/paper-deployment";
import type { PaperOrderStatusEvent } from "../../domain/paper-runtime";
import type {
  ExecutionAuditRepository,
  PaperDeploymentRepository,
  RecordDecisionAuditInput,
  RecordOrderAuditInput,
  RecordBrokerSubmissionInput,
  ReconcileOrderStatusInput,
  UpdateOrderRiskInput,
} from "../../application/ports/execution-repositories";
import { DecisionAuditEntity } from "./decision-audit.entity";
import { OrderAuditEntity } from "./order-audit.entity";
import { PaperDeploymentEntity } from "./paper-deployment.entity";
import { OrderStatusEventEntity } from "./order-status-event.entity";

const toDeployment = (entity: PaperDeploymentEntity): PaperDeployment => {
  if (!validateStrategyGenome(entity.strategyGenome).isValid) {
    throw new ExecutionValidationError("Persisted strategy genome is invalid.");
  }
  return {
    id: entity.id,
    environment: entity.environment,
    strategyId: entity.strategyId,
    genomeFingerprint: entity.genomeFingerprint,
    symbol: entity.symbol,
    status: entity.status,
    qualificationReference: entity.qualificationReference,
    qualificationStatus: entity.qualificationStatus,
    strategyGenome: cloneStrategyGenome(entity.strategyGenome),
    createdAt: new Date(entity.createdAt),
    activatedAt:
      entity.activatedAt === null ? null : new Date(entity.activatedAt),
    stoppedAt: entity.stoppedAt === null ? null : new Date(entity.stoppedAt),
  };
};

const toDecisionAudit = (entity: DecisionAuditEntity): DecisionAuditRecord => ({
  id: entity.id,
  deploymentId: entity.deploymentId,
  decisionFingerprint: entity.decisionFingerprint,
  marketTimestamp: new Date(entity.marketTimestamp),
  action: entity.action,
  referencePrice: entity.referencePrice,
  signalEvidence: {
    signal: entity.signalEvidence.signal,
    conditions: entity.signalEvidence.conditions.map((condition) => ({
      ...condition,
    })),
  },
  orderIntentFingerprint: entity.orderIntentFingerprint,
  outcome: entity.outcome,
  createdAt: new Date(entity.createdAt),
});

const toOrderAudit = (entity: OrderAuditEntity): OrderAuditRecord => ({
  id: entity.id,
  deploymentId: entity.deploymentId,
  decisionFingerprint: entity.decisionFingerprint,
  orderIntentFingerprint: entity.orderIntentFingerprint,
  side: entity.side,
  symbol: entity.symbol,
  quantity: entity.quantity,
  orderType: entity.orderType,
  riskStatus: entity.riskStatus,
  riskChecks: entity.riskChecks.map((check) => ({ ...check })),
  riskViolations: [...entity.riskViolations],
  approvalReference: entity.approvalReference,
  brokerReceiptReference: entity.brokerReceiptReference,
  brokerReceiptStatus: entity.brokerReceiptStatus,
  brokerProvider: entity.brokerProvider,
  brokerClientOrderId: entity.brokerClientOrderId,
  brokerRequestId: entity.brokerRequestId,
  brokerErrorCode: entity.brokerErrorCode,
  outcome: entity.outcome,
  createdAt: new Date(entity.createdAt),
});

const toOrderStatusEvent = (
  entity: OrderStatusEventEntity,
): PaperOrderStatusEvent => ({
  id: entity.id,
  orderAuditId: entity.orderAuditId,
  brokerOrderId: entity.brokerOrderId,
  status: entity.status,
  observedAt: new Date(entity.observedAt),
  requestId: entity.requestId,
});

@Injectable()
export class TypeOrmPaperDeploymentRepository implements PaperDeploymentRepository {
  public constructor(
    @InjectRepository(PaperDeploymentEntity)
    private readonly repository: Repository<PaperDeploymentEntity>,
  ) {}

  public async create(
    input: Parameters<PaperDeploymentRepository["create"]>[0],
  ): Promise<PaperDeployment> {
    return toDeployment(
      await this.repository.save(
        this.repository.create({
          ...input.deployment,
          strategyGenome: cloneStrategyGenome(input.deployment.strategyGenome),
        }),
      ),
    );
  }

  public async findById(deploymentId: string): Promise<PaperDeployment | null> {
    const entity = await this.repository.findOneBy({ id: deploymentId });
    return entity === null ? null : toDeployment(entity);
  }

  public async list(): Promise<readonly PaperDeployment[]> {
    return (
      await this.repository.find({ order: { createdAt: "DESC", id: "ASC" } })
    ).map(toDeployment);
  }

  public async save(deployment: PaperDeployment): Promise<PaperDeployment> {
    return toDeployment(
      await this.repository.save(
        this.repository.create({
          ...deployment,
          strategyGenome: cloneStrategyGenome(deployment.strategyGenome),
        }),
      ),
    );
  }
}

@Injectable()
export class TypeOrmExecutionAuditRepository implements ExecutionAuditRepository {
  public constructor(
    @InjectRepository(DecisionAuditEntity)
    private readonly decisions: Repository<DecisionAuditEntity>,
    @InjectRepository(OrderAuditEntity)
    private readonly orders: Repository<OrderAuditEntity>,
    @InjectRepository(OrderStatusEventEntity)
    private readonly orderEvents: Repository<OrderStatusEventEntity>,
  ) {}

  public async recordDecision(
    input: RecordDecisionAuditInput,
  ): Promise<DecisionAuditRecord> {
    return toDecisionAudit(
      await this.decisions.save(
        this.decisions.create({
          id: randomUUID(),
          deploymentId: input.decision.deploymentId,
          decisionFingerprint: input.decision.decisionFingerprint,
          marketTimestamp: new Date(input.decision.marketTimestamp),
          action: input.decision.action,
          referencePrice: input.decision.referencePrice,
          signalEvidence: {
            signal: input.decision.signalEvidence.signal,
            conditions: input.decision.signalEvidence.conditions.map(
              (condition) => ({ ...condition }),
            ),
          },
          orderIntentFingerprint: input.orderIntentFingerprint,
          outcome: input.outcome,
          createdAt: new Date(input.createdAt),
        }),
      ),
    );
  }

  public async recordOrder(
    input: RecordOrderAuditInput,
  ): Promise<OrderAuditRecord> {
    return toOrderAudit(
      await this.orders.save(
        this.orders.create({
          id: randomUUID(),
          deploymentId: input.deploymentId,
          decisionFingerprint: input.decisionFingerprint,
          orderIntentFingerprint: input.orderIntentFingerprint,
          side: input.orderIntent.side,
          symbol: input.orderIntent.symbol,
          quantity: input.orderIntent.quantity,
          orderType: input.orderIntent.orderType,
          riskStatus: input.riskDecision?.status ?? null,
          riskChecks:
            input.riskDecision?.checks.map((check) => ({ ...check })) ?? [],
          riskViolations: input.riskDecision?.violations ?? [],
          approvalReference: input.approvalReference,
          brokerReceiptReference: input.brokerReceiptReference ?? null,
          brokerReceiptStatus: input.brokerReceiptStatus ?? null,
          brokerProvider: null,
          brokerClientOrderId: null,
          brokerRequestId: null,
          brokerErrorCode: null,
          outcome: input.outcome,
          createdAt: new Date(input.createdAt),
        }),
      ),
    );
  }

  public async listDecisions(
    deploymentId: string,
  ): Promise<readonly DecisionAuditRecord[]> {
    return (
      await this.decisions.find({
        where: { deploymentId },
        order: { createdAt: "ASC", id: "ASC" },
      })
    ).map(toDecisionAudit);
  }

  public async listOrders(
    deploymentId: string,
  ): Promise<readonly OrderAuditRecord[]> {
    return (
      await this.orders.find({
        where: { deploymentId },
        order: { createdAt: "ASC", id: "ASC" },
      })
    ).map(toOrderAudit);
  }

  public async findDecisionByFingerprint(
    deploymentId: string,
    decisionFingerprint: string,
  ): Promise<DecisionAuditRecord | null> {
    const entity = await this.decisions.findOne({
      where: { deploymentId, decisionFingerprint },
      order: { createdAt: "ASC", id: "ASC" },
    });
    return entity === null ? null : toDecisionAudit(entity);
  }

  public async findOrderById(
    orderAuditId: string,
  ): Promise<OrderAuditRecord | null> {
    const entity = await this.orders.findOneBy({ id: orderAuditId });
    return entity === null ? null : toOrderAudit(entity);
  }

  public async findLatestOrderByFingerprint(
    deploymentId: string,
    orderIntentFingerprint: string,
  ): Promise<OrderAuditRecord | null> {
    const entity = await this.orders.findOne({
      where: {
        deploymentId,
        orderIntentFingerprint,
      },
      order: {
        createdAt: "DESC",
        id: "DESC",
      },
    });

    return entity === null ? null : toOrderAudit(entity);
  }

  public async updateOrderRisk(
    input: UpdateOrderRiskInput,
  ): Promise<OrderAuditRecord | null> {
    const entity = await this.orders.findOneBy({ id: input.orderAuditId });
    if (entity === null) return null;
    entity.riskStatus = input.riskDecision.status;
    entity.riskChecks = input.riskDecision.checks.map((check) => ({
      ...check,
    }));
    entity.riskViolations = [...input.riskDecision.violations];
    entity.approvalReference = input.approvalReference;
    entity.outcome = input.outcome;
    return toOrderAudit(await this.orders.save(entity));
  }

  public async recordBrokerSubmission(
    input: RecordBrokerSubmissionInput,
  ): Promise<OrderAuditRecord | null> {
    const entity = await this.orders.findOneBy({
      id: input.orderAuditId,
    });

    if (entity === null) {
      return null;
    }

    if (entity.orderIntentFingerprint !== input.orderIntentFingerprint) {
      throw new ExecutionValidationError(
        "Broker submission audit fingerprint does not match the target order audit.",
      );
    }

    entity.brokerReceiptReference = input.receipt?.brokerOrderId ?? null;

    entity.brokerReceiptStatus = input.receipt?.status ?? null;

    entity.brokerProvider = input.receipt?.broker ?? null;

    entity.brokerClientOrderId = input.receipt?.clientOrderId ?? null;

    entity.brokerRequestId = input.receipt?.requestId ?? null;

    entity.brokerErrorCode = input.errorCode;

    entity.outcome =
      input.receipt === null
        ? "submission_failed"
        : input.receipt.status === "rejected"
          ? "broker_rejected"
          : input.receipt.broker === "alpaca_paper"
            ? "submitted_alpaca"
            : "submitted_simulation";

    const saved = await this.orders.save(entity);

    if (input.receipt !== null) {
      await this.recordStatusEvent(
        saved.id,
        input.receipt,
        input.receipt.submittedAt,
      );
    }

    return toOrderAudit(saved);
  }

  public async reconcileOrderStatus(
    input: ReconcileOrderStatusInput,
  ): Promise<OrderAuditRecord | null> {
    const entity = await this.orders.findOneBy({ id: input.orderAuditId });
    if (entity === null) return null;
    entity.brokerReceiptReference = input.receipt.brokerOrderId;
    entity.brokerReceiptStatus = input.receipt.status;
    entity.brokerProvider = input.receipt.broker;
    entity.brokerClientOrderId = input.receipt.clientOrderId;
    entity.brokerRequestId = input.receipt.requestId;
    entity.brokerErrorCode = null;
    if (input.receipt.status === "rejected") entity.outcome = "broker_rejected";
    await this.recordStatusEvent(entity.id, input.receipt, input.observedAt);
    return toOrderAudit(await this.orders.save(entity));
  }

  public async listOrderStatusEvents(
    orderAuditId: string,
  ): Promise<readonly PaperOrderStatusEvent[]> {
    return (
      await this.orderEvents.find({
        where: { orderAuditId },
        order: { observedAt: "ASC", id: "ASC" },
      })
    ).map(toOrderStatusEvent);
  }

  private async recordStatusEvent(
    orderAuditId: string,
    receipt: NonNullable<RecordBrokerSubmissionInput["receipt"]>,
    observedAt: Date,
  ): Promise<void> {
    const latest = await this.orderEvents.findOne({
      where: { orderAuditId },
      order: { observedAt: "DESC", id: "DESC" },
    });
    if (
      latest?.status === receipt.status &&
      latest.brokerOrderId === receipt.brokerOrderId
    ) {
      return;
    }
    await this.orderEvents.save(
      this.orderEvents.create({
        id: randomUUID(),
        orderAuditId,
        brokerOrderId: receipt.brokerOrderId,
        status: receipt.status,
        observedAt: new Date(observedAt),
        requestId: receipt.requestId,
      }),
    );
  }
}
