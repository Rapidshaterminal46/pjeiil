import type {
  DecisionAuditRecord,
  DeploymentEvaluationStatus,
  OrderAuditRecord,
} from "../../domain/execution-audit";
import type { PaperDeployment } from "../../domain/paper-deployment";
import type { TradingDecision } from "../../domain/trading-decision";
import type { OrderIntent } from "../../../risk/domain/order-intent";
import type { RiskGuardDecision } from "../../../risk/domain/risk-guard";
import type { BrokerOrderReceipt } from "../../domain/paper-broker";
import type { BrokerOrderReceiptStatus } from "../../domain/paper-broker";
import type { PaperOrderStatusEvent } from "../../domain/paper-runtime";

export interface CreateDeploymentRecordInput {
  readonly deployment: PaperDeployment;
}

export interface PaperDeploymentRepository {
  create(input: CreateDeploymentRecordInput): Promise<PaperDeployment>;
  findById(deploymentId: string): Promise<PaperDeployment | null>;
  list(): Promise<readonly PaperDeployment[]>;
  save(deployment: PaperDeployment): Promise<PaperDeployment>;
}

export interface RecordDecisionAuditInput {
  readonly decision: TradingDecision;
  readonly orderIntentFingerprint: string | null;
  readonly outcome: DeploymentEvaluationStatus;
  readonly createdAt: Date;
}

export interface RecordOrderAuditInput {
  readonly deploymentId: string;
  readonly decisionFingerprint: string;
  readonly orderIntent: OrderIntent;
  readonly orderIntentFingerprint: string;
  readonly riskDecision: RiskGuardDecision | null;
  readonly approvalReference: string | null;
  readonly outcome: DeploymentEvaluationStatus | "submitted_simulation";
  readonly brokerReceiptReference?: string | null;
  readonly brokerReceiptStatus?: BrokerOrderReceiptStatus | null;
  readonly createdAt: Date;
}

export interface RecordBrokerSubmissionInput {
  readonly orderAuditId: string;
  readonly orderIntentFingerprint: string;
  readonly receipt: BrokerOrderReceipt | null;
  readonly errorCode: string | null;
}

export interface UpdateOrderRiskInput {
  readonly orderAuditId: string;
  readonly riskDecision: RiskGuardDecision;
  readonly approvalReference: string | null;
  readonly outcome: DeploymentEvaluationStatus;
}

export interface ReconcileOrderStatusInput {
  readonly orderAuditId: string;
  readonly receipt: BrokerOrderReceipt;
  readonly observedAt: Date;
}

export interface ExecutionAuditRepository {
  recordDecision(input: RecordDecisionAuditInput): Promise<DecisionAuditRecord>;
  recordOrder(input: RecordOrderAuditInput): Promise<OrderAuditRecord>;
  listDecisions(deploymentId: string): Promise<readonly DecisionAuditRecord[]>;
  listOrders(deploymentId: string): Promise<readonly OrderAuditRecord[]>;
  findDecisionByFingerprint(
    deploymentId: string,
    decisionFingerprint: string,
  ): Promise<DecisionAuditRecord | null>;
  findOrderById(orderAuditId: string): Promise<OrderAuditRecord | null>;
  findLatestOrderByFingerprint(
    deploymentId: string,
    orderIntentFingerprint: string,
  ): Promise<OrderAuditRecord | null>;
  updateOrderRisk(
    input: UpdateOrderRiskInput,
  ): Promise<OrderAuditRecord | null>;
  recordBrokerSubmission(
    input: RecordBrokerSubmissionInput,
  ): Promise<OrderAuditRecord | null>;
  reconcileOrderStatus(
    input: ReconcileOrderStatusInput,
  ): Promise<OrderAuditRecord | null>;
  listOrderStatusEvents(
    orderAuditId: string,
  ): Promise<readonly PaperOrderStatusEvent[]>;
}
