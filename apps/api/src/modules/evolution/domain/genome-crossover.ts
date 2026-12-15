// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type { SeededRandom } from "./seeded-random";

export type GenomeBlock =
  | "thesis"
  | "regime"
  | "entry.rsi"
  | "entry.movingAverage"
  | "entry.momentum"
  | "entry.breakout"
  | "entry.volume"
  | "entry.volatility"
  | "option"
  | "risk"
  | "exit";

export interface InheritedGenomeBlock {
  readonly block: GenomeBlock;
  readonly sourceParentId: string;
}

export interface CrossoverEvent {
  readonly parentAId: string;
  readonly parentBId: string;
  readonly inheritedBlocks: readonly InheritedGenomeBlock[];
}

export interface CrossoverParent {
  readonly strategyId: string;
  readonly genome: StrategyGenome;
}

export interface CrossoverResult {
  readonly genome: StrategyGenome;
  readonly event: CrossoverEvent;
}

export const cloneStrategyGenome = (
  genome: StrategyGenome,
): StrategyGenome => ({
  ...genome,
  thesis: { ...genome.thesis },
  regime: { ...genome.regime },
  entry: {
    rsi: { ...genome.entry.rsi },
    movingAverage: { ...genome.entry.movingAverage },
    momentum: { ...genome.entry.momentum },
    breakout: { ...genome.entry.breakout },
    volume: { ...genome.entry.volume },
    volatility: { ...genome.entry.volatility },
  },
  option: { ...genome.option },
  risk: { ...genome.risk },
  exit: { ...genome.exit },
});

export const crossoverGenomes = (
  parentA: CrossoverParent,
  parentB: CrossoverParent,
  random: SeededRandom,
): CrossoverResult => {
  const inheritedBlocks: InheritedGenomeBlock[] = [];
  const inherit = <Value>(
    block: GenomeBlock,
    fromA: Value,
    fromB: Value,
  ): Value => {
    const useParentA = random.next() < 0.5;
    inheritedBlocks.push({
      block,
      sourceParentId: useParentA ? parentA.strategyId : parentB.strategyId,
    });
    return useParentA ? fromA : fromB;
  };

  const genome: StrategyGenome = {
    schemaVersion: Math.max(
      parentA.genome.schemaVersion,
      parentB.genome.schemaVersion,
    ),
    underlying: parentA.genome.underlying,
    thesis: {
      ...inherit("thesis", parentA.genome.thesis, parentB.genome.thesis),
    },
    regime: {
      ...inherit("regime", parentA.genome.regime, parentB.genome.regime),
    },
    entry: {
      rsi: {
        ...inherit(
          "entry.rsi",
          parentA.genome.entry.rsi,
          parentB.genome.entry.rsi,
        ),
      },
      movingAverage: {
        ...inherit(
          "entry.movingAverage",
          parentA.genome.entry.movingAverage,
          parentB.genome.entry.movingAverage,
        ),
      },
      momentum: {
        ...inherit(
          "entry.momentum",
          parentA.genome.entry.momentum,
          parentB.genome.entry.momentum,
        ),
      },
      breakout: {
        ...inherit(
          "entry.breakout",
          parentA.genome.entry.breakout,
          parentB.genome.entry.breakout,
        ),
      },
      volume: {
        ...inherit(
          "entry.volume",
          parentA.genome.entry.volume,
          parentB.genome.entry.volume,
        ),
      },
      volatility: {
        ...inherit(
          "entry.volatility",
          parentA.genome.entry.volatility,
          parentB.genome.entry.volatility,
        ),
      },
    },
    option: {
      ...inherit("option", parentA.genome.option, parentB.genome.option),
    },
    risk: {
      ...inherit("risk", parentA.genome.risk, parentB.genome.risk),
    },
    exit: {
      ...inherit("exit", parentA.genome.exit, parentB.genome.exit),
    },
  };

  return {
    genome,
    event: {
      parentAId: parentA.strategyId,
      parentBId: parentB.strategyId,
      inheritedBlocks,
    },
  };
};
