// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  isRecord,
  readArray,
  readBoolean,
  readNullableNumber,
  readNullableString,
  readNumber,
  readString,
} from '@/api/validation';

export interface GenerationSummaryResponse {
  readonly id: string;
  readonly runId: string;
  readonly generationNumber: number;
  readonly populationCount: number;
  readonly eligibleCount: number;
  readonly survivorCount: number;
  readonly eliteCount: number;
  readonly eliminatedCount: number;
  readonly bestStrategyId: string | null;
  readonly bestFitness: number | null;
}

export interface StrategySummaryResponse {
  readonly id: string;
  readonly sourceStrategyReference: string;
  readonly genomeFingerprint: string;
  readonly generationNumber: number;
  readonly origin: string;
  readonly selectionStatus: string;
  readonly eligible: boolean;
  readonly fitness: number | null;
  readonly rank: number | null;
  readonly totalReturnDecimal: number;
  readonly maximumDrawdownDecimal: number;
  readonly tradeCount: number;
}

export interface GenerationListResponse {
  readonly items: readonly GenerationSummaryResponse[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export interface GenerationDetailResponse {
  readonly generation: GenerationSummaryResponse;
  readonly strategies: readonly StrategySummaryResponse[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export const decodeGenerationSummary = (value: unknown): GenerationSummaryResponse => {
  if (!isRecord(value)) throw new Error('Expected generation summary.');
  return {
    id: readString(value, 'id'),
    runId: readString(value, 'runId'),
    generationNumber: readNumber(value, 'generationNumber'),
    populationCount: readNumber(value, 'populationCount'),
    eligibleCount: readNumber(value, 'eligibleCount'),
    survivorCount: readNumber(value, 'survivorCount'),
    eliteCount: readNumber(value, 'eliteCount'),
    eliminatedCount: readNumber(value, 'eliminatedCount'),
    bestStrategyId: readNullableString(value, 'bestStrategyId'),
    bestFitness: readNullableNumber(value, 'bestFitness'),
  };
};

export const decodeStrategySummary = (value: unknown): StrategySummaryResponse => {
  if (!isRecord(value)) throw new Error('Expected strategy summary.');
  return {
    id: readString(value, 'id'),
    sourceStrategyReference: readString(value, 'sourceStrategyReference'),
    genomeFingerprint: readString(value, 'genomeFingerprint'),
    generationNumber: readNumber(value, 'generationNumber'),
    origin: readString(value, 'origin'),
    selectionStatus: readString(value, 'selectionStatus'),
    eligible: readBoolean(value, 'eligible'),
    fitness: readNullableNumber(value, 'fitness'),
    rank: readNullableNumber(value, 'rank'),
    totalReturnDecimal: readNumber(value, 'totalReturnDecimal'),
    maximumDrawdownDecimal: readNumber(value, 'maximumDrawdownDecimal'),
    tradeCount: readNumber(value, 'tradeCount'),
  };
};

export const decodeGenerationList = (value: unknown): GenerationListResponse => {
  if (!isRecord(value)) throw new Error('Expected generation page.');
  return {
    items: readArray(value, 'items').map(decodeGenerationSummary),
    total: readNumber(value, 'total'),
    offset: readNumber(value, 'offset'),
    limit: readNumber(value, 'limit'),
  };
};

export const decodeGenerationDetail = (value: unknown): GenerationDetailResponse => {
  if (!isRecord(value)) throw new Error('Expected generation detail.');
  return {
    generation: decodeGenerationSummary(value.generation),
    strategies: readArray(value, 'strategies').map(decodeStrategySummary),
    total: readNumber(value, 'total'),
    offset: readNumber(value, 'offset'),
    limit: readNumber(value, 'limit'),
  };
};
