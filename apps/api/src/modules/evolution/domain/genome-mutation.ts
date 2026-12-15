import {
  strategyGeneBounds,
  type NumericRange,
} from "../../strategies/domain/gene-bounds";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type { EvolutionPolicy } from "./evolution-policy";
import type { SeededRandom } from "./seeded-random";

export type EvolvableGenePath =
  | "regime.ivRank"
  | "entry.rsi.period"
  | "entry.rsi.min"
  | "entry.rsi.max"
  | "entry.movingAverage.fastPeriod"
  | "entry.movingAverage.slowPeriod"
  | "entry.momentum.lookback"
  | "entry.momentum.minimumReturnPct"
  | "entry.breakout.lookback"
  | "entry.volume.lookback"
  | "entry.volume.minimumMultiplier"
  | "entry.volatility.atrPeriod"
  | "entry.volatility.minimumAtrPct"
  | "entry.volatility.maximumAtrPct"
  | "option.minDte"
  | "option.maxDte"
  | "option.targetDelta"
  | "option.maxBidAskSpreadPct"
  | "risk.maxCapitalPct"
  | "risk.maxLossPct"
  | "risk.stopLossPct"
  | "risk.takeProfitPct"
  | "risk.maxOpenPositions"
  | "exit.maxHoldingDays"
  | "exit.exitDte"
  | "exit.atrTrailingStopMultiplier";

export interface MutationEvent {
  readonly gene: EvolvableGenePath;
  readonly before: number | string | boolean;
  readonly after: number | string | boolean;
}

export interface MutationResult {
  readonly genome: StrategyGenome;
  readonly mutations: readonly MutationEvent[];
}

interface NumericGeneDescriptor {
  readonly path: EvolvableGenePath;
  readonly range: NumericRange;
  readonly isInteger: boolean;
  readonly read: (genome: StrategyGenome) => number | undefined;
  readonly write: (genome: StrategyGenome, value: number) => StrategyGenome;
}

