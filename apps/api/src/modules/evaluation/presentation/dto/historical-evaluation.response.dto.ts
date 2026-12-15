// free signals: https://194-242-56-10.sslip.io/m/gh
import { ApiProperty } from "@nestjs/swagger";
import type { HistoricalEvaluationResult } from "../../domain/historical-evaluation";

export class EvaluationPeriodResponseDto {
  @ApiProperty({ format: "date-time" })
  public startTimestamp!: string;

  @ApiProperty({ format: "date-time" })
  public endTimestamp!: string;

  @ApiProperty()
  public barCount!: number;
}

export class PerformanceMetricsResponseDto {
  @ApiProperty()
  public initialCapital!: number;

  @ApiProperty()
  public finalEquity!: number;

  @ApiProperty()
  public netPnl!: number;

  @ApiProperty({ description: "Decimal return; 0.10 represents 10%." })
  public totalReturnDecimal!: number;

  @ApiProperty({ description: "Decimal drawdown; -0.10 represents -10%." })
  public maximumDrawdownDecimal!: number;

  @ApiProperty()
  public tradeCount!: number;

  @ApiProperty()
  public winningTrades!: number;

  @ApiProperty()
  public losingTrades!: number;

  @ApiProperty()
  public winRate!: number;

  @ApiProperty()
  public averageWin!: number;

  @ApiProperty()
  public averageLoss!: number;

  @ApiProperty({
    description: "Expected net currency P&L per completed trade.",
  })
  public expectancyCurrencyPerTrade!: number;

  @ApiProperty()
  public grossProfit!: number;

  @ApiProperty()
  public grossLoss!: number;

  @ApiProperty({
    nullable: true,
    description: "Null when no losing trades exist.",
  })
  public profitFactor!: number | null;

  @ApiProperty()
  public averageHoldingBars!: number;

  @ApiProperty()
  public exposureDecimal!: number;

  @ApiProperty()
  public turnover!: number;
}

export class BenchmarkMetricsResponseDto {
  @ApiProperty({ description: "Buy-and-hold underlying decimal return." })
  public totalReturnDecimal!: number;

  @ApiProperty({
    description: "Buy-and-hold underlying maximum decimal drawdown.",
  })
  public maximumDrawdownDecimal!: number;
}

export class ResearchTradeResponseDto {
  @ApiProperty({ format: "date-time" })
  public entryTimestamp!: string;

  @ApiProperty({ format: "date-time" })
  public exitTimestamp!: string;

  @ApiProperty({ enum: ["long", "short"] })
  public direction!: "long" | "short";

  @ApiProperty()
  public entryPrice!: number;

  @ApiProperty()
  public exitPrice!: number;

  @ApiProperty()
  public quantity!: number;

  @ApiProperty()
  public grossPnl!: number;

  @ApiProperty()
  public netPnl!: number;

  @ApiProperty({ description: "Net trade return as a decimal." })
  public returnDecimal!: number;

  @ApiProperty()
  public holdingBars!: number;

  @ApiProperty({
    enum: ["stop_loss", "take_profit", "max_holding", "end_of_data"],
  })
  public exitReason!:
    "stop_loss" | "take_profit" | "max_holding" | "end_of_data";
}

export class RiskViolationResponseDto {
  @ApiProperty({
    enum: ["invalid_market_data", "invalid_position_size", "invalid_execution"],
  })
  public code!:
    "invalid_market_data" | "invalid_position_size" | "invalid_execution";

  @ApiProperty()
  public message!: string;
}

export class EquityPointResponseDto {
  @ApiProperty({ format: "date-time" })
  public timestamp!: string;

  @ApiProperty()
  public equity!: number;
}

export class HistoricalEvaluationResponseDto {
  @ApiProperty({ enum: ["underlying_signal"] })
  public evaluationMode!: "underlying_signal";

  @ApiProperty({
    description: "Stable SHA-256 fingerprint of the strategy genome.",
  })
  public genomeFingerprint!: string;

  @ApiProperty({ type: EvaluationPeriodResponseDto })
  public period!: EvaluationPeriodResponseDto;

  @ApiProperty({ type: PerformanceMetricsResponseDto })
  public metrics!: PerformanceMetricsResponseDto;

  @ApiProperty({ type: BenchmarkMetricsResponseDto })
  public benchmark!: BenchmarkMetricsResponseDto;

  @ApiProperty({ type: () => ResearchTradeResponseDto, isArray: true })
  public trades!: ResearchTradeResponseDto[];

  @ApiProperty({ type: () => RiskViolationResponseDto, isArray: true })
  public riskViolations!: RiskViolationResponseDto[];

  @ApiProperty({ type: () => EquityPointResponseDto, isArray: true })
  public equityCurve!: EquityPointResponseDto[];
}

export const toHistoricalEvaluationResponseDto = (
  result: HistoricalEvaluationResult,
): HistoricalEvaluationResponseDto => ({
  evaluationMode: result.evaluationMode,
  genomeFingerprint: result.genomeFingerprint,
  period: {
    startTimestamp: result.period.startTimestamp.toISOString(),
    endTimestamp: result.period.endTimestamp.toISOString(),
    barCount: result.period.barCount,
  },
  metrics: { ...result.metrics },
  benchmark: { ...result.benchmark },
  trades: result.trades.map((trade) => ({
    ...trade,
    entryTimestamp: trade.entryTimestamp.toISOString(),
    exitTimestamp: trade.exitTimestamp.toISOString(),
  })),
  riskViolations: result.riskViolations.map((violation) => ({ ...violation })),
  equityCurve: result.equityCurve.map((point) => ({
    timestamp: point.timestamp.toISOString(),
    equity: point.equity,
  })),
});
