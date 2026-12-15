// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from '@/api';
import {
  isJsonValue,
  isRecord,
  readArray,
  readBoolean,
  readNullableString,
  readNumber,
  readString,
} from '@/api/validation';
import { decodeStrategyGenome } from '@/features/experiments/api/contracts';
import type { StrategyGenomeTransport } from '@/features/experiments/api/contracts';

export interface PaperBrokerStatusResponse {
  readonly provider: 'alpaca_paper';
  readonly enabled: boolean;
  readonly connected: boolean;
  readonly accountStatus: string | null;
  readonly checkedAt: string;
}
export interface PaperAccountResponse {
  readonly accountMode: 'paper';
  readonly equity: number;
  readonly buyingPower: number;
  readonly currentDailyPnl: number;
  readonly totalExposure: number;
  readonly openPositionCount: number;
  readonly timestamp: string;
}
export interface PaperPositionResponse {
  readonly symbol: string;
  readonly quantity: number;
  readonly marketValue: number;
  readonly averageEntryPrice?: number;
  readonly currentPrice?: number;
  readonly unrealizedPnl?: number;
  readonly unrealizedPnlPct?: number;
}
export interface PaperDeploymentResponse {
  readonly id: string;
  readonly environment: 'paper';
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly symbol: string;
  readonly status: string;
  readonly qualificationReference: string;
  readonly qualificationStatus: string;
  readonly strategyGenome: StrategyGenomeTransport;
  readonly createdAt: string;
  readonly activatedAt: string | null;
  readonly stoppedAt: string | null;
}
export interface PaperDeploymentAuditsResponse {
  readonly decisions: readonly JsonValue[];
  readonly orders: readonly JsonValue[];
  readonly orderStatusEvents: readonly JsonValue[];
}
export interface PaperRuntimeResponse {
  readonly status: string;
  readonly errorCode: string | null;
  readonly deploymentId: string;
  readonly decision: JsonValue | null;
  readonly orderIntentFingerprint: string | null;
  readonly approvalRequestId: string | null;
  readonly orderAuditId: string | null;
  readonly riskStatus: string | null;
  readonly brokerReceipt: JsonValue | null;
}
export interface PaperReconciliationResponse {
  readonly status: string;
  readonly errorCode: string | null;
  readonly orderAudit: JsonValue | null;
}

export type PaperBrokerOrderStatus =
  'accepted' | 'pending' | 'partially_filled' | 'filled' | 'cancelled' | 'rejected' | 'expired';

export interface PaperBrokerOrderResponse {
  readonly brokerOrderId: string;
  readonly clientOrderId: string;
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly quantity: number;
  readonly filledQuantity: number;
  readonly orderType: string;
  readonly timeInForce: string;
  readonly status: PaperBrokerOrderStatus;
  readonly submittedAt: string;
  readonly filledAt: string | null;
  readonly averageFillPrice: number | null;
}

export interface PaperBrokerFillResponse {
  readonly activityId: string;
  readonly brokerOrderId: string;
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly quantity: number;
  readonly cumulativeQuantity: number;
  readonly remainingQuantity: number;
  readonly price: number;
  readonly transactionTime: string;
}

export interface PaperBrokerActivityResponse {
  readonly orders: readonly PaperBrokerOrderResponse[];
  readonly fills: readonly PaperBrokerFillResponse[];
  readonly observedAt: string;
}

