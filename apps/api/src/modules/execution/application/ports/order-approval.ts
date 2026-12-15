// free signals: https://194-242-56-10.sslip.io/m/gh
import type { ApprovalEvidenceStatus } from "../../../risk/domain/risk-guard";
import type { OrderSide } from "../../../risk/domain/order-intent";

export interface PaperOrderApprovalRequest {
  readonly conversationId: string;
  readonly deploymentId: string;
  readonly orderIntentFingerprint: string;
  readonly strategyId: string;
  readonly symbol: string;
  readonly side: OrderSide;
  readonly quantity: number;
  readonly referencePrice: number;
}

export interface PaperOrderApprovalRecord {
  readonly approvalReference: string;
  readonly conversationId: string;
  readonly status: ApprovalEvidenceStatus;
  readonly deploymentId: string | null;
  readonly orderIntentFingerprint: string | null;
  readonly strategyId: string | null;
  readonly symbol: string | null;
  readonly side: OrderSide | null;
  readonly quantity: number | null;
  readonly referencePrice: number | null;
  readonly createdAt: Date;
}

export interface PaperOrderApprovalPort {
  request(input: PaperOrderApprovalRequest): Promise<PaperOrderApprovalRecord>;
  find(approvalReference: string): Promise<PaperOrderApprovalRecord | null>;
  findByIntent(
    conversationId: string,
    deploymentId: string,
    orderIntentFingerprint: string,
  ): Promise<PaperOrderApprovalRecord | null>;
}
