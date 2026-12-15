// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from '@/api';
import {
  isRecord,
  isJsonValue,
  readJsonValue,
  readNullableNumber,
  readNullableString,
  readNumber,
  readRecord,
  readString,
  readStringArray,
} from '@/api/validation';
import { decodeStrategyGenome } from '@/features/experiments/api/contracts';
import type { StrategyGenomeTransport } from '@/features/experiments/api/contracts';
import { decodeStrategySummary } from '@/features/evolution/api/contracts';
import type { StrategySummaryResponse } from '@/features/evolution/api/contracts';

export interface PerformanceMetricsResponse {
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

export interface EvaluationEvidenceResponse {
  readonly evaluationMode: 'underlying_signal';
  readonly period: JsonValue;
  readonly metrics: PerformanceMetricsResponse;
  readonly benchmark: {
    readonly totalReturnDecimal: number;
    readonly maximumDrawdownDecimal: number;
  };
  readonly trades: readonly ResearchTradeResponse[];
  readonly riskViolations: JsonValue;
  readonly equityCurve: readonly EquityPointResponse[];
}

export interface ResearchTradeResponse {
  readonly entryTimestamp: string;
  readonly exitTimestamp: string;
  readonly direction: 'long' | 'short';
  readonly entryPrice: number;
  readonly exitPrice: number;
  readonly quantity: number;
  readonly grossPnl: number;
  readonly netPnl: number;
  readonly returnDecimal: number;
  readonly holdingBars: number;
  readonly exitReason: 'stop_loss' | 'take_profit' | 'max_holding' | 'end_of_data';
}

export interface EquityPointResponse {
  readonly timestamp: string;
  readonly equity: number;
}

export interface StrategyDetailResponse extends StrategySummaryResponse {
  readonly genome: StrategyGenomeTransport;
  readonly parentIds: readonly string[];
  readonly eligibilityReasons: readonly string[];
  readonly evaluation: EvaluationEvidenceResponse;
  readonly rawFitness: JsonValue | null;
  readonly normalizedFitness: JsonValue | null;
  readonly qualificationStatus: string | null;
}

export interface QualificationEvidenceResponse {
  readonly id: string;
  readonly runId: string;
  readonly strategyId: string | null;
  readonly status: string;
  readonly candidateValidation: JsonValue | null;
  readonly walkForward: JsonValue | null;
  readonly sealedTest: JsonValue | null;
  readonly regime: JsonValue | null;
  readonly disqualificationReasons: readonly string[];
  readonly evidenceReferences: readonly string[];
}

const nullableJson = (value: unknown, label: string): JsonValue | null => {
  if (value === null) return null;
  if (!isJsonValue(value)) throw new Error(`Expected ${label} to contain JSON evidence.`);
  return value;
};

const decodeMetrics = (value: unknown): PerformanceMetricsResponse => {
  if (!isRecord(value)) throw new Error('Expected performance metrics.');
  return {
    initialCapital: readNumber(value, 'initialCapital'),
    finalEquity: readNumber(value, 'finalEquity'),
    netPnl: readNumber(value, 'netPnl'),
    totalReturnDecimal: readNumber(value, 'totalReturnDecimal'),
    maximumDrawdownDecimal: readNumber(value, 'maximumDrawdownDecimal'),
    tradeCount: readNumber(value, 'tradeCount'),
    winningTrades: readNumber(value, 'winningTrades'),
    losingTrades: readNumber(value, 'losingTrades'),
    winRate: readNumber(value, 'winRate'),
    averageWin: readNumber(value, 'averageWin'),
    averageLoss: readNumber(value, 'averageLoss'),
    expectancyCurrencyPerTrade: readNumber(value, 'expectancyCurrencyPerTrade'),
    grossProfit: readNumber(value, 'grossProfit'),
    grossLoss: readNumber(value, 'grossLoss'),
    profitFactor: readNullableNumber(value, 'profitFactor'),
    averageHoldingBars: readNumber(value, 'averageHoldingBars'),
    exposureDecimal: readNumber(value, 'exposureDecimal'),
    turnover: readNumber(value, 'turnover'),
  };
};

const decodeTrades = (value: unknown): readonly ResearchTradeResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected historical trade evidence.');
  return value.map((item) => {
    const trade = readRecordValue(item, 'trade');
    const direction = readString(trade, 'direction');
    const exitReason = readString(trade, 'exitReason');
    if (direction !== 'long' && direction !== 'short')
      throw new Error('Unsupported trade direction.');
    if (
      exitReason !== 'stop_loss' &&
      exitReason !== 'take_profit' &&
      exitReason !== 'max_holding' &&
      exitReason !== 'end_of_data'
    )
      throw new Error('Unsupported trade exit reason.');
    return {
      entryTimestamp: readString(trade, 'entryTimestamp'),
      exitTimestamp: readString(trade, 'exitTimestamp'),
      direction,
      entryPrice: readNumber(trade, 'entryPrice'),
      exitPrice: readNumber(trade, 'exitPrice'),
      quantity: readNumber(trade, 'quantity'),
      grossPnl: readNumber(trade, 'grossPnl'),
      netPnl: readNumber(trade, 'netPnl'),
      returnDecimal: readNumber(trade, 'returnDecimal'),
      holdingBars: readNumber(trade, 'holdingBars'),
      exitReason,
    };
  });
};

