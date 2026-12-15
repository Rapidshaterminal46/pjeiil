// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  calculateMaximumDrawdown,
  calculatePerformanceMetrics,
  runUnderlyingSignalBacktest,
  type EquityPoint,
  type HistoricalEvaluationInput,
  type ResearchTrade,
} from "../../src/modules/evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type {
  RiskGenome,
  StrategyDirection,
  StrategyGenome,
} from "../../src/modules/strategies/domain/strategy-genome";

const initialCapital = 100_000;
const day = (index: number): Date => new Date(Date.UTC(2026, 0, index + 1));
const bar = (
  index: number,
  open: number,
  high: number,
  low: number,
  close: number,
  volume = 1_000,
): MarketBar => ({ timestamp: day(index), open, high, low, close, volume });

const createGenome = (
  direction: StrategyDirection = "bullish",
  riskOverrides: Partial<RiskGenome> = {},
  maxHoldingDays = 90,
  isBreakoutEnabled = true,
): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction },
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
    breakout: { enabled: isBreakoutEnabled, lookback: 2 },
    volume: { enabled: false, lookback: 5, minimumMultiplier: 1 },
    volatility: { atrPeriod: 5 },
  },
  option: {
    structure: direction === "bearish" ? "long_put" : "long_call",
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
    ...riskOverrides,
  },
  exit: { maxHoldingDays, exitDte: 1 },
});

const bullishSetup = (
  entryBar: MarketBar,
  trailingBars: readonly MarketBar[] = [],
): readonly MarketBar[] => [
  bar(0, 100, 101, 99, 100),
  bar(1, 100, 102, 99, 101),
  bar(2, 101, 105, 100, 104),
  entryBar,
  ...trailingBars,
];

const bearishSetup = (entryBar: MarketBar): readonly MarketBar[] => [
  bar(0, 100, 102, 99, 100),
  bar(1, 100, 101, 98, 99),
  bar(2, 99, 100, 95, 96),
  entryBar,
];

const evaluate = (
  bars: readonly MarketBar[],
  genome = createGenome(),
  transactionCostBps = 0,
  slippageBps = 0,
) =>
  runUnderlyingSignalBacktest({
    genome,
    bars,
    initialCapital,
    transactionCostBps,
    slippageBps,
  });