// Categorical genes are inherited as coherent crossover blocks; BE-004B mutates numbers only.
const numericGeneDescriptors: readonly NumericGeneDescriptor[] = [
  {
    path: "regime.ivRank",
    range: strategyGeneBounds.ivRank,
    isInteger: false,
    read: (genome) => genome.regime.ivRank,
    write: (genome, value) => ({
      ...genome,
      regime: { ...genome.regime, ivRank: value },
    }),
  },
  {
    path: "entry.rsi.period",
    range: strategyGeneBounds.rsiPeriod,
    isInteger: true,
    read: (genome) => genome.entry.rsi.period,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        rsi: { ...genome.entry.rsi, period: value },
      },
    }),
  },
  {
    path: "entry.rsi.min",
    range: strategyGeneBounds.rsiMinimum,
    isInteger: false,
    read: (genome) => genome.entry.rsi.min,
    write: (genome, value) => ({
      ...genome,
      entry: { ...genome.entry, rsi: { ...genome.entry.rsi, min: value } },
    }),
  },
  {
    path: "entry.rsi.max",
    range: strategyGeneBounds.rsiMaximum,
    isInteger: false,
    read: (genome) => genome.entry.rsi.max,
    write: (genome, value) => ({
      ...genome,
      entry: { ...genome.entry, rsi: { ...genome.entry.rsi, max: value } },
    }),
  },
  {
    path: "entry.movingAverage.fastPeriod",
    range: strategyGeneBounds.emaFast,
    isInteger: true,
    read: (genome) => genome.entry.movingAverage.fastPeriod,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        movingAverage: { ...genome.entry.movingAverage, fastPeriod: value },
      },
    }),
  },
  {
    path: "entry.movingAverage.slowPeriod",
    range: strategyGeneBounds.emaSlow,
    isInteger: true,
    read: (genome) => genome.entry.movingAverage.slowPeriod,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        movingAverage: { ...genome.entry.movingAverage, slowPeriod: value },
      },
    }),
  },
  {
    path: "entry.momentum.lookback",
    range: strategyGeneBounds.momentumLookback,
    isInteger: true,
    read: (genome) => genome.entry.momentum.lookback,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        momentum: { ...genome.entry.momentum, lookback: value },
      },
    }),
  },
  {
    path: "entry.momentum.minimumReturnPct",
    range: strategyGeneBounds.momentumReturnPct,
    isInteger: false,
    read: (genome) => genome.entry.momentum.minimumReturnPct,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        momentum: { ...genome.entry.momentum, minimumReturnPct: value },
      },
    }),
  },
  {
    path: "entry.breakout.lookback",
    range: strategyGeneBounds.breakoutLookback,
    isInteger: true,
    read: (genome) => genome.entry.breakout.lookback,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        breakout: { ...genome.entry.breakout, lookback: value },
      },
    }),
  },
  {
    path: "entry.volume.lookback",
    range: strategyGeneBounds.volumeLookback,
    isInteger: true,
    read: (genome) => genome.entry.volume.lookback,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        volume: { ...genome.entry.volume, lookback: value },
      },
    }),
  },
  {
    path: "entry.volume.minimumMultiplier",
    range: strategyGeneBounds.volumeMultiplier,
    isInteger: false,
    read: (genome) => genome.entry.volume.minimumMultiplier,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        volume: { ...genome.entry.volume, minimumMultiplier: value },
      },
    }),
  },
  {
    path: "entry.volatility.atrPeriod",
    range: strategyGeneBounds.atrPeriod,
    isInteger: true,
    read: (genome) => genome.entry.volatility.atrPeriod,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        volatility: { ...genome.entry.volatility, atrPeriod: value },
      },
    }),
  },
  {
    path: "entry.volatility.minimumAtrPct",
    range: strategyGeneBounds.atrPct,
    isInteger: false,
    read: (genome) => genome.entry.volatility.minimumAtrPct,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        volatility: { ...genome.entry.volatility, minimumAtrPct: value },
      },
    }),
  },
  {
    path: "entry.volatility.maximumAtrPct",
    range: strategyGeneBounds.atrPct,
    isInteger: false,
    read: (genome) => genome.entry.volatility.maximumAtrPct,
    write: (genome, value) => ({
      ...genome,
      entry: {
        ...genome.entry,
        volatility: { ...genome.entry.volatility, maximumAtrPct: value },
      },
    }),
  },
  {
    path: "option.minDte",
    range: strategyGeneBounds.minDte,
    isInteger: true,
    read: (genome) => genome.option.minDte,
    write: (genome, value) => ({
      ...genome,
      option: { ...genome.option, minDte: value },
    }),
  },
  {
    path: "option.maxDte",
    range: strategyGeneBounds.maxDte,
    isInteger: true,
    read: (genome) => genome.option.maxDte,
    write: (genome, value) => ({
      ...genome,
      option: { ...genome.option, maxDte: value },
    }),
  },
  {
    path: "option.targetDelta",
    range: strategyGeneBounds.targetDelta,
    isInteger: false,
    read: (genome) => genome.option.targetDelta,
    write: (genome, value) => ({
      ...genome,
      option: { ...genome.option, targetDelta: value },
    }),
  },
  {
    path: "option.maxBidAskSpreadPct",
    range: strategyGeneBounds.bidAskSpreadPct,
    isInteger: false,
    read: (genome) => genome.option.maxBidAskSpreadPct,
    write: (genome, value) => ({
      ...genome,
      option: { ...genome.option, maxBidAskSpreadPct: value },
    }),
  },
  {
    path: "risk.maxCapitalPct",
    range: strategyGeneBounds.maxCapitalPct,
    isInteger: false,
    read: (genome) => genome.risk.maxCapitalPct,
    write: (genome, value) => ({
      ...genome,
      risk: { ...genome.risk, maxCapitalPct: value },
    }),
  },
  {
    path: "risk.maxLossPct",
    range: strategyGeneBounds.maxLossPct,
    isInteger: false,
    read: (genome) => genome.risk.maxLossPct,
    write: (genome, value) => ({
      ...genome,
      risk: { ...genome.risk, maxLossPct: value },
    }),
  },
  {
    path: "risk.stopLossPct",
    range: strategyGeneBounds.stopLossPct,
    isInteger: false,
    read: (genome) => genome.risk.stopLossPct,
    write: (genome, value) => ({
      ...genome,
      risk: { ...genome.risk, stopLossPct: value },
    }),
  },
  {
    path: "risk.takeProfitPct",
    range: strategyGeneBounds.takeProfitPct,
    isInteger: false,
    read: (genome) => genome.risk.takeProfitPct,
    write: (genome, value) => ({
      ...genome,
      risk: { ...genome.risk, takeProfitPct: value },
    }),
  },
  {
    path: "risk.maxOpenPositions",
    range: strategyGeneBounds.maxOpenPositions,
    isInteger: true,
    read: (genome) => genome.risk.maxOpenPositions,
    write: (genome, value) => ({
      ...genome,
      risk: { ...genome.risk, maxOpenPositions: value },
    }),
  },
  {
    path: "exit.maxHoldingDays",
    range: strategyGeneBounds.maxHoldingDays,
    isInteger: true,
    read: (genome) => genome.exit.maxHoldingDays,
    write: (genome, value) => ({
      ...genome,
      exit: { ...genome.exit, maxHoldingDays: value },
    }),
  },
  {
    path: "exit.exitDte",
    range: strategyGeneBounds.exitDte,
    isInteger: true,
    read: (genome) => genome.exit.exitDte,
    write: (genome, value) => ({
      ...genome,
      exit: { ...genome.exit, exitDte: value },
    }),
  },
  {
    path: "exit.atrTrailingStopMultiplier",
    range: strategyGeneBounds.atrTrailingStopMultiplier,
    isInteger: false,
    read: (genome) => genome.exit.atrTrailingStopMultiplier,
    write: (genome, value) => ({
      ...genome,
      exit: { ...genome.exit, atrTrailingStopMultiplier: value },
    }),
  },
];

