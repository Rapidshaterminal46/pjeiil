// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { HistoricalEvaluationInput } from "../../src/modules/evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";

const fixtureDate = (index: number): Date =>
  new Date(Date.UTC(2026, 0, index + 1));

const createBar = (
  index: number,
  open: number,
  high: number,
  low: number,
  close: number,
): MarketBar => ({
  timestamp: fixtureDate(index),
  open,
  high,
  low,
  close,
  volume: 1_000,
});

export const createEvaluationGenome = (): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction: "bullish" },
  regime: { trend: "any", volatility: "any" },
  entry: {
    rsi: { enabled: false, period: 14, min: 30, max: 70 },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: { enabled: false, lookback: 2, minimumReturnPct: 1 },
    breakout: { enabled: true, lookback: 2 },
    volume: { enabled: false, lookback: 5, minimumMultiplier: 1 },
    volatility: { atrPeriod: 14 },
  },
  option: {
    structure: "long_call",
    minDte: 7,
    maxDte: 30,
    targetDelta: 0.5,
    maxBidAskSpreadPct: 5,
  },
  risk: {
    maxCapitalPct: 10,
    maxLossPct: 10,
    stopLossPct: 80,
    takeProfitPct: 300,
    maxOpenPositions: 1,
  },
  exit: { maxHoldingDays: 30, exitDte: 1 },
});

export const createEvaluationInput = (): HistoricalEvaluationInput => ({
  genome: createEvaluationGenome(),
  bars: [
    createBar(0, 100, 101, 99, 100),
    createBar(1, 100, 102, 99, 101),
    createBar(2, 101, 105, 100, 104),
    createBar(3, 100, 111, 99, 110),
  ],
  initialCapital: 100_000,
  transactionCostBps: 0,
  slippageBps: 0,
});

export const createEvaluationRequestPayload = () => {
  const input = createEvaluationInput();
  return {
    ...input,
    bars: input.bars.map((bar) => ({
      ...bar,
      timestamp: bar.timestamp.toISOString(),
    })),
  };
};
