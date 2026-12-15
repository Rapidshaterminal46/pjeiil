// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { evaluateStrategySignal } from "../../src/modules/strategies/domain/signal-evaluator";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";

const day = (index: number): Date => new Date(Date.UTC(2026, 0, index + 1));

const bar = (index: number, close: number): MarketBar => ({
  timestamp: day(index),
  open: close,
  high: close + 1,
  low: close - 1,
  close,
  volume: 1_000,
});

const baseGenome = (): StrategyGenome => ({
  schemaVersion: 1,

  underlying: "SPY",

  thesis: {
    family: "mean_reversion",
    direction: "bullish",
  },

  regime: {
    trend: "any",
    volatility: "any",
  },

  entry: {
    rsi: {
      enabled: true,
      period: 2,
      min: 30,
      max: 70,
    },

    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 5,
      slowPeriod: 20,
    },

    momentum: {
      enabled: false,
      lookback: 2,
      minimumReturnPct: 1,
    },

    breakout: {
      enabled: false,
      lookback: 2,
    },

    volume: {
      enabled: false,
      lookback: 5,
      minimumMultiplier: 1,
    },

    volatility: {
      atrPeriod: 2,
    },
  },

  option: {
    structure: "long_call",
    minDte: 7,
    maxDte: 30,
    targetDelta: 0.5,
    maxBidAskSpreadPct: 5,
  },

  risk: {
    maxCapitalPct: 3,
    maxLossPct: 3,
    stopLossPct: 20,
    takeProfitPct: 35,
    maxOpenPositions: 1,
  },

  exit: {
    maxHoldingDays: 10,
    exitDte: 1,
  },
});

describe("strategy signal evaluator", () => {
  it("uses an RSI extreme instead of the generic RSI range for mean reversion", () => {
    const result = evaluateStrategySignal(baseGenome(), [
      bar(0, 100),
      bar(1, 95),
      bar(2, 90),
    ]);

    expect(result.signal).toBe("enter_long");

    expect(result.conditions.map((item) => item.name)).toEqual([
      "mean_reversion_rsi_extreme",
    ]);

    expect(result.conditions[0]?.passed).toBe(true);
  });

  it("requires a configured ATR threshold for volatility expansion", () => {
    const base = baseGenome();

    const genome: StrategyGenome = {
      ...base,

      thesis: {
        family: "volatility_expansion",
        direction: "bullish",
      },

      entry: {
        ...base.entry,

        rsi: {
          ...base.entry.rsi,
          enabled: false,
        },
      },
    };

    const result = evaluateStrategySignal(genome, [
      bar(0, 100),
      bar(1, 102),
      bar(2, 104),
    ]);

    expect(result.signal).toBe("hold");

    expect(result.conditions).toHaveLength(1);
    expect(result.conditions[0]).toMatchObject({
      name: "volatility_expansion",
      required: undefined,
      passed: false,
    });
    expect(typeof result.conditions[0]?.actual).toBe("number");
  });
});
