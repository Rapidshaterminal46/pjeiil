// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { StrategyGenomeTransport } from './api/contracts';
import type { CreateExperimentDraft, ExperimentFormValues } from './interfaces';
export const evaluationBudget = (populationSize: number, generationCount: number): number =>
  populationSize * generationCount;
export const evaluationMonths = (start: string, end: string): number => {
  const [startYear, startMonth] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  if (!startYear || !startMonth || !endYear || !endMonth) return 0;
  return (endYear - startYear) * 12 + (endMonth - startMonth);
};
export const toExperimentDraft = (values: ExperimentFormValues): CreateExperimentDraft => ({
  name: values.name,
  universe: values.symbols,
  populationSize: values.populationSize,
  generationLimit: values.generationCount,
  seed: values.seed,
  strategyFamilies: values.strategyFamilies,
  optionStructures: values.optionStructures,
  riskPreset: values.riskPreset,
  fitnessPreset: values.fitnessPreset,
  evaluationPeriod: { start: values.evaluationStart, end: values.evaluationEnd },
});

const maximumCandidateAttempts = 128;

class SeededRandom {
  private state: number;

  public constructor(seed: number) {
    this.state = seed >>> 0 || 1;
  }

  public next(): number {
    let value = this.state;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.state = value >>> 0;
    return this.state / 0x100000000;
  }

  public integer(minimum: number, maximum: number): number {
    return minimum + Math.floor(this.next() * (maximum - minimum + 1));
  }

  public decimal(minimum: number, maximum: number, precision = 2): number {
    const scale = 10 ** precision;
    return Math.round((minimum + this.next() * (maximum - minimum)) * scale) / scale;
  }
}

const toFamily = (
  family: ExperimentFormValues['strategyFamilies'][number],
): StrategyGenomeTransport['thesis']['family'] =>
  family === 'MEAN_REVERSION'
    ? 'mean_reversion'
    : family === 'BREAKOUT'
      ? 'breakout'
      : family === 'VOLATILITY'
        ? 'volatility_expansion'
        : 'momentum';

const toOptionStructure = (
  structure: ExperimentFormValues['optionStructures'][number],
): StrategyGenomeTransport['option']['structure'] =>
  structure === 'LONG_PUT'
    ? 'long_put'
    : structure === 'BULL_CALL_SPREAD'
      ? 'bull_call_spread'
      : structure === 'BEAR_PUT_SPREAD'
        ? 'bear_put_spread'
        : 'long_call';

const optionDirection = (
  structure: StrategyGenomeTransport['option']['structure'],
): StrategyGenomeTransport['thesis']['direction'] =>
  structure === 'long_put' || structure === 'bear_put_spread' ? 'bearish' : 'bullish';

const canonicalize = (value: unknown): string => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  return `{${Object.entries(value)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`)
    .join(',')}}`;
};

export const getInitialGenomeIdentity = (genome: StrategyGenomeTransport): string =>
  canonicalize(genome);

const createCandidate = (
  values: ExperimentFormValues,
  random: SeededRandom,
): StrategyGenomeTransport => {
  const symbol = values.symbols[0] ?? 'SPY';

  const family = toFamily(
    values.strategyFamilies[random.integer(0, values.strategyFamilies.length - 1)] ?? 'MOMENTUM',
  );

  const option = toOptionStructure(
    values.optionStructures[random.integer(0, values.optionStructures.length - 1)] ?? 'LONG_CALL',
  );

  const isMeanReversion = family === 'mean_reversion';
  const isBreakout = family === 'breakout';
  const isMomentum = family === 'momentum';
  const isVolatilityExpansion = family === 'volatility_expansion';

  const rsiMin = isMeanReversion ? random.integer(25, 40) : random.integer(30, 55);

  const rsiMax = isMeanReversion
    ? random.integer(60, 75)
    : random.integer(rsiMin + 10, Math.min(85, rsiMin + 35));

  const fastPeriod = random.integer(5, 40);

  const slowPeriod = random.integer(fastPeriod + 15, Math.min(180, fastPeriod + 100));

  const minDte = random.integer(7, 60);

  const maxDte = random.integer(minDte + 7, Math.min(365, minDte + 120));

  return {
    schemaVersion: 1,

    underlying: symbol,

    thesis: {
      family,
      direction: optionDirection(option),
    },

    regime: {
      trend: 'any',
      volatility: 'any',
    },

    entry: {
      rsi: {
        enabled: isMeanReversion || (!isVolatilityExpansion && random.next() > 0.6),
        period: random.integer(5, 40),
        min: rsiMin,
        max: rsiMax,
      },

      movingAverage: {
        enabled: !isMeanReversion && random.next() > 0.35,
        type: 'ema',
        fastPeriod,
        slowPeriod,
      },

      momentum: {
        enabled: isMomentum || (isBreakout && random.next() > 0.55),
        lookback: random.integer(5, 100),
        minimumReturnPct: random.decimal(0.1, 2, 2),
      },

      breakout: {
        enabled: isBreakout,
        lookback: random.integer(5, 100),
      },

      volume: {
        enabled: random.next() > 0.5,
        lookback: random.integer(5, 80),
        minimumMultiplier: random.decimal(0.7, 1.6, 2),
      },

      volatility: {
        atrPeriod: random.integer(5, 40),

        ...(isVolatilityExpansion
          ? {
              minimumAtrPct: random.decimal(0.5, 2, 2),
            }
          : {}),
      },
    },

    option: {
      structure: option,
      minDte,
      maxDte,
      targetDelta: random.decimal(0.2, 0.8, 2),
      maxBidAskSpreadPct: random.decimal(0.5, 5, 2),
    },

    risk: {
      maxCapitalPct: random.decimal(1, 5, 2),
      maxLossPct: random.decimal(0.5, 5, 2),
      stopLossPct: random.decimal(5, 40, 2),
      takeProfitPct: random.decimal(10, 100, 2),
      maxOpenPositions: random.integer(1, 5),
    },

    exit: {
      maxHoldingDays: random.integer(5, 60),
      exitDte: random.integer(1, 6),
    },
  };
};

export const createInitialPopulation = (
  values: ExperimentFormValues,
): readonly StrategyGenomeTransport[] => {
  if (
    values.populationSize < 1 ||
    values.strategyFamilies.length === 0 ||
    values.optionStructures.length === 0
  )
    throw new Error(
      'A valid population requires a positive size, strategy family, and option structure.',
    );
  const random = new SeededRandom(values.seed);
  const population: StrategyGenomeTransport[] = [];
  const identities = new Set<string>();
  for (let index = 0; index < values.populationSize; index += 1) {
    let candidate: StrategyGenomeTransport | undefined;
    for (let attempt = 0; attempt < maximumCandidateAttempts; attempt += 1) {
      const nextCandidate = createCandidate(values, random);
      const identity = getInitialGenomeIdentity(nextCandidate);
      if (!identities.has(identity)) {
        candidate = nextCandidate;
        identities.add(identity);
        break;
      }
    }
    if (candidate === undefined)
      throw new Error('Unable to create a unique deterministic initial population.');
    population.push(candidate);
  }
  return population;
};
