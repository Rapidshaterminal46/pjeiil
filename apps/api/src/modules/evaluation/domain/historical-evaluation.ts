// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../strategies/domain/indicators";
import { evaluateStrategySignal } from "../../strategies/domain/signal-evaluator";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";

export type EvaluationMode = "underlying_signal";
export type PositionDirection = "long" | "short";
export type ExitReason =
  "stop_loss" | "take_profit" | "max_holding" | "end_of_data";
export interface HistoricalEvaluationInput {
  readonly genome: StrategyGenome;
  readonly bars: readonly MarketBar[];
  readonly signalContextBars?: readonly MarketBar[];
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
}
export interface ResearchTrade {
  readonly entryTimestamp: Date;
  readonly exitTimestamp: Date;
  readonly direction: PositionDirection;
  readonly entryPrice: number;
  readonly exitPrice: number;
  readonly quantity: number;
  readonly grossPnl: number;
  readonly netPnl: number;
  readonly returnDecimal: number;
  readonly holdingBars: number;
  readonly exitReason: ExitReason;
}
export interface EquityPoint {
  readonly timestamp: Date;
  readonly equity: number;
}
export interface EvaluationPeriod {
  readonly startTimestamp: Date;
  readonly endTimestamp: Date;
  readonly barCount: number;
}
export interface PerformanceMetrics {
  readonly initialCapital: number;
  readonly finalEquity: number;
  readonly netPnl: number;
  readonly totalReturnDecimal: number;
  readonly maximumDrawdownDecimal: number;
  readonly tradeCount: number;
  readonly winningTrades: number;
  readonly losingTrades: number;
  readonly winRate: number;
  readonly averageWin: number;
  readonly averageLoss: number;
  readonly expectancyCurrencyPerTrade: number;
  readonly grossProfit: number;
  readonly grossLoss: number;
  readonly profitFactor: number | null;
  readonly averageHoldingBars: number;
  readonly exposureDecimal: number;
  readonly turnover: number;
}
export interface BenchmarkMetrics {
  readonly totalReturnDecimal: number;
  readonly maximumDrawdownDecimal: number;
}
export interface RiskViolation {
  readonly code:
    "invalid_market_data" | "invalid_position_size" | "invalid_execution";
  readonly message: string;
}
export interface HistoricalEvaluationResult {
  readonly evaluationMode: EvaluationMode;
  readonly genomeFingerprint: string;
  readonly period: EvaluationPeriod;
  readonly trades: readonly ResearchTrade[];
  readonly equityCurve: readonly EquityPoint[];
  readonly metrics: PerformanceMetrics;
  readonly benchmark: BenchmarkMetrics;
  readonly riskViolations: readonly RiskViolation[];
}
interface OpenPosition {
  readonly direction: PositionDirection;
  readonly entryTimestamp: Date;
  readonly entryPrice: number;
  readonly quantity: number;
  readonly entryCost: number;
  readonly openedAtIndex: number;
}
const bpsToDecimal = (basisPoints: number): number => basisPoints / 10_000;
const isBarValid = (bar: MarketBar): boolean =>
  [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite) &&
  bar.high >= bar.low &&
  bar.open >= bar.low &&
  bar.open <= bar.high &&
  bar.close >= bar.low &&
  bar.close <= bar.high &&
  bar.volume >= 0;
const validateInput = (input: HistoricalEvaluationInput): void => {
  if (!Number.isFinite(input.initialCapital) || input.initialCapital <= 0)
    throw new Error("initialCapital must be positive.");
  if (
    ![input.transactionCostBps, input.slippageBps].every(
      (value) => Number.isFinite(value) && value >= 0,
    )
  )
    throw new Error("Costs must be non-negative finite basis points.");
  if (input.bars.length === 0) {
    throw new Error("Historical bars must not be empty.");
  }

  const validateBars = (bars: readonly MarketBar[], label: string): void => {
    bars.forEach((bar, index) => {
      if (!isBarValid(bar)) {
        throw new Error(`${label} contain invalid OHLCV values.`);
      }

      const previous = bars[index - 1];

      if (previous !== undefined && previous.timestamp >= bar.timestamp) {
        throw new Error(`${label} must have strictly increasing timestamps.`);
      }
    });
  };

  validateBars(input.bars, "Historical bars");

  const signalContextBars = input.signalContextBars ?? [];

  validateBars(signalContextBars, "Signal context bars");

  const lastContextBar = signalContextBars.at(-1);

  const firstEvaluationBar = input.bars[0];

  if (
    lastContextBar !== undefined &&
    firstEvaluationBar !== undefined &&
    lastContextBar.timestamp >= firstEvaluationBar.timestamp
  ) {
    throw new Error(
      "Signal context bars must end before the evaluation period begins.",
    );
  }
};
const executionPrice = (
  price: number,
  direction: PositionDirection,
  isEntry: boolean,
  slippageRate: number,
): number => {
  const adverse = direction === "long" ? 1 : -1;
  const factor = isEntry
    ? 1 + adverse * slippageRate
    : 1 - adverse * slippageRate;
  return price * factor;
};
const grossPnl = (position: OpenPosition, price: number): number =>
  position.quantity *
  (position.direction === "long"
    ? price - position.entryPrice
    : position.entryPrice - price);
