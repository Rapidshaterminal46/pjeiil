// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type { BrokerOrderReceiptStatus } from "./paper-broker";

export type PaperRuntimeTimeframe = "1Day";

export interface PaperRuntimePolicy {
  readonly timeframe: PaperRuntimeTimeframe;
  readonly indicatorWarmupBars: number;
  readonly maximumBarCount: number;
  readonly maximumMarketDataAgeMs: number;
  readonly maximumApprovalAgeMs: number;
  readonly maximumReferencePriceDeviationPct: number;
  readonly rejectedApprovalCooldownMs: number;
}

export const DEFAULT_PAPER_RUNTIME_POLICY: PaperRuntimePolicy = Object.freeze({
  timeframe: "1Day",
  indicatorWarmupBars: 3,
  maximumBarCount: 500,
  maximumMarketDataAgeMs: 96 * 60 * 60 * 1_000,
  maximumApprovalAgeMs: 15 * 60 * 1_000,
  maximumReferencePriceDeviationPct: 0.01,
  rejectedApprovalCooldownMs: 24 * 60 * 60 * 1_000,
});

export type PaperRuntimeStatus =
  | "hold"
  | "no_order"
  | "approval_required"
  | "approval_pending"
  | "approval_rejected"
  | "approval_stale"
  | "market_data_stale"
  | "risk_rejected"
  | "submission_ready"
  | "submitted"
  | "broker_rejected"
  | "already_processed"
  | "deployment_inactive"
  | "failed";

export interface PaperOrderStatusEvent {
  readonly id: string;
  readonly orderAuditId: string;
  readonly brokerOrderId: string;
  readonly status: BrokerOrderReceiptStatus;
  readonly observedAt: Date;
  readonly requestId: string | null;
}

export const calculateRequiredMarketBarCount = (
  genome: StrategyGenome,
  policy: PaperRuntimePolicy,
): number => {
  const lookbacks: number[] = [genome.entry.volatility.atrPeriod];
  if (genome.entry.rsi.enabled) lookbacks.push(genome.entry.rsi.period + 1);
  if (genome.entry.movingAverage.enabled)
    lookbacks.push(genome.entry.movingAverage.slowPeriod);
  if (genome.entry.momentum.enabled)
    lookbacks.push(genome.entry.momentum.lookback + 1);
  if (genome.entry.breakout.enabled)
    lookbacks.push(genome.entry.breakout.lookback + 1);
  if (genome.entry.volume.enabled)
    lookbacks.push(genome.entry.volume.lookback + 1);
  const required = Math.max(1, ...lookbacks) + policy.indicatorWarmupBars;
  return Math.min(policy.maximumBarCount, required);
};

export const isMarketDataFresh = (
  latestTimestamp: Date,
  currentTime: Date,
  policy: PaperRuntimePolicy,
): boolean => {
  const ageMs = currentTime.getTime() - latestTimestamp.getTime();
  return (
    Number.isFinite(ageMs) &&
    ageMs >= 0 &&
    ageMs <= policy.maximumMarketDataAgeMs
  );
};

export const calculateReferencePriceDeviationPct = (
  approvedReferencePrice: number,
  currentReferencePrice: number,
): number => {
  if (
    !Number.isFinite(approvedReferencePrice) ||
    approvedReferencePrice <= 0 ||
    !Number.isFinite(currentReferencePrice) ||
    currentReferencePrice <= 0
  ) {
    return Number.POSITIVE_INFINITY;
  }
  return (
    Math.abs(currentReferencePrice - approvedReferencePrice) /
    approvedReferencePrice
  );
};

const transitions: Readonly<
  Record<BrokerOrderReceiptStatus, readonly BrokerOrderReceiptStatus[]>
> = {
  accepted: [
    "accepted",
    "pending",
    "partially_filled",
    "filled",
    "cancelled",
    "rejected",
    "expired",
  ],
  pending: [
    "pending",
    "accepted",
    "partially_filled",
    "filled",
    "cancelled",
    "rejected",
    "expired",
  ],
  partially_filled: ["partially_filled", "filled", "cancelled", "expired"],
  filled: ["filled"],
  cancelled: ["cancelled"],
  rejected: ["rejected"],
  expired: ["expired"],
};

export const isValidBrokerOrderStatusTransition = (
  current: BrokerOrderReceiptStatus,
  next: BrokerOrderReceiptStatus,
): boolean => transitions[current].includes(next);