describe("underlying signal historical evaluation", () => {
  it("calculates a profitable long trade", () => {
    const result = evaluate(bullishSetup(bar(3, 100, 111, 99, 110)));
    expect(result.trades).toHaveLength(1);
    expect(result.trades[0]?.direction).toBe("long");
    expect(result.trades[0]?.grossPnl).toBeCloseTo(1_000);
    expect(result.metrics.finalEquity).toBeCloseTo(101_000);
    expect(result.metrics.totalReturnDecimal).toBeCloseTo(0.01);
  });

  it("calculates a losing long trade and drawdown", () => {
    const result = evaluate(bullishSetup(bar(3, 100, 101, 89, 90)));
    expect(result.trades[0]?.netPnl).toBeCloseTo(-1_000);
    expect(result.metrics.finalEquity).toBeCloseTo(99_000);
    expect(result.metrics.maximumDrawdownDecimal).toBeCloseTo(-0.01);
  });

  it("calculates a profitable synthetic short trade", () => {
    const result = evaluate(
      bearishSetup(bar(3, 100, 101, 89, 90)),
      createGenome("bearish"),
    );
    expect(result.trades[0]?.direction).toBe("short");
    expect(result.trades[0]?.netPnl).toBeCloseTo(1_000);
    expect(result.metrics.finalEquity).toBeCloseTo(101_000);
  });

  it("calculates a losing synthetic short trade", () => {
    const result = evaluate(
      bearishSetup(bar(3, 100, 111, 99, 110)),
      createGenome("bearish"),
    );
    expect(result.trades[0]?.netPnl).toBeCloseTo(-1_000);
    expect(result.metrics.finalEquity).toBeCloseTo(99_000);
  });

  it("returns stable finite zero-trade metrics when no rule signals", () => {
    const result = evaluate(
      bullishSetup(bar(3, 100, 101, 99, 100)),
      createGenome("bullish", {}, 90, false),
    );
    expect(result.trades).toHaveLength(0);
    expect(result.metrics.finalEquity).toBe(initialCapital);
    expect(result.metrics.totalReturnDecimal).toBe(0);
    expect(result.metrics.profitFactor).toBeNull();
    Object.values(result.metrics)
      .filter((value): value is number => typeof value === "number")
      .forEach((value) => expect(Number.isFinite(value)).toBe(true));
  });

  it("applies entry and exit transaction costs", () => {
    const bars = bullishSetup(bar(3, 100, 111, 99, 110));
    const free = evaluate(bars);
    const costed = evaluate(bars, createGenome(), 10);
    expect(costed.metrics.finalEquity).toBeLessThan(free.metrics.finalEquity);
    expect(costed.trades[0]?.netPnl).toBeCloseTo(979);
  });

  it("applies adverse slippage to entry and exit", () => {
    const bars = bullishSetup(bar(3, 100, 111, 99, 110));
    const free = evaluate(bars);
    const slipped = evaluate(bars, createGenome(), 0, 100);
    expect(slipped.trades[0]?.entryPrice).toBeCloseTo(101);
    expect(slipped.trades[0]?.exitPrice).toBeCloseTo(108.9);
    expect(slipped.metrics.finalEquity).toBeLessThan(free.metrics.finalEquity);
  });

  it("executes a close-derived breakout only at the next bar open", () => {
    const result = evaluate(bullishSetup(bar(3, 123, 124, 122, 123)));
    expect(result.trades[0]?.entryTimestamp).toEqual(day(3));
    expect(result.trades[0]?.entryPrice).toBe(123);
    expect(result.trades[0]?.entryTimestamp).not.toEqual(day(2));
  });

  it("does not look ahead to a breakout bar execution price", () => {
    const result = evaluate(bullishSetup(bar(3, 80, 81, 79, 80)));
    expect(result.trades[0]?.entryPrice).toBe(80);
    expect(result.trades[0]?.entryPrice).not.toBe(104);
  });

  it("uses a long stop loss", () => {
    const genome = createGenome("bullish", { stopLossPct: 5 });
    const result = evaluate(bullishSetup(bar(3, 100, 102, 94, 100)), genome);
    expect(result.trades[0]?.exitReason).toBe("stop_loss");
    expect(result.trades[0]?.exitPrice).toBeCloseTo(95);
  });

  it("uses a long take profit", () => {
    const genome = createGenome("bullish", { takeProfitPct: 5 });
    const result = evaluate(bullishSetup(bar(3, 100, 106, 99, 100)), genome);
    expect(result.trades[0]?.exitReason).toBe("take_profit");
    expect(result.trades[0]?.exitPrice).toBeCloseTo(105);
  });

  it("uses stop first when stop and target are touched in one bar", () => {
    const genome = createGenome("bullish", {
      stopLossPct: 5,
      takeProfitPct: 5,
    });
    const result = evaluate(bullishSetup(bar(3, 100, 106, 94, 100)), genome);
    expect(result.trades[0]?.exitReason).toBe("stop_loss");
    expect(result.trades[0]?.netPnl).toBeLessThan(0);
  });

  it("counts the entry bar once and exits on the exact max-holding bar", () => {
    const bars = bullishSetup(bar(3, 100, 102, 99, 101), [
      bar(4, 101, 102, 100, 101),
      bar(5, 101, 102, 100, 101),
    ]);
    const result = evaluate(bars, createGenome("bullish", {}, 2));
    expect(result.trades[0]?.exitReason).toBe("max_holding");
    expect(result.trades[0]?.holdingBars).toBe(2);
    expect(result.trades[0]?.exitTimestamp).toEqual(day(4));
  });

  it("forces an open position closed at end of data", () => {
    const result = evaluate(bullishSetup(bar(3, 100, 104, 99, 103)));
    expect(result.trades[0]?.exitReason).toBe("end_of_data");
    expect(result.trades[0]?.exitTimestamp).toEqual(day(3));
  });

  it("keeps open long equity equal to cash plus market value", () => {
    const bars = bullishSetup(bar(3, 100, 100, 100, 100), [
      bar(4, 100, 100, 100, 100),
    ]);
    const result = evaluate(bars);
    expect(result.equityCurve[3]?.equity).toBeCloseTo(initialCapital);
    expect(result.equityCurve[3]?.equity).not.toBeCloseTo(90_000);
  });

  it("keeps synthetic short equity unchanged when price is unchanged", () => {
    const bars = bearishSetup(bar(3, 100, 100, 100, 100));
    const result = evaluate(bars, createGenome("bearish"));
    expect(result.metrics.finalEquity).toBeCloseTo(initialCapital);
  });

  it("reconciles final equity with completed trade net P&L", () => {
    const result = evaluate(
      bullishSetup(bar(3, 100, 111, 99, 110)),
      createGenome(),
      10,
      5,
    );
    const summedNetPnl = result.trades.reduce(
      (sum, trade) => sum + trade.netPnl,
      0,
    );
    expect(result.metrics.finalEquity).toBeCloseTo(
      initialCapital + summedNetPnl,
      8,
    );
  });

  it("calculates exact maximum drawdown from mark-to-market equity", () => {
    const curve: readonly EquityPoint[] = [100, 110, 105, 90, 120].map(
      (equity, index) => ({ timestamp: day(index), equity }),
    );
    expect(calculateMaximumDrawdown(curve)).toBeCloseTo((90 - 110) / 110, 12);
  });

  it("calculates expectancy and profit factor from known trade P&L", () => {
    const pnl = [100, 50, -40, -10];
    const trades: readonly ResearchTrade[] = pnl.map((netPnl, index) => ({
      entryTimestamp: day(index),
      exitTimestamp: day(index + 1),
      direction: "long",
      entryPrice: 100,
      exitPrice: 100,
      quantity: 1,
      grossPnl: netPnl,
      netPnl,
      returnDecimal: netPnl / 100,
      holdingBars: 1,
      exitReason: "end_of_data",
    }));
    const metrics = calculatePerformanceMetrics(
      1_000,
      1_100,
      trades,
      [
        { timestamp: day(0), equity: 1_000 },
        { timestamp: day(1), equity: 1_100 },
      ],
      4,
      800,
    );
    expect(metrics.winRate).toBe(0.5);
    expect(metrics.averageWin).toBe(75);
    expect(metrics.averageLoss).toBe(-25);
    expect(metrics.expectancyCurrencyPerTrade).toBe(25);
    expect(metrics.profitFactor).toBe(3);
  });

  it("uses null profit factor when there are no losing trades", () => {
    const result = evaluate(bullishSetup(bar(3, 100, 111, 99, 110)));
    expect(result.metrics.profitFactor).toBeNull();
  });

  it("rejects malformed OHLCV bars", () => {
    expect(() => evaluate([bar(0, 100, 90, 95, 100)])).toThrow("invalid OHLCV");
  });

  it("rejects duplicate timestamps", () => {
    const bars = [bar(0, 100, 101, 99, 100), bar(0, 100, 101, 99, 100)];
    expect(() => evaluate(bars)).toThrow("strictly increasing timestamps");
  });

  it("rejects non-chronological timestamps", () => {
    const bars = [bar(1, 100, 101, 99, 100), bar(0, 100, 101, 99, 100)];
    expect(() => evaluate(bars)).toThrow("strictly increasing timestamps");
  });

  it("is deterministic for identical inputs", () => {
    const input: HistoricalEvaluationInput = {
      genome: createGenome(),
      bars: bullishSetup(bar(3, 100, 111, 99, 110)),
      initialCapital,
      transactionCostBps: 10,
      slippageBps: 5,
    };
    expect(runUnderlyingSignalBacktest(input)).toEqual(
      runUnderlyingSignalBacktest(input),
    );
  });
  it("uses prior context for indicators without trading inside the context period", () => {
    const contextBars = [bar(0, 100, 101, 99, 100), bar(1, 100, 102, 99, 101)];

    const evaluationBars = [
      bar(2, 101, 110, 100, 109),
      bar(3, 109, 112, 108, 111),
    ];

    const result = runUnderlyingSignalBacktest({
      genome: createGenome(),
      bars: evaluationBars,
      signalContextBars: contextBars,
      initialCapital,
      transactionCostBps: 0,
      slippageBps: 0,
    });

    expect(result.period.barCount).toBe(2);

    expect(result.period.startTimestamp).toEqual(evaluationBars[0]?.timestamp);

    expect(result.trades).toHaveLength(1);

    expect(result.trades[0]?.entryTimestamp).toEqual(
      evaluationBars[1]?.timestamp,
    );
  });
});
