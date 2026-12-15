// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { OrderIntent } from "../../risk/domain/order-intent";
import type { RiskPolicy } from "../../risk/domain/risk-policy";
import type { ExecutionPolicy } from "./execution-policy";
import { validateExecutionPolicy } from "./execution-policy";
import type { PaperDeployment } from "./paper-deployment";
import type { TradingDecision } from "./trading-decision";

export interface PaperAccountSnapshot {
  readonly accountMode: "paper";
  readonly equity: number;
  readonly buyingPower: number;
  readonly currentDailyPnl: number;
  readonly totalExposure: number;
  readonly openPositionCount: number;
  readonly timestamp: Date;
}

export interface PositionSnapshot {
  readonly symbol: string;
  readonly quantity: number;
  readonly marketValue: number;
  readonly averageEntryPrice?: number;
  readonly currentPrice?: number;
  readonly unrealizedPnl?: number;
  readonly unrealizedPnlPct?: number;
}

export type NoOrderReason =
  | "signal_hold"
  | "already_positioned"
  | "no_position_to_exit"
  | "insufficient_capital_for_minimum_quantity"
  | "stale_decision";

export interface ProposedOrderIntent {
  readonly status: "order_proposed";
  readonly orderIntent: OrderIntent;
}

export interface NoOrderIntent {
  readonly status: "no_order";
  readonly reason: NoOrderReason;
}

export type DecisionOrderResult = ProposedOrderIntent | NoOrderIntent;

const snapshotsAreValid = (
  account: PaperAccountSnapshot,
  position: PositionSnapshot,
): boolean =>
  account.accountMode === "paper" &&
  Number.isFinite(account.equity) &&
  account.equity > 0 &&
  Number.isFinite(account.buyingPower) &&
  account.buyingPower >= 0 &&
  Number.isFinite(account.currentDailyPnl) &&
  Number.isFinite(account.totalExposure) &&
  account.totalExposure >= 0 &&
  Number.isInteger(account.openPositionCount) &&
  account.openPositionCount >= 0 &&
  Number.isFinite(account.timestamp.getTime()) &&
  /^[A-Z]{1,10}$/.test(position.symbol) &&
  Number.isInteger(position.quantity) &&
  position.quantity >= 0 &&
  Number.isFinite(position.marketValue) &&
  position.marketValue >= 0;

const calculateEntryQuantity = (
  deployment: PaperDeployment,
  account: PaperAccountSnapshot,
  position: PositionSnapshot,
  riskPolicy: RiskPolicy,
  referencePrice: number,
): number => {
  if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
    return 0;
  }

  const strategyMaximumNotional =
    account.equity * (deployment.strategyGenome.risk.maxCapitalPct / 100);

  const maximumOrderNotional =
    account.equity * riskPolicy.maximumOrderNotionalPctOfEquity;

  const maximumSymbolExposure =
    account.equity * riskPolicy.maximumSymbolExposurePctOfEquity;

  const remainingSymbolCapacity = Math.max(
    0,
    maximumSymbolExposure - position.marketValue,
  );

  const maximumTotalExposure =
    account.equity * riskPolicy.maximumTotalExposurePctOfEquity;

  const remainingTotalExposureCapacity = Math.max(
    0,
    maximumTotalExposure - account.totalExposure,
  );

  const requiredBuyingPowerBuffer =
    account.equity * riskPolicy.minimumBuyingPowerBufferPct;

  const availableBuyingPower = Math.max(
    0,
    account.buyingPower - requiredBuyingPowerBuffer,
  );

  const allowedNotional = Math.min(
    strategyMaximumNotional,
    maximumOrderNotional,
    remainingSymbolCapacity,
    remainingTotalExposureCapacity,
    availableBuyingPower,
  );

  if (!Number.isFinite(allowedNotional) || allowedNotional <= 0) {
    return 0;
  }

  return Math.floor(allowedNotional / referencePrice);
};

export const translateDecisionToOrderIntent = (
  deployment: PaperDeployment,
  decision: TradingDecision,
  account: PaperAccountSnapshot,
  position: PositionSnapshot,
  executionPolicy: ExecutionPolicy,
  riskPolicy: RiskPolicy,
  currentTime: Date,
): DecisionOrderResult => {
  validateExecutionPolicy(executionPolicy);

  if (
    !snapshotsAreValid(account, position) ||
    !Number.isFinite(currentTime.getTime()) ||
    position.symbol !== deployment.symbol
  ) {
    return {
      status: "no_order",
      reason: "stale_decision",
    };
  }

  const ageMs = currentTime.getTime() - decision.marketTimestamp.getTime();

  if (ageMs < 0 || ageMs > executionPolicy.maximumDecisionAgeMs) {
    return {
      status: "no_order",
      reason: "stale_decision",
    };
  }

  if (decision.action === "hold") {
    return {
      status: "no_order",
      reason: "signal_hold",
    };
  }

  if (
    decision.action === "enter_long" &&
    position.quantity > 0 &&
    !executionPolicy.allowPyramiding
  ) {
    return {
      status: "no_order",
      reason: "already_positioned",
    };
  }

  if (decision.action === "exit_long" && position.quantity === 0) {
    return {
      status: "no_order",
      reason: "no_position_to_exit",
    };
  }

  const quantity =
    decision.action === "exit_long"
      ? position.quantity
      : calculateEntryQuantity(
          deployment,
          account,
          position,
          riskPolicy,
          decision.referencePrice,
        );

  if (quantity < executionPolicy.minimumOrderQuantity) {
    return {
      status: "no_order",
      reason: "insufficient_capital_for_minimum_quantity",
    };
  }

  const orderIntent: OrderIntent = {
    intentReference: `order-intent:${decision.decisionFingerprint}`,
    strategyId: deployment.strategyId,
    genomeFingerprint: deployment.genomeFingerprint,
    symbol: deployment.symbol,
    side: decision.action === "enter_long" ? "buy" : "sell",
    orderType: executionPolicy.defaultOrderType,
    quantity,
    referencePrice: decision.referencePrice,
    ...(executionPolicy.defaultOrderType === "limit"
      ? {
          limitPrice: decision.referencePrice,
        }
      : {}),
    timeInForce: "day",
    accountMode: "paper",
    createdAt: new Date(currentTime),
    researchQualification: {
      reference: deployment.qualificationReference,
      status: deployment.qualificationStatus,
    },
    decisionReference: `decision:${decision.decisionFingerprint}`,
  };

  return {
    status: "order_proposed",
    orderIntent,
  };
};
