// free signals: https://194-242-56-10.sslip.io/m/gh
import { createHash } from "node:crypto";
import type { MarketBar } from "../../strategies/domain/indicators";
import {
  evaluateStrategySignal,
  type SignalEvaluation,
} from "../../strategies/domain/signal-evaluator";
import type { PaperDeployment } from "./paper-deployment";
import { ExecutionValidationError } from "./execution-errors";

export type TradingDecisionAction = "enter_long" | "exit_long" | "hold";

export interface TradingDecision {
  readonly deploymentId: string;
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly action: TradingDecisionAction;
  readonly marketTimestamp: Date;
  readonly referencePrice: number;
  readonly signalEvidence: SignalEvaluation;
  readonly decisionFingerprint: string;
}

const decisionAction = (
  signal: SignalEvaluation["signal"],
): TradingDecisionAction =>
  signal === "enter_long"
    ? "enter_long"
    : signal === "enter_short"
      ? "exit_long"
      : "hold";

const validateBars = (bars: readonly MarketBar[]): void => {
  let previousTimestamp = Number.NEGATIVE_INFINITY;
  for (const bar of bars) {
    const timestamp = bar.timestamp.getTime();
    if (
      !Number.isFinite(timestamp) ||
      timestamp <= previousTimestamp ||
      ![bar.open, bar.high, bar.low, bar.close, bar.volume].every(
        Number.isFinite,
      ) ||
      bar.close <= 0
    ) {
      throw new ExecutionValidationError(
        "Market bars must be finite, positive-priced, and chronological.",
      );
    }
    previousTimestamp = timestamp;
  }
};

export const createTradingDecision = (
  deployment: PaperDeployment,
  bars: readonly MarketBar[],
  currentTime: Date,
): TradingDecision => {
  if (bars.length === 0 || !Number.isFinite(currentTime.getTime())) {
    throw new ExecutionValidationError(
      "Current paper market data is required.",
    );
  }
  validateBars(bars);
  const lastBar = bars.at(-1);
  if (
    lastBar === undefined ||
    lastBar.timestamp.getTime() > currentTime.getTime()
  ) {
    throw new ExecutionValidationError("Future market bars are not allowed.");
  }
  const signalEvidence = evaluateStrategySignal(
    deployment.strategyGenome,
    bars,
  );
  const action = decisionAction(signalEvidence.signal);
  const canonicalPayload = JSON.stringify({
    deploymentId: deployment.id,
    genomeFingerprint: deployment.genomeFingerprint,
    symbol: deployment.symbol,
    action,
    referencePrice: lastBar.close,
    marketTimestamp: lastBar.timestamp.toISOString(),
    bars: bars.map(({ timestamp, open, high, low, close, volume }) => ({
      timestamp: timestamp.toISOString(),
      open,
      high,
      low,
      close,
      volume,
    })),
    signalEvidence,
  });
  return {
    deploymentId: deployment.id,
    strategyId: deployment.strategyId,
    genomeFingerprint: deployment.genomeFingerprint,
    symbol: deployment.symbol,
    action,
    marketTimestamp: new Date(lastBar.timestamp),
    referencePrice: lastBar.close,
    signalEvidence,
    decisionFingerprint: createHash("sha256")
      .update(canonicalPayload)
      .digest("hex"),
  };
};
