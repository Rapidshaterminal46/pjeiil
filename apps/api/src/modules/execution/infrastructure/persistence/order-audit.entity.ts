import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { OrderSide, OrderType } from "../../../risk/domain/order-intent";
import type {
  RiskCheckResult,
  RiskViolationReason,
} from "../../../risk/domain/risk-guard";
import type { DeploymentEvaluationStatus } from "../../domain/execution-audit";
import type { BrokerOrderReceiptStatus } from "../../domain/paper-broker";

@Entity({ name: "paper_order_audits" })
@Index("IDX_paper_orders_deployment_created_at", ["deploymentId", "createdAt"])
@Index("IDX_paper_orders_fingerprint", ["orderIntentFingerprint"])
export class OrderAuditEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "deployment_id", type: "uuid" })
  public deploymentId!: string;
  @Column({ name: "decision_fingerprint", type: "char", length: 64 })
  public decisionFingerprint!: string;
  @Column({ name: "order_intent_fingerprint", type: "char", length: 64 })
  public orderIntentFingerprint!: string;
  @Column({ type: "varchar", length: 10 }) public side!: OrderSide;
  @Column({ type: "varchar", length: 10 }) public symbol!: string;
  @Column({ type: "integer" }) public quantity!: number;
  @Column({ name: "order_type", type: "varchar", length: 10 })
  public orderType!: OrderType;
  @Column({ name: "risk_status", type: "varchar", length: 10, nullable: true })
  public riskStatus!: "approved" | "rejected" | null;
  @Column({ name: "risk_checks", type: "jsonb" })
  public riskChecks!: readonly RiskCheckResult[];
  @Column({ name: "risk_violations", type: "jsonb" })
  public riskViolations!: readonly RiskViolationReason[];
  @Column({
    name: "approval_reference",
    type: "varchar",
    length: 200,
    nullable: true,
  })
  public approvalReference!: string | null;
  @Column({
    name: "broker_receipt_reference",
    type: "varchar",
    length: 200,
    nullable: true,
  })
  public brokerReceiptReference!: string | null;
  @Column({
    name: "broker_receipt_status",
    type: "varchar",
    length: 20,
    nullable: true,
  })
  public brokerReceiptStatus!: BrokerOrderReceiptStatus | null;
  @Column({
    name: "broker_provider",
    type: "varchar",
    length: 30,
    nullable: true,
  })
  public brokerProvider!: "alpaca_paper" | "fake_paper" | null;
  @Column({
    name: "broker_client_order_id",
    type: "varchar",
    length: 128,
    nullable: true,
  })
  public brokerClientOrderId!: string | null;
  @Column({
    name: "broker_request_id",
    type: "varchar",
    length: 200,
    nullable: true,
  })
  public brokerRequestId!: string | null;
  @Column({
    name: "broker_error_code",
    type: "varchar",
    length: 100,
    nullable: true,
  })
  public brokerErrorCode!: string | null;
  @Column({ type: "varchar", length: 40 })
  public outcome!:
    | DeploymentEvaluationStatus
    | "submitted_simulation"
    | "submitted_alpaca"
    | "submission_failed";
  @Column({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
}