const nullableJson = (value: unknown): JsonValue | null => {
  if (value === null) return null;
  if (!isJsonValue(value)) throw new Error('Expected paper JSON evidence.');
  return value;
};
export const decodeBrokerStatus = (value: unknown): PaperBrokerStatusResponse => {
  if (!isRecord(value)) throw new Error('Expected paper broker status.');
  if (readString(value, 'provider') !== 'alpaca_paper')
    throw new Error('Unsupported paper provider.');
  return {
    provider: 'alpaca_paper',
    enabled: readBoolean(value, 'enabled'),
    connected: readBoolean(value, 'connected'),
    accountStatus: readNullableString(value, 'accountStatus'),
    checkedAt: readString(value, 'checkedAt'),
  };
};
export const decodePaperAccount = (value: unknown): PaperAccountResponse => {
  if (!isRecord(value)) throw new Error('Expected paper account.');
  if (readString(value, 'accountMode') !== 'paper') throw new Error('Unsupported account mode.');
  return {
    accountMode: 'paper',
    equity: readNumber(value, 'equity'),
    buyingPower: readNumber(value, 'buyingPower'),
    currentDailyPnl: readNumber(value, 'currentDailyPnl'),
    totalExposure: readNumber(value, 'totalExposure'),
    openPositionCount: readNumber(value, 'openPositionCount'),
    timestamp: readString(value, 'timestamp'),
  };
};
const decodePosition = (value: unknown): PaperPositionResponse => {
  if (!isRecord(value)) {
    throw new Error('Expected paper position.');
  }

  const averageEntryPrice =
    value.averageEntryPrice === undefined ? undefined : readNumber(value, 'averageEntryPrice');

  const currentPrice =
    value.currentPrice === undefined ? undefined : readNumber(value, 'currentPrice');

  const unrealizedPnl =
    value.unrealizedPnl === undefined ? undefined : readNumber(value, 'unrealizedPnl');

  const unrealizedPnlPct =
    value.unrealizedPnlPct === undefined ? undefined : readNumber(value, 'unrealizedPnlPct');

  return {
    symbol: readString(value, 'symbol'),
    quantity: readNumber(value, 'quantity'),
    marketValue: readNumber(value, 'marketValue'),
    ...(averageEntryPrice === undefined ? {} : { averageEntryPrice }),
    ...(currentPrice === undefined ? {} : { currentPrice }),
    ...(unrealizedPnl === undefined ? {} : { unrealizedPnl }),
    ...(unrealizedPnlPct === undefined ? {} : { unrealizedPnlPct }),
  };
};
export const decodePositions = (value: unknown): readonly PaperPositionResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected paper positions.');
  return value.map(decodePosition);
};
export const decodeDeployment = (value: unknown): PaperDeploymentResponse => {
  if (!isRecord(value)) throw new Error('Expected paper deployment.');
  if (readString(value, 'environment') !== 'paper')
    throw new Error('Unsupported deployment environment.');
  return {
    id: readString(value, 'id'),
    environment: 'paper',
    strategyId: readString(value, 'strategyId'),
    genomeFingerprint: readString(value, 'genomeFingerprint'),
    symbol: readString(value, 'symbol'),
    status: readString(value, 'status'),
    qualificationReference: readString(value, 'qualificationReference'),
    qualificationStatus: readString(value, 'qualificationStatus'),
    strategyGenome: decodeStrategyGenome(value.strategyGenome),
    createdAt: readString(value, 'createdAt'),
    activatedAt: readNullableString(value, 'activatedAt'),
    stoppedAt: readNullableString(value, 'stoppedAt'),
  };
};
export const decodeDeployments = (value: unknown): readonly PaperDeploymentResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected deployment list.');
  return value.map(decodeDeployment);
};
const readJsonArray = (record: Record<string, unknown>, key: string): readonly JsonValue[] =>
  readArray(record, key).map((item) => {
    if (!isJsonValue(item)) throw new Error(`Invalid ${key} evidence.`);
    return item;
  });
