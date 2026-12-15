import type {
  OrderApprovalEvidence,
  RiskContext,
} from "../../risk/domain/risk-guard";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../domain/decision-order";
import type { PaperDeployment } from "../domain/paper-deployment";
import type { PaperOrderApprovalRecord } from "./ports/order-approval";

export const buildRiskContext = (
  deployment: PaperDeployment,
  account: PaperAccountSnapshot,
  position: PositionSnapshot,
  approval: PaperOrderApprovalRecord | null,
): RiskContext => {
  const approvedAction: OrderApprovalEvidence | undefined =
    approval === null || approval.orderIntentFingerprint === null
      ? undefined
      : {
          approvalReference: approval.approvalReference,
          status: approval.status,
          actionKind: "order_submission",
          orderIntentFingerprint: approval.orderIntentFingerprint,
        };
  return {
    accountMode: account.accountMode,
    accountEquity: account.equity,
    availableBuyingPower: account.buyingPower,
    currentDailyPnl: account.currentDailyPnl,
    currentOpenPositionCount: account.openPositionCount,
    currentSymbolExposure: position.marketValue,
    totalCurrentExposure: account.totalExposure,
    existingSymbolQuantity: position.quantity,
    qualifiedResearchChampion: {
      reference: deployment.qualificationReference,
      strategyId: deployment.strategyId,
      genomeFingerprint: deployment.genomeFingerprint,
      status: deployment.qualificationStatus,
    },
    ...(approvedAction === undefined ? {} : { approvedAction }),
  };
};
