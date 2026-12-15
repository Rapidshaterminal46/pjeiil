// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { createHash } from "node:crypto";
import type { ApprovedOrderIntent } from "../../risk/domain/risk-guard";
import type { PaperAccountSnapshot, PositionSnapshot } from "./decision-order";

export type BrokerOrderReceiptStatus =
  | "accepted"
  | "pending"
  | "partially_filled"
  | "filled"
  | "cancelled"
  | "rejected"
  | "expired";

export interface BrokerOrderReceipt {
  readonly brokerOrderId: string;
  readonly broker: "alpaca_paper" | "fake_paper";
  readonly clientOrderId: string;
  readonly status: BrokerOrderReceiptStatus;
  readonly submittedAt: Date;
  readonly orderIntentFingerprint: string;
  readonly requestId: string | null;
}

export interface PaperBrokerOrder {
  readonly brokerOrderId: string;
  readonly clientOrderId: string;
  readonly symbol: string;
  readonly side: "buy" | "sell";
  readonly quantity: number;
  readonly filledQuantity: number;
  readonly orderType: string;
  readonly timeInForce: string;
  readonly status: BrokerOrderReceiptStatus;
  readonly submittedAt: Date;
  readonly filledAt: Date | null;
  readonly averageFillPrice: number | null;
}

export interface PaperBrokerFill {
  readonly activityId: string;
  readonly brokerOrderId: string;
  readonly symbol: string;
  readonly side: "buy" | "sell";
  readonly quantity: number;
  readonly cumulativeQuantity: number;
  readonly remainingQuantity: number;
  readonly price: number;
  readonly transactionTime: Date;
}

export interface PaperBrokerActivity {
  readonly orders: readonly PaperBrokerOrder[];
  readonly fills: readonly PaperBrokerFill[];
  readonly observedAt: Date;
}

export interface PaperBrokerStatus {
  readonly provider: "alpaca_paper";
  readonly enabled: boolean;
  readonly connected: boolean;
  readonly accountStatus: string | null;
  readonly checkedAt: Date;
}

export interface PaperBrokerPort {
  getAccountSnapshot(): Promise<PaperAccountSnapshot>;
  getPositions(): Promise<readonly PositionSnapshot[]>;

  getOrderByClientOrderId(
    clientOrderId: string,
    orderIntentFingerprint: string,
  ): Promise<BrokerOrderReceipt | null>;

  submitApprovedOrder(order: ApprovedOrderIntent): Promise<BrokerOrderReceipt>;
}

export const deterministicBrokerOrderId = (fingerprint: string): string =>
  `fake-paper-${createHash("sha256")
    .update(fingerprint)
    .digest("hex")
    .slice(0, 16)}`;
