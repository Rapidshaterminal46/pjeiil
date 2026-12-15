import type { OrderSide, OrderType } from "../../risk/domain/order-intent";
import type { BrokerOrderReceiptStatus } from "./paper-broker";
import type {
  RiskCheckResult,
  RiskViolationReason,
} from "../../risk/domain/risk-guard";
import type { SignalEvaluation } from "../../strategies/domain/signal-evaluator";
import type { TradingDecisionAction } from "./trading-decision";

export type DeploymentEvaluationStatus =
  | "hold"
  | "approval_required"
  | "risk_rejected"
  | "approved_for_submission"
  | "stale_decision"
  | "deployment_inactive"
  | "no_order"
  | "approval_pending"
  | "approval_rejected"
  | "approval_stale"
  | "market_data_stale"
  | "submission_ready"
  | "submitted"
  | "broker_rejected"
  | "already_processed"
  | "failed";

export interface DecisionAuditRecord {
  readonly id: string;
  readonly deploymentId: string;
  readonly decisionFingerprint: string;
  readonly marketTimestamp: Date;
  readonly action: TradingDecisionAction;
  readonly referencePrice: number;
  readonly signalEvidence: SignalEvaluation;
  readonly orderIntentFingerprint: string | null;
  readonly outcome: DeploymentEvaluationStatus;
  readonly createdAt: Date;
}

export interface OrderAuditRecord {
  readonly id: string;
  readonly deploymentId: string;
  readonly decisionFingerprint: string;
  readonly orderIntentFingerprint: string;
  readonly side: OrderSide;
  readonly symbol: string;
  readonly quantity: number;
  readonly orderType: OrderType;
  readonly riskStatus: "approved" | "rejected" | null;
  readonly riskChecks: readonly RiskCheckResult[];
  readonly riskViolations: readonly RiskViolationReason[];
  readonly approvalReference: string | null;
  readonly brokerReceiptReference: string | null;
  readonly brokerReceiptStatus: BrokerOrderReceiptStatus | null;
  readonly brokerProvider: "alpaca_paper" | "fake_paper" | null;
  readonly brokerClientOrderId: string | null;
  readonly brokerRequestId: string | null;
  readonly brokerErrorCode: string | null;
  readonly outcome:
    | DeploymentEvaluationStatus
    | "submitted_simulation"
    | "submitted_alpaca"
    | "submission_failed";
  readonly createdAt: Date;
}
