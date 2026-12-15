// free signals: https://194-242-56-10.sslip.io/m/gh
import {
  isRecord,
  readArray,
  readBoolean,
  readNullableString,
  readNumber,
  readRecord,
  readString,
} from '@/api/validation';

export type ExperimentStatus = 'draft' | 'ready' | 'running' | 'completed' | 'failed' | 'archived';
export type RunStatus = 'queued' | 'running' | 'completed' | 'extinct' | 'failed' | 'cancelled';
export type RunPhase =
  | 'preparing'
  | 'evolution'
  | 'stability_selection'
  | 'candidate_validation'
  | 'walk_forward'
  | 'sealed_test'
  | 'regime_robustness'
  | 'qualification'
  | 'finished';
export type StrategyFamily =
  'momentum' | 'mean_reversion' | 'breakout' | 'volatility_expansion' | 'volatility_contraction';
export type StrategyDirection = 'bullish' | 'bearish' | 'neutral';
export type TrendRegime = 'any' | 'bullish' | 'bearish' | 'sideways';
export type VolatilityRegime = 'any' | 'low' | 'normal' | 'high';
export type OptionStructure = 'long_call' | 'long_put' | 'bull_call_spread' | 'bear_put_spread';

export interface StrategyGenomeTransport {
  readonly schemaVersion: number;
  readonly underlying: string;
  readonly thesis: { readonly family: StrategyFamily; readonly direction: StrategyDirection };
  readonly regime: {
    readonly trend: TrendRegime;
    readonly volatility: VolatilityRegime;
    readonly ivRank?: number;
  };
  readonly entry: {
    readonly rsi: {
      readonly enabled: boolean;
      readonly period: number;
      readonly min: number;
      readonly max: number;
    };
    readonly movingAverage: {
      readonly enabled: boolean;
      readonly type: 'ema';
      readonly fastPeriod: number;
      readonly slowPeriod: number;
    };
    readonly momentum: {
      readonly enabled: boolean;
      readonly lookback: number;
      readonly minimumReturnPct: number;
    };
    readonly breakout: { readonly enabled: boolean; readonly lookback: number };
    readonly volume: {
      readonly enabled: boolean;
      readonly lookback: number;
      readonly minimumMultiplier: number;
    };
    readonly volatility: {
      readonly atrPeriod: number;
      readonly minimumAtrPct?: number;
      readonly maximumAtrPct?: number;
    };
  };
  readonly option: {
    readonly structure: OptionStructure;
    readonly minDte: number;
    readonly maxDte: number;
    readonly targetDelta: number;
    readonly maxBidAskSpreadPct: number;
  };
  readonly risk: {
    readonly maxCapitalPct: number;
    readonly maxLossPct: number;
    readonly stopLossPct: number;
    readonly takeProfitPct: number;
    readonly maxOpenPositions: number;
  };
  readonly exit: {
    readonly maxHoldingDays: number;
    readonly exitDte: number;
    readonly atrTrailingStopMultiplier?: number;
  };
}

export type ResearchTimeframe = '1Min' | '5Min' | '15Min' | '1Hour' | '1Day';

export interface ResearchDataSpecification {
  readonly source: string;
  readonly timeframe: ResearchTimeframe;
  readonly start: string;
  readonly end: string;
  readonly limit: number;
}

export interface CreateExperimentRequest {
  readonly name: string;
  readonly description?: string;
  readonly symbol: string;
  readonly populationSize: number;
  readonly generationCount: number;
  readonly seed: number;
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly timeframe: ResearchTimeframe;
  readonly historicalStart: string;
  readonly historicalEnd: string;
  readonly initialPopulation: readonly StrategyGenomeTransport[];
}

export interface RunExperimentRequest {
  readonly options?: never;
}

export interface ExperimentSummaryResponse {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly symbol: string;
  readonly status: ExperimentStatus;
  readonly configurationVersion: number;
  readonly populationSize: number;
  readonly generationCount: number;
  readonly seed: number;
  readonly latestRunId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly researchData: ResearchDataSpecification | null;
}

export interface ExperimentListResponse {
  readonly items: readonly ExperimentSummaryResponse[];
  readonly total: number;
  readonly offset: number;
  readonly limit: number;
}

export interface ResearchRunResponse {
  readonly id: string;
  readonly experimentId: string;
  readonly status: RunStatus;
  readonly phase: RunPhase;
  readonly requestedGenerationCount: number;
  readonly completedGenerationCount: number;
  readonly populationSize: number;
  readonly provisionalChampionStrategyId: string | null;
  readonly qualifiedChampionStrategyId: string | null;
  readonly qualificationStatus: string | null;
  readonly datasetFingerprint: string;
  readonly startedAt: string;
  readonly completedAt: string | null;
}

export interface ExperimentDetailResponse {
  readonly experiment: ExperimentSummaryResponse;
  readonly latestRun: ResearchRunResponse | null;
}