const positionEquity = (
  cash: number,
  position: OpenPosition | undefined,
  price: number,
): number => {
  if (position === undefined) return cash;
  return position.direction === "long"
    ? cash + position.quantity * price
    : cash + grossPnl(position, price);
};
export const calculateMaximumDrawdown = (
  curve: readonly EquityPoint[],
): number => {
  let peak = curve[0]?.equity ?? 0;
  let result = 0;
  for (const point of curve) {
    peak = Math.max(peak, point.equity);
    if (peak > 0) result = Math.min(result, (point.equity - peak) / peak);
  }
  return result;
};
const benchmark = (
  bars: readonly MarketBar[],
  initialCapital: number,
): BenchmarkMetrics => {
  const firstClose = bars[0]?.close;
  const lastClose = bars.at(-1)?.close;
  if (firstClose === undefined || lastClose === undefined)
    return { totalReturnDecimal: 0, maximumDrawdownDecimal: 0 };
  return {
    totalReturnDecimal: lastClose / firstClose - 1,
    maximumDrawdownDecimal: calculateMaximumDrawdown(
      bars.map((bar) => ({
        timestamp: bar.timestamp,
        equity: initialCapital * (bar.close / firstClose),
      })),
    ),
  };
};

export const calculatePerformanceMetrics = (
  initialCapital: number,
  finalEquity: number,
  trades: readonly ResearchTrade[],
  equityCurve: readonly EquityPoint[],
  barCount: number,
  turnover: number,
): PerformanceMetrics => {
  const wins = trades.filter((trade) => trade.netPnl > 0);
  const losses = trades.filter((trade) => trade.netPnl < 0);
  const grossProfit = wins.reduce((sum, trade) => sum + trade.netPnl, 0);
  const grossLoss = losses.reduce((sum, trade) => sum + trade.netPnl, 0);
  const totalHoldingBars = trades.reduce(
    (sum, trade) => sum + trade.holdingBars,
    0,
  );
  const tradeCount = trades.length;

  return {
    initialCapital,
    finalEquity,
    netPnl: finalEquity - initialCapital,
    totalReturnDecimal: finalEquity / initialCapital - 1,
    maximumDrawdownDecimal: calculateMaximumDrawdown(equityCurve),
    tradeCount,
    winningTrades: wins.length,
    losingTrades: losses.length,
    winRate: tradeCount === 0 ? 0 : wins.length / tradeCount,
    averageWin: wins.length === 0 ? 0 : grossProfit / wins.length,
    averageLoss: losses.length === 0 ? 0 : grossLoss / losses.length,
    expectancyCurrencyPerTrade:
      tradeCount === 0 ? 0 : (grossProfit + grossLoss) / tradeCount,
    grossProfit,
    grossLoss,
    profitFactor:
      losses.length === 0 ? null : grossProfit / Math.abs(grossLoss),
    averageHoldingBars: tradeCount === 0 ? 0 : totalHoldingBars / tradeCount,
    exposureDecimal: barCount === 0 ? 0 : totalHoldingBars / barCount,
    turnover,
  };
};

