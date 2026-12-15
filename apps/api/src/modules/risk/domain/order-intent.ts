// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { createHash } from "node:crypto";
import type { ChampionQualificationStatus } from "../../evolution/domain/champion-qualification";

export type AccountMode = "paper";
export type AccountModeBoundaryValue = AccountMode | "unsupported";
export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit";
export type TimeInForce = "day" | "good_til_cancelled";

export interface OrderIntentQualification {
  readonly reference: string;
  readonly status: ChampionQualificationStatus;
}

/** V1 execution intents identify underlying equity shares, never unresolved options. */
export interface OrderIntent {
  readonly intentReference: string;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly side: OrderSide;
  readonly orderType: OrderType;
  readonly quantity: number;
  readonly referencePrice: number;
  readonly limitPrice?: number;
  readonly timeInForce: TimeInForce;
  readonly accountMode: AccountModeBoundaryValue;
  readonly createdAt: Date;
  readonly researchQualification: OrderIntentQualification;
  readonly decisionReference?: string;
}

const canonicalIntentPayload = (intent: OrderIntent): string =>
  JSON.stringify({
    accountMode: intent.accountMode,
    genomeFingerprint: intent.genomeFingerprint,
    limitPrice: intent.limitPrice ?? null,
    orderType: intent.orderType,
    quantity: intent.quantity,
    referencePrice: intent.referencePrice,
    side: intent.side,
    strategyId: intent.strategyId,
    symbol: intent.symbol,
    timeInForce: intent.timeInForce,
  });

/** Excludes lifecycle identity and timestamps; includes every risk-relevant term. */
export const calculateOrderIntentFingerprint = (intent: OrderIntent): string =>
  createHash("sha256").update(canonicalIntentPayload(intent)).digest("hex");