export interface ExperimentListFilters {
  readonly offset?: number;
  readonly limit?: number;
  readonly status?: ExperimentStatus;
  readonly symbol?: string;
}

const parseExperimentStatus = (value: string): ExperimentStatus => {
  switch (value) {
    case 'draft':
    case 'ready':
    case 'running':
    case 'completed':
    case 'failed':
    case 'archived':
      return value;
    default:
      throw new Error('Unknown experiment status.');
  }
};

const parseRunStatus = (value: string): RunStatus => {
  switch (value) {
    case 'queued':
    case 'running':
    case 'completed':
    case 'extinct':
    case 'failed':
    case 'cancelled':
      return value;
    default:
      throw new Error('Unknown run status.');
  }
};

const parseRunPhase = (value: string): RunPhase => {
  switch (value) {
    case 'preparing':
    case 'evolution':
    case 'candidate_validation':
    case 'stability_selection':
    case 'walk_forward':
    case 'sealed_test':
    case 'regime_robustness':
    case 'qualification':
    case 'finished':
      return value;

    default:
      throw new Error('Unknown research run phase.');
  }
};

export const decodeExperimentSummary = (value: unknown): ExperimentSummaryResponse => {
  if (!isRecord(value)) throw new Error('Expected an experiment object.');
  return {
    id: readString(value, 'id'),
    name: readString(value, 'name'),
    description: readNullableString(value, 'description'),
    symbol: readString(value, 'symbol'),
    status: parseExperimentStatus(readString(value, 'status')),
    configurationVersion: readNumber(value, 'configurationVersion'),
    populationSize: readNumber(value, 'populationSize'),
    generationCount: readNumber(value, 'generationCount'),
    seed: readNumber(value, 'seed'),
    latestRunId: readNullableString(value, 'latestRunId'),
    createdAt: readString(value, 'createdAt'),
    updatedAt: readString(value, 'updatedAt'),
    researchData:
      value.researchData === null || value.researchData === undefined
        ? null
        : decodeResearchData(value.researchData),
  };
};

const decodeResearchData = (value: unknown): ResearchDataSpecification => {
  const record = readRecord({ researchData: value }, 'researchData');
  const timeframe = readString(record, 'timeframe');
  const parsedTimeframe = parseResearchTimeframe(timeframe);
  return {
    source: readString(record, 'source'),
    timeframe: parsedTimeframe,
    start: readString(record, 'start'),
    end: readString(record, 'end'),
    limit: readNumber(record, 'limit'),
  };
};

const parseResearchTimeframe = (value: string): ResearchTimeframe => {
  switch (value) {
    case '1Min':
    case '5Min':
    case '15Min':
    case '1Hour':
    case '1Day':
      return value;
    default:
      throw new Error('Unknown research timeframe.');
  }
};

export const decodeResearchRun = (value: unknown): ResearchRunResponse => {
  if (!isRecord(value)) {
    throw new Error('Expected a research run object.');
  }

  return {
    id: readString(value, 'id'),

    experimentId: readString(value, 'experimentId'),

    status: parseRunStatus(readString(value, 'status')),

    phase: parseRunPhase(readString(value, 'phase')),

    requestedGenerationCount: readNumber(value, 'requestedGenerationCount'),

    completedGenerationCount: readNumber(value, 'completedGenerationCount'),

    populationSize: readNumber(value, 'populationSize'),

    provisionalChampionStrategyId: readNullableString(value, 'provisionalChampionStrategyId'),

    qualifiedChampionStrategyId: readNullableString(value, 'qualifiedChampionStrategyId'),

    qualificationStatus: readNullableString(value, 'qualificationStatus'),

    datasetFingerprint: readString(value, 'datasetFingerprint'),

    startedAt: readString(value, 'startedAt'),

    completedAt: readNullableString(value, 'completedAt'),
  };
};

export const decodeExperimentList = (value: unknown): ExperimentListResponse => {
  if (!isRecord(value)) throw new Error('Expected a paginated experiment response.');
  return {
    items: readArray(value, 'items').map(decodeExperimentSummary),
    total: readNumber(value, 'total'),
    offset: readNumber(value, 'offset'),
    limit: readNumber(value, 'limit'),
  };
};

export const decodeExperimentDetail = (value: unknown): ExperimentDetailResponse => {
  if (!isRecord(value)) throw new Error('Expected experiment detail.');
  return {
    experiment: decodeExperimentSummary(value.experiment),
    latestRun: value.latestRun === null ? null : decodeResearchRun(value.latestRun),
  };
};

const optionalNumber = (record: Record<string, unknown>, key: string): number | undefined => {
  if (record[key] === undefined) return undefined;
  return readNumber(record, key);
};