const decodeEquityCurve = (value: unknown): readonly EquityPointResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected historical equity evidence.');
  return value.map((item) => {
    const point = readRecordValue(item, 'equity point');
    return { timestamp: readString(point, 'timestamp'), equity: readNumber(point, 'equity') };
  });
};

const readRecordValue = (value: unknown, label: string): Record<string, unknown> => {
  if (!isRecord(value)) throw new Error(`Expected ${label}.`);
  return value;
};

export const decodeStrategyDetail = (value: unknown): StrategyDetailResponse => {
  if (!isRecord(value)) throw new Error('Expected strategy detail.');
  const summary = decodeStrategySummary(value);
  const evaluation = readRecord(value, 'evaluation');
  const benchmark = readRecord(evaluation, 'benchmark');
  if (readString(evaluation, 'evaluationMode') !== 'underlying_signal')
    throw new Error('Unsupported evaluation mode.');
  return {
    ...summary,
    genome: decodeStrategyGenome(value.genome),
    parentIds: readStringArray(value, 'parentIds'),
    eligibilityReasons: readStringArray(value, 'eligibilityReasons'),
    evaluation: {
      evaluationMode: 'underlying_signal',
      period: readJsonValue(evaluation, 'period'),
      metrics: decodeMetrics(evaluation.metrics),
      benchmark: {
        totalReturnDecimal: readNumber(benchmark, 'totalReturnDecimal'),
        maximumDrawdownDecimal: readNumber(benchmark, 'maximumDrawdownDecimal'),
      },
      trades: evaluation.trades === undefined ? [] : decodeTrades(evaluation.trades),
      riskViolations: readJsonValue(evaluation, 'riskViolations'),
      equityCurve:
        evaluation.equityCurve === undefined ? [] : decodeEquityCurve(evaluation.equityCurve),
    },
    rawFitness: nullableJson(value.rawFitness, 'rawFitness'),
    normalizedFitness: nullableJson(value.normalizedFitness, 'normalizedFitness'),
    qualificationStatus: readNullableString(value, 'qualificationStatus'),
  };
};

export const decodeQualification = (value: unknown): QualificationEvidenceResponse => {
  if (!isRecord(value)) throw new Error('Expected qualification evidence.');
  return {
    id: readString(value, 'id'),
    runId: readString(value, 'runId'),
    strategyId: readNullableString(value, 'strategyId'),
    status: readString(value, 'status'),
    candidateValidation: nullableJson(value.candidateValidation, 'candidateValidation'),
    walkForward: nullableJson(value.walkForward, 'walkForward'),
    sealedTest: nullableJson(value.sealedTest, 'sealedTest'),
    regime: nullableJson(value.regime, 'regime'),
    disqualificationReasons: readStringArray(value, 'disqualificationReasons'),
    evidenceReferences: readStringArray(value, 'evidenceReferences'),
  };
};

export const decodeJsonEvidence = (value: unknown): JsonValue => {
  if (!isJsonValue(value)) throw new Error('Expected structured research evidence.');
  return value;
};
