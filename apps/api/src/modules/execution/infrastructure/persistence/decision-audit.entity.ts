// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Column, Entity, Index, PrimaryColumn } from "typeorm";
import type { SignalEvaluation } from "../../../strategies/domain/signal-evaluator";
import type { DeploymentEvaluationStatus } from "../../domain/execution-audit";
import type { TradingDecisionAction } from "../../domain/trading-decision";

@Entity({ name: "paper_decision_audits" })
@Index("IDX_paper_decisions_deployment_market_time", [
  "deploymentId",
  "marketTimestamp",
])
@Index("IDX_paper_decisions_fingerprint", ["decisionFingerprint"])
export class DecisionAuditEntity {
  @PrimaryColumn("uuid") public id!: string;
  @Column({ name: "deployment_id", type: "uuid" })
  public deploymentId!: string;
  @Column({ name: "decision_fingerprint", type: "char", length: 64 })
  public decisionFingerprint!: string;
  @Column({ name: "market_timestamp", type: "timestamptz" })
  public marketTimestamp!: Date;
  @Column({ type: "varchar", length: 20 })
  public action!: TradingDecisionAction;
  @Column({ name: "reference_price", type: "double precision" })
  public referencePrice!: number;
  @Column({ name: "signal_evidence", type: "jsonb" })
  public signalEvidence!: SignalEvaluation;
  @Column({
    name: "order_intent_fingerprint",
    type: "char",
    length: 64,
    nullable: true,
  })
  public orderIntentFingerprint!: string | null;
  @Column({ type: "varchar", length: 40 })
  public outcome!: DeploymentEvaluationStatus;
  @Column({ name: "created_at", type: "timestamptz" })
  public createdAt!: Date;
}