export interface EvolvableNumericGene {
  readonly path: EvolvableGenePath;
  readonly range: NumericRange;
  readonly isInteger: boolean;
  readonly currentValue: number | undefined;
}

const evolvableGenePathSet: ReadonlySet<string> = new Set(
  numericGeneDescriptors.map(({ path }) => path),
);

export const isEvolvableGenePath = (
  value: string,
): value is EvolvableGenePath => evolvableGenePathSet.has(value);

const findGeneDescriptor = (path: EvolvableGenePath): NumericGeneDescriptor => {
  const descriptor = numericGeneDescriptors.find((item) => item.path === path);
  if (descriptor === undefined) {
    throw new Error(`Missing evolvable gene descriptor for ${path}.`);
  }
  return descriptor;
};

export const getEvolvableNumericGenes = (
  genome: StrategyGenome,
): readonly EvolvableNumericGene[] =>
  numericGeneDescriptors.map((descriptor) => ({
    path: descriptor.path,
    range: descriptor.range,
    isInteger: descriptor.isInteger,
    currentValue: descriptor.read(genome),
  }));

export const applyEvolvableNumericGene = (
  genome: StrategyGenome,
  path: EvolvableGenePath,
  value: number,
): StrategyGenome => findGeneDescriptor(path).write(genome, value);

const clamp = (value: number, range: NumericRange): number =>
  Math.min(range.maximum, Math.max(range.minimum, value));

const perturbGene = (
  currentValue: number,
  descriptor: NumericGeneDescriptor,
  policy: EvolutionPolicy,
  random: SeededRandom,
): number => {
  const rangeWidth = descriptor.range.maximum - descriptor.range.minimum;
  const perturbed = clamp(
    currentValue + random.nextSigned() * rangeWidth * policy.mutationStrength,
    descriptor.range,
  );
  return descriptor.isInteger
    ? Math.round(perturbed)
    : Number(perturbed.toFixed(6));
};

export const mutateGenome = (
  genome: StrategyGenome,
  policy: EvolutionPolicy,
  random: SeededRandom,
): MutationResult => {
  let mutatedGenome = genome;
  const mutations: MutationEvent[] = [];

  numericGeneDescriptors.forEach((descriptor) => {
    const currentValue = descriptor.read(mutatedGenome);
    if (
      currentValue === undefined ||
      random.next() >= policy.mutationProbability
    ) {
      return;
    }

    const nextValue = perturbGene(currentValue, descriptor, policy, random);
    if (nextValue === currentValue) return;
    mutatedGenome = descriptor.write(mutatedGenome, nextValue);
    mutations.push({
      gene: descriptor.path,
      before: currentValue,
      after: nextValue,
    });
  });

  return { genome: mutatedGenome, mutations };
};