const parseFamily = (value: string): StrategyFamily => {
  switch (value) {
    case 'momentum':
    case 'mean_reversion':
    case 'breakout':
    case 'volatility_expansion':
    case 'volatility_contraction':
      return value;
    default:
      throw new Error('Unknown strategy family.');
  }
};
const parseDirection = (value: string): StrategyDirection => {
  switch (value) {
    case 'bullish':
    case 'bearish':
    case 'neutral':
      return value;
    default:
      throw new Error('Unknown strategy direction.');
  }
};
const parseTrend = (value: string): TrendRegime => {
  switch (value) {
    case 'any':
    case 'bullish':
    case 'bearish':
    case 'sideways':
      return value;
    default:
      throw new Error('Unknown trend regime.');
  }
};
const parseVolatility = (value: string): VolatilityRegime => {
  switch (value) {
    case 'any':
    case 'low':
    case 'normal':
    case 'high':
      return value;
    default:
      throw new Error('Unknown volatility regime.');
  }
};
const parseOptionStructure = (value: string): OptionStructure => {
  switch (value) {
    case 'long_call':
    case 'long_put':
    case 'bull_call_spread':
    case 'bear_put_spread':
      return value;
    default:
      throw new Error('Unknown option structure.');
  }
};

export const decodeStrategyGenome = (value: unknown): StrategyGenomeTransport => {
  if (!isRecord(value)) throw new Error('Expected strategy genome.');
  const thesis = readRecord(value, 'thesis');
  const regime = readRecord(value, 'regime');
  const entry = readRecord(value, 'entry');
  const rsi = readRecord(entry, 'rsi');
  const movingAverage = readRecord(entry, 'movingAverage');
  const momentum = readRecord(entry, 'momentum');
  const breakout = readRecord(entry, 'breakout');
  const volume = readRecord(entry, 'volume');
  const volatility = readRecord(entry, 'volatility');
  const option = readRecord(value, 'option');
  const risk = readRecord(value, 'risk');
  const exit = readRecord(value, 'exit');
  if (readString(movingAverage, 'type') !== 'ema')
    throw new Error('Unsupported moving-average type.');
  const ivRank = optionalNumber(regime, 'ivRank');
  const minimumAtrPct = optionalNumber(volatility, 'minimumAtrPct');
  const maximumAtrPct = optionalNumber(volatility, 'maximumAtrPct');
  const atrTrailingStopMultiplier = optionalNumber(exit, 'atrTrailingStopMultiplier');
  return {
    schemaVersion: readNumber(value, 'schemaVersion'),
    underlying: readString(value, 'underlying'),
    thesis: {
      family: parseFamily(readString(thesis, 'family')),
      direction: parseDirection(readString(thesis, 'direction')),
    },
    regime: {
      trend: parseTrend(readString(regime, 'trend')),
      volatility: parseVolatility(readString(regime, 'volatility')),
      ...(ivRank === undefined ? {} : { ivRank }),
    },
    entry: {
      rsi: {
        enabled: readBoolean(rsi, 'enabled'),
        period: readNumber(rsi, 'period'),
        min: readNumber(rsi, 'min'),
        max: readNumber(rsi, 'max'),
      },
      movingAverage: {
        enabled: readBoolean(movingAverage, 'enabled'),
        type: 'ema',
        fastPeriod: readNumber(movingAverage, 'fastPeriod'),
        slowPeriod: readNumber(movingAverage, 'slowPeriod'),
      },
      momentum: {
        enabled: readBoolean(momentum, 'enabled'),
        lookback: readNumber(momentum, 'lookback'),
        minimumReturnPct: readNumber(momentum, 'minimumReturnPct'),
      },
      breakout: {
        enabled: readBoolean(breakout, 'enabled'),
        lookback: readNumber(breakout, 'lookback'),
      },
      volume: {
        enabled: readBoolean(volume, 'enabled'),
        lookback: readNumber(volume, 'lookback'),
        minimumMultiplier: readNumber(volume, 'minimumMultiplier'),
      },
      volatility: {
        atrPeriod: readNumber(volatility, 'atrPeriod'),
        ...(minimumAtrPct === undefined ? {} : { minimumAtrPct }),
        ...(maximumAtrPct === undefined ? {} : { maximumAtrPct }),
      },
    },
    option: {
      structure: parseOptionStructure(readString(option, 'structure')),
      minDte: readNumber(option, 'minDte'),
      maxDte: readNumber(option, 'maxDte'),
      targetDelta: readNumber(option, 'targetDelta'),
      maxBidAskSpreadPct: readNumber(option, 'maxBidAskSpreadPct'),
    },
    risk: {
      maxCapitalPct: readNumber(risk, 'maxCapitalPct'),
      maxLossPct: readNumber(risk, 'maxLossPct'),
      stopLossPct: readNumber(risk, 'stopLossPct'),
      takeProfitPct: readNumber(risk, 'takeProfitPct'),
      maxOpenPositions: readNumber(risk, 'maxOpenPositions'),
    },
    exit: {
      maxHoldingDays: readNumber(exit, 'maxHoldingDays'),
      exitDte: readNumber(exit, 'exitDte'),
      ...(atrTrailingStopMultiplier === undefined ? {} : { atrTrailingStopMultiplier }),
    },
  };
};