export const decodeAudits = (value: unknown): PaperDeploymentAuditsResponse => {
  if (!isRecord(value)) throw new Error('Expected deployment audits.');
  return {
    decisions: readJsonArray(value, 'decisions'),
    orders: readJsonArray(value, 'orders'),
    orderStatusEvents: readJsonArray(value, 'orderStatusEvents'),
  };
};
export const decodeRuntime = (value: unknown): PaperRuntimeResponse => {
  if (!isRecord(value)) throw new Error('Expected paper runtime result.');
  return {
    status: readString(value, 'status'),
    errorCode: readNullableString(value, 'errorCode'),
    deploymentId: readString(value, 'deploymentId'),
    decision: nullableJson(value.decision),
    orderIntentFingerprint: readNullableString(value, 'orderIntentFingerprint'),
    approvalRequestId: readNullableString(value, 'approvalRequestId'),
    orderAuditId: readNullableString(value, 'orderAuditId'),
    riskStatus: readNullableString(value, 'riskStatus'),
    brokerReceipt: nullableJson(value.brokerReceipt),
  };
};
export const decodeReconciliation = (value: unknown): PaperReconciliationResponse => {
  if (!isRecord(value)) throw new Error('Expected reconciliation result.');
  return {
    status: readString(value, 'status'),
    errorCode: readNullableString(value, 'errorCode'),
    orderAudit: nullableJson(value.orderAudit),
  };
};
const paperOrderStatuses = new Set<PaperBrokerOrderStatus>([
  'accepted',
  'pending',
  'partially_filled',
  'filled',
  'cancelled',
  'rejected',
  'expired',
]);

const decodePaperOrderStatus = (value: string): PaperBrokerOrderStatus => {
  if (!paperOrderStatuses.has(value as PaperBrokerOrderStatus)) {
    throw new Error('Unsupported paper order status.');
  }

  return value as PaperBrokerOrderStatus;
};

const nullableNumber = (record: Record<string, unknown>, key: string): number | null => {
  const candidate = record[key];

  if (candidate === null) {
    return null;
  }

  return readNumber(record, key);
};

const decodePaperBrokerOrder = (value: unknown): PaperBrokerOrderResponse => {
  if (!isRecord(value)) {
    throw new Error('Expected paper broker order.');
  }

  const side = readString(value, 'side');

  if (side !== 'buy' && side !== 'sell') {
    throw new Error('Unsupported paper order side.');
  }

  return {
    brokerOrderId: readString(value, 'brokerOrderId'),
    clientOrderId: readString(value, 'clientOrderId'),
    symbol: readString(value, 'symbol'),
    side,
    quantity: readNumber(value, 'quantity'),
    filledQuantity: readNumber(value, 'filledQuantity'),
    orderType: readString(value, 'orderType'),
    timeInForce: readString(value, 'timeInForce'),
    status: decodePaperOrderStatus(readString(value, 'status')),
    submittedAt: readString(value, 'submittedAt'),
    filledAt: readNullableString(value, 'filledAt'),
    averageFillPrice: nullableNumber(value, 'averageFillPrice'),
  };
};

const decodePaperBrokerFill = (value: unknown): PaperBrokerFillResponse => {
  if (!isRecord(value)) {
    throw new Error('Expected paper broker fill.');
  }

  const side = readString(value, 'side');

  if (side !== 'buy' && side !== 'sell') {
    throw new Error('Unsupported paper fill side.');
  }
  return {
    activityId: readString(value, 'activityId'),
    brokerOrderId: readString(value, 'brokerOrderId'),
    symbol: readString(value, 'symbol'),
    side,
    quantity: readNumber(value, 'quantity'),
    cumulativeQuantity: readNumber(value, 'cumulativeQuantity'),
    remainingQuantity: readNumber(value, 'remainingQuantity'),
    price: readNumber(value, 'price'),
    transactionTime: readString(value, 'transactionTime'),
  };
};

export const decodePaperActivity = (value: unknown): PaperBrokerActivityResponse => {
  if (!isRecord(value)) {
    throw new Error('Expected paper broker activity.');
  }
  return {
    orders: readArray(value, 'orders').map(decodePaperBrokerOrder),
    fills: readArray(value, 'fills').map(decodePaperBrokerFill),
    observedAt: readString(value, 'observedAt'),
  };
};