export const runUnderlyingSignalBacktest = (
  input: HistoricalEvaluationInput,
): HistoricalEvaluationResult => {
  validateInput(input);
  const firstBar = input.bars[0];
  if (firstBar === undefined)
    throw new Error("Historical bars must not be empty.");
  const transactionCostRate = bpsToDecimal(input.transactionCostBps);
  const slippageRate = bpsToDecimal(input.slippageBps);
  let cash = input.initialCapital;
  let position: OpenPosition | undefined;
  let pendingDirection: PositionDirection | undefined;
  let heldBars = 0;
  let turnover = 0;
  const trades: ResearchTrade[] = [];
  const equityCurve: EquityPoint[] = [];
  const riskViolations: RiskViolation[] = [];
  const close = (
    bar: MarketBar,
    reason: ExitReason,
    referencePrice: number,
  ): void => {
    if (position === undefined) return;
    const exitPrice = executionPrice(
      referencePrice,
      position.direction,
      false,
      slippageRate,
    );
    const realizedGrossPnl = grossPnl(position, exitPrice);
    const exitCost = position.quantity * exitPrice * transactionCostRate;
    if (position.direction === "long")
      cash += position.quantity * exitPrice - exitCost;
    else cash += realizedGrossPnl - exitCost;
    const netPnl = realizedGrossPnl - position.entryCost - exitCost;
    trades.push({
      entryTimestamp: position.entryTimestamp,
      exitTimestamp: bar.timestamp,
      direction: position.direction,
      entryPrice: position.entryPrice,
      exitPrice,
      quantity: position.quantity,
      grossPnl: realizedGrossPnl,
      netPnl,
      returnDecimal: netPnl / (position.quantity * position.entryPrice),
      holdingBars: heldBars,
      exitReason: reason,
    });
    turnover += position.quantity * exitPrice;
    position = undefined;
    heldBars = 0;
  };
  for (let index = 0; index < input.bars.length; index += 1) {
    const bar = input.bars[index];
    if (bar === undefined) continue;
    if (position === undefined && pendingDirection !== undefined) {
      const entryPrice = executionPrice(
        bar.open,
        pendingDirection,
        true,
        slippageRate,
      );
      const notional = cash * (input.genome.risk.maxCapitalPct / 100);
      const quantity = notional / entryPrice;
      const entryCost = notional * transactionCostRate;
      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        notional + entryCost > cash
      )
        riskViolations.push({
          code: "invalid_position_size",
          message: "Position sizing exceeded available research cash.",
        });
      else {
        if (pendingDirection === "long") cash -= notional + entryCost;
        else cash -= entryCost;
        position = {
          direction: pendingDirection,
          entryTimestamp: bar.timestamp,
          entryPrice,
          quantity,
          entryCost,
          openedAtIndex: index,
        };
        turnover += notional;
      }
      pendingDirection = undefined;
    }
    if (position !== undefined) {
      heldBars += 1;
      const stop =
        position.direction === "long"
          ? position.entryPrice * (1 - input.genome.risk.stopLossPct / 100)
          : position.entryPrice * (1 + input.genome.risk.stopLossPct / 100);
      const target =
        position.direction === "long"
          ? position.entryPrice * (1 + input.genome.risk.takeProfitPct / 100)
          : position.entryPrice * (1 - input.genome.risk.takeProfitPct / 100);
      const stopHit =
        position.direction === "long" ? bar.low <= stop : bar.high >= stop;
      const targetHit =
        position.direction === "long" ? bar.high >= target : bar.low <= target;
      if (stopHit) close(bar, "stop_loss", stop);
      else if (targetHit) close(bar, "take_profit", target);
      else if (heldBars >= input.genome.exit.maxHoldingDays)
        close(bar, "max_holding", bar.close);
    }
    equityCurve.push({
      timestamp: bar.timestamp,
      equity: positionEquity(cash, position, bar.close),
    });
    if (index < input.bars.length - 1 && position === undefined) {
      const signal = evaluateStrategySignal(input.genome, [
        ...(input.signalContextBars ?? []),
        ...input.bars.slice(0, index + 1),
      ]).signal;
      pendingDirection =
        signal === "enter_long"
          ? "long"
          : signal === "enter_short"
            ? "short"
            : undefined;
    }
  }
  const lastBar = input.bars.at(-1);
  if (position !== undefined && lastBar !== undefined)
    close(lastBar, "end_of_data", lastBar.close);
  if (lastBar !== undefined)
    equityCurve[equityCurve.length - 1] = {
      timestamp: lastBar.timestamp,
      equity: cash,
    };
  return {
    evaluationMode: "underlying_signal",
    genomeFingerprint: calculateGenomeFingerprint(input.genome),
    period: {
      startTimestamp: firstBar.timestamp,
      endTimestamp: lastBar?.timestamp ?? firstBar.timestamp,
      barCount: input.bars.length,
    },
    trades,
    equityCurve,
    riskViolations,
    metrics: calculatePerformanceMetrics(
      input.initialCapital,
      cash,
      trades,
      equityCurve,
      input.bars.length,
      turnover,
    ),
    benchmark: benchmark(input.bars, input.initialCapital),
  };
};
