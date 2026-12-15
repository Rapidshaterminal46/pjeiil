// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from '@/api';
import {
  isJsonValue,
  isRecord,
  readArray,
  readNullableNumber,
  readNullableString,
  readNumber,
  readString,
} from '@/api/validation';
import { decodeStrategySummary } from '@/features/evolution/api/contracts';
import type { StrategySummaryResponse } from '@/features/evolution/api/contracts';

export interface LineageEdgeResponse {
  readonly id: string;
  readonly runId: string;
  readonly childStrategyId: string;
  readonly parentAId: string | null;
  readonly parentBId: string | null;
  readonly crossover: JsonValue | null;
  readonly mutations: JsonValue;
  readonly originGeneration: number | null;
  readonly targetGeneration: number;
}

export interface LineageGraphResponse {
  readonly nodes: readonly StrategySummaryResponse[];
  readonly edges: readonly LineageEdgeResponse[];
}

const nullableJson = (value: unknown): JsonValue | null => {
  if (value === null) return null;
  if (!isJsonValue(value)) throw new Error('Expected lineage JSON evidence.');
  return value;
};

const decodeLineageEdge = (value: unknown): LineageEdgeResponse => {
  if (!isRecord(value)) throw new Error('Expected lineage edge.');
  const mutations = value.mutations;
  if (!isJsonValue(mutations)) throw new Error('Expected mutation evidence.');
  return {
    id: readString(value, 'id'),
    runId: readString(value, 'runId'),
    childStrategyId: readString(value, 'childStrategyId'),
    parentAId: readNullableString(value, 'parentAId'),
    parentBId: readNullableString(value, 'parentBId'),
    crossover: nullableJson(value.crossover),
    mutations,
    originGeneration: readNullableNumber(value, 'originGeneration'),
    targetGeneration: readNumber(value, 'targetGeneration'),
  };
};

export const decodeLineageGraph = (value: unknown): LineageGraphResponse => {
  if (!isRecord(value)) throw new Error('Expected lineage graph.');
  return {
    nodes: readArray(value, 'nodes').map(decodeStrategySummary),
    edges: readArray(value, 'edges').map(decodeLineageEdge),
  };
};
