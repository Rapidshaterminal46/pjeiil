// free signals: https://194-242-56-10.sslip.io/m/gh
import { GenerateNextGenerationUseCase } from "../../src/modules/evolution/application/generate-next-generation.use-case";
import {
  DEFAULT_EVOLUTION_POLICY,
  validateEvolutionPolicy,
  type EvolutionPolicy,
} from "../../src/modules/evolution/domain/evolution-policy";
import type {
  FitnessNormalizedMetrics,
  FitnessRawMetrics,
  PopulationSelectionResult,
  RankedStrategy,
  SelectionStatus,
} from "../../src/modules/evolution/domain/fitness-selection";
import {
  generateNextGeneration,
  type EvolutionParentGenome,
  type GenerateNextGenerationInput,
  type NextGenerationResult,
} from "../../src/modules/evolution/domain/next-generation";
import {
  strategyGeneBounds,
  type NumericRange,
} from "../../src/modules/strategies/domain/gene-bounds";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../src/modules/strategies/domain/genome-validation";
import type {
  OptionStructure,
  StrategyFamily,
  StrategyGenome,
} from "../../src/modules/strategies/domain/strategy-genome";

const families: readonly StrategyFamily[] = [
  "momentum",
  "mean_reversion",
  "breakout",
  "volatility_expansion",
  "volatility_contraction",
];
const bullishStructures: readonly OptionStructure[] = [
  "long_call",
  "bull_call_spread",
];

const createGenome = (index: number): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: {
    family: families[index % families.length] ?? "momentum",
    direction: "bullish",
  },
  regime: { trend: "any", volatility: "any", ivRank: 30 + index },
  entry: {
    rsi: {
      enabled: true,
      period: 14 + index,
      min: 30 + index,
      max: 70 + index,
    },
    movingAverage: {
      enabled: true,
      type: "ema",
      fastPeriod: 10 + index,
      slowPeriod: 40 + index * 2,
    },
    momentum: {
      enabled: true,
      lookback: 10 + index,
      minimumReturnPct: 2 + index * 0.2,
    },
    breakout: { enabled: true, lookback: 15 + index },
    volume: {
      enabled: true,
      lookback: 20 + index,
      minimumMultiplier: 1.2 + index * 0.1,
    },
    volatility: {
      atrPeriod: 14 + index,
      minimumAtrPct: 1 + index,
      maximumAtrPct: 10 + index,
    },
  },
  option: {
    structure:
      bullishStructures[index % bullishStructures.length] ?? "long_call",
    minDte: 7 + index,
    maxDte: 30 + index * 5,
    targetDelta: 0.4 + index * 0.03,
    maxBidAskSpreadPct: 5 + index,
  },
  risk: {
    maxCapitalPct: 2 + index * 0.3,
    maxLossPct: 2 + index * 0.2,
    stopLossPct: 10 + index,
    takeProfitPct: 30 + index * 2,
    maxOpenPositions: 2 + index,
  },
  exit: {
    maxHoldingDays: 10 + index,
    exitDte: 2 + index,
    atrTrailingStopMultiplier: 1.5 + index * 0.1,
  },
});

const rawEvidence: FitnessRawMetrics = {
  excessReturn: 0.1,
  drawdown: 0.1,
  returnToDrawdown: 1,
  expectancyReturnProxy: 0.01,
  profitFactor: 2,
  efficiency: 0.2,
};
const normalizedEvidence: FitnessNormalizedMetrics = {
  excessReturn: 1,
  drawdown: 1,
  returnToDrawdown: 1,
  expectancy: 1,
  profitFactor: 1,
  efficiency: 1,
};

const createRankedStrategy = (
  parent: EvolutionParentGenome,
  rank: number | null,
  selectionStatus: SelectionStatus,
): RankedStrategy => {
  const isEligible = selectionStatus !== "ineligible";
  return {
    strategyId: parent.strategyId,
    genomeFingerprint: calculateGenomeFingerprint(parent.genome),
    eligible: isEligible,
    eligibilityReasons: isEligible ? [] : ["minimum_trade_count_not_met"],
    fitness: isEligible ? 1 / (rank ?? 1) : null,
    raw: isEligible ? rawEvidence : null,
    normalized: isEligible ? normalizedEvidence : null,
    rank,
    selectionStatus,
  };
};

const createSelection = (
  parentGenomes: readonly EvolutionParentGenome[],
  eliteCount: number,
  survivorCount: number,
): PopulationSelectionResult => {
  const eliteParents = parentGenomes.slice(0, eliteCount);
  const survivorParents = parentGenomes.slice(
    eliteCount,
    eliteCount + survivorCount,
  );
  const eliminatedParents = parentGenomes.slice(eliteCount + survivorCount, -1);
  const ineligibleParent = parentGenomes.at(-1);
  const elites = eliteParents.map((parent, index) =>
    createRankedStrategy(parent, index + 1, "elite"),
  );
  const survivors = survivorParents.map((parent, index) =>
    createRankedStrategy(parent, eliteCount + index + 1, "survivor"),
  );
  const eliminated = eliminatedParents.map((parent, index) =>
    createRankedStrategy(
      parent,
      eliteCount + survivorCount + index + 1,
      "eliminated",
    ),
  );
  const ineligible =
    ineligibleParent === undefined ||
    eliteCount + survivorCount >= parentGenomes.length
      ? []
      : [createRankedStrategy(ineligibleParent, null, "ineligible")];

  return {
    ranked: [...elites, ...survivors, ...eliminated],
    elites,
    survivors,
    eliminated,
    ineligible,
  };
};

const createParentGenomes = (count = 6): readonly EvolutionParentGenome[] =>
  Array.from({ length: count }, (_, index) => ({
    strategyId: `strategy-${index + 1}`,
    genome: createGenome(index),
  }));

const createPolicy = (
  targetPopulationSize: number,
  overrides: Partial<EvolutionPolicy> = {},
): EvolutionPolicy => ({
  ...DEFAULT_EVOLUTION_POLICY,
  targetPopulationSize,
  mutationProbability: 1,
  mutationStrength: 0.12,
  maxMutationAttempts: 30,
  maxOffspringAttempts: 300,
  ...overrides,
});

const createInput = (
  targetPopulationSize: number,
  seed = 42,
): GenerateNextGenerationInput => {
  const parentGenomes = createParentGenomes();
  return {
    selection: createSelection(parentGenomes, 1, 3),
    parentGenomes,
    seed,
    policy: createPolicy(targetPopulationSize),
  };
};

const expectWithin = (value: number, range: NumericRange): void => {
  expect(Number.isFinite(value)).toBe(true);
  expect(value).toBeGreaterThanOrEqual(range.minimum);
  expect(value).toBeLessThanOrEqual(range.maximum);
};

const expectGenomeWithinBounds = (genome: StrategyGenome): void => {
  expectWithin(genome.entry.rsi.period, strategyGeneBounds.rsiPeriod);
  expectWithin(genome.entry.rsi.min, strategyGeneBounds.rsiMinimum);
  expectWithin(genome.entry.rsi.max, strategyGeneBounds.rsiMaximum);
  expectWithin(
    genome.entry.movingAverage.fastPeriod,
    strategyGeneBounds.emaFast,
  );
  expectWithin(
    genome.entry.movingAverage.slowPeriod,
    strategyGeneBounds.emaSlow,
  );
  expectWithin(
    genome.entry.momentum.lookback,
    strategyGeneBounds.momentumLookback,
  );
  expectWithin(
    genome.entry.momentum.minimumReturnPct,
    strategyGeneBounds.momentumReturnPct,
  );
  expectWithin(
    genome.entry.breakout.lookback,
    strategyGeneBounds.breakoutLookback,
  );
  expectWithin(genome.entry.volume.lookback, strategyGeneBounds.volumeLookback);
  expectWithin(
    genome.entry.volume.minimumMultiplier,
    strategyGeneBounds.volumeMultiplier,
  );
  expectWithin(genome.entry.volatility.atrPeriod, strategyGeneBounds.atrPeriod);
  if (genome.entry.volatility.minimumAtrPct !== undefined) {
    expectWithin(
      genome.entry.volatility.minimumAtrPct,
      strategyGeneBounds.atrPct,
    );
  }
  if (genome.entry.volatility.maximumAtrPct !== undefined) {
    expectWithin(
      genome.entry.volatility.maximumAtrPct,
      strategyGeneBounds.atrPct,
    );
  }
  expectWithin(genome.option.minDte, strategyGeneBounds.minDte);
  expectWithin(genome.option.maxDte, strategyGeneBounds.maxDte);
  expectWithin(genome.option.targetDelta, strategyGeneBounds.targetDelta);
  expectWithin(
    genome.option.maxBidAskSpreadPct,
    strategyGeneBounds.bidAskSpreadPct,
  );
  expectWithin(genome.risk.maxCapitalPct, strategyGeneBounds.maxCapitalPct);
  expectWithin(genome.risk.maxLossPct, strategyGeneBounds.maxLossPct);
  expectWithin(genome.risk.stopLossPct, strategyGeneBounds.stopLossPct);
  expectWithin(genome.risk.takeProfitPct, strategyGeneBounds.takeProfitPct);
  expectWithin(
    genome.risk.maxOpenPositions,
    strategyGeneBounds.maxOpenPositions,
  );
  expectWithin(genome.exit.maxHoldingDays, strategyGeneBounds.maxHoldingDays);
  expectWithin(genome.exit.exitDte, strategyGeneBounds.exitDte);
  if (genome.exit.atrTrailingStopMultiplier !== undefined) {
    expectWithin(
      genome.exit.atrTrailingStopMultiplier,
      strategyGeneBounds.atrTrailingStopMultiplier,
    );
  }
  if (genome.regime.ivRank !== undefined) {
    expectWithin(genome.regime.ivRank, strategyGeneBounds.ivRank);
  }

  [
    genome.entry.rsi.period,
    genome.entry.movingAverage.fastPeriod,
    genome.entry.movingAverage.slowPeriod,
    genome.entry.momentum.lookback,
    genome.entry.breakout.lookback,
    genome.entry.volume.lookback,
    genome.entry.volatility.atrPeriod,
    genome.option.minDte,
    genome.option.maxDte,
    genome.risk.maxOpenPositions,
    genome.exit.maxHoldingDays,
    genome.exit.exitDte,
  ].forEach((value) => expect(Number.isInteger(value)).toBe(true));
};

const fingerprintsOf = (result: NextGenerationResult): readonly string[] =>
  result.genomes.map((member) => member.genomeFingerprint);

describe("evolution policy", () => {
  it("validates centralized operator parameters", () => {
    expect(() =>
      validateEvolutionPolicy(DEFAULT_EVOLUTION_POLICY),
    ).not.toThrow();
    expect(() =>
      validateEvolutionPolicy({
        ...DEFAULT_EVOLUTION_POLICY,
        mutationProbability: 1.1,
      }),
    ).toThrow("mutationProbability must be between 0 and 1.");
  });
});

describe("next generation operators", () => {
  it("produces deep-equal generations for the same seed", () => {
    const input = createInput(10, 73);

    expect(generateNextGeneration(input)).toEqual(
      generateNextGeneration(input),
    );
  });

  it("produces deterministic variation for known different seeds", () => {
    const first = generateNextGeneration(createInput(10, 11));
    const second = generateNextGeneration(createInput(10, 12));

    expect(fingerprintsOf(first)).not.toEqual(fingerprintsOf(second));
  });

  it("preserves elite genomes and their fingerprints unchanged", () => {
    const input = createInput(10, 91);
    const sourceElite = input.selection.elites[0];
    const result = generateNextGeneration(input);
    const carryover = result.eliteCarryovers[0];

    expect(carryover?.genomeFingerprint).toBe(sourceElite?.genomeFingerprint);
    expect(
      calculateGenomeFingerprint(carryover?.genome ?? createGenome(20)),
    ).toBe(sourceElite?.genomeFingerprint);
    expect(carryover?.sourceStrategyId).toBe(sourceElite?.strategyId);
  });

  it("does not mutate parent genome objects", () => {
    const input = createInput(10, 101);
    const parentSnapshot = JSON.stringify(input.parentGenomes);

    generateNextGeneration(input);

    expect(JSON.stringify(input.parentGenomes)).toBe(parentSnapshot);
  });

  it("keeps many seeded offspring inside canonical BE-002 bounds", () => {
    [101, 202, 303].forEach((seed) => {
      const result = generateNextGeneration(createInput(24, seed));
      result.offspring.forEach((child) => {
        expectGenomeWithinBounds(child.genome);
      });
    });
  });

  it("accepts only canonically valid children with relational invariants", () => {
    const result = generateNextGeneration(createInput(24, 404));

    result.offspring.forEach((child) => {
      expect(validateStrategyGenome(child.genome)).toEqual({
        isValid: true,
        errors: [],
      });
      expect(child.genome.entry.rsi.min).toBeLessThan(
        child.genome.entry.rsi.max,
      );
      expect(child.genome.entry.movingAverage.fastPeriod).toBeLessThan(
        child.genome.entry.movingAverage.slowPeriod,
      );
      expect(child.genome.option.minDte).toBeLessThanOrEqual(
        child.genome.option.maxDte,
      );
      expect(child.genome.exit.exitDte).toBeLessThan(
        child.genome.option.maxDte,
      );
    });
  });

  it("retries duplicate crossover results until all fingerprints are unique", () => {
    const parentGenomes = createParentGenomes(1);
    const input: GenerateNextGenerationInput = {
      selection: createSelection(parentGenomes, 1, 0),
      parentGenomes,
      seed: 515,
      policy: createPolicy(10),
    };
    const result = generateNextGeneration(input);
    const fingerprints = fingerprintsOf(result);

    expect(new Set(fingerprints).size).toBe(10);
    expect(result.offspring).toHaveLength(9);
  });

  it("records structured lineage only from elites and survivors", () => {
    const input = createInput(10, 616);
    const result = generateNextGeneration(input);
    const selectedParentIds = new Set(
      [...input.selection.elites, ...input.selection.survivors].map(
        (parent) => parent.strategyId,
      ),
    );
    const excludedParentIds = new Set(
      [...input.selection.eliminated, ...input.selection.ineligible].map(
        (parent) => parent.strategyId,
      ),
    );

    expect(result.offspring.some((child) => child.mutations.length > 0)).toBe(
      true,
    );
    result.offspring.forEach((child) => {
      expect(child.parentIds).toHaveLength(2);
      expect(new Set(child.parentIds).size).toBe(2);
      child.parentIds.forEach((parentId) => {
        expect(selectedParentIds.has(parentId)).toBe(true);
        expect(excludedParentIds.has(parentId)).toBe(false);
      });
      expect(child.crossover.inheritedBlocks).toHaveLength(11);
      child.crossover.inheritedBlocks.forEach((inheritance) => {
        expect(child.parentIds).toContain(inheritance.sourceParentId);
      });
      child.mutations.forEach((mutation) => {
        expect(mutation.before).not.toBe(mutation.after);
      });
    });
  });

  it("handles one-parent and two-parent pools explicitly", () => {
    const oneParent = createParentGenomes(1);
    const oneParentResult = generateNextGeneration({
      selection: createSelection(oneParent, 1, 0),
      parentGenomes: oneParent,
      seed: 717,
      policy: createPolicy(5),
    });
    oneParentResult.offspring.forEach((child) => {
      expect(child.parentIds).toEqual(["strategy-1"]);
      expect(child.crossover.parentAId).toBe("strategy-1");
      expect(child.crossover.parentBId).toBe("strategy-1");
    });

    const twoParents = createParentGenomes(2);
    const twoParentResult = generateNextGeneration({
      selection: createSelection(twoParents, 1, 1),
      parentGenomes: twoParents,
      seed: 718,
      policy: createPolicy(5),
    });
    twoParentResult.offspring.forEach((child) => {
      expect(new Set(child.parentIds)).toEqual(
        new Set(["strategy-1", "strategy-2"]),
      );
    });
  });

  it.each([5, 10, 24])(
    "fills target population size %i exactly",
    (targetPopulationSize) => {
      const result = generateNextGeneration(
        createInput(targetPopulationSize, 800 + targetPopulationSize),
      );

      expect(result.genomes).toHaveLength(targetPopulationSize);
      expect(result.eliteCarryovers.length + result.offspring.length).toBe(
        targetPopulationSize,
      );
    },
  );

  it("does not assign or copy fitness onto offspring", () => {
    const result = generateNextGeneration(createInput(10, 919));

    result.offspring.forEach((child) => {
      expect(Object.prototype.hasOwnProperty.call(child, "fitness")).toBe(
        false,
      );
    });
  });

  it("keeps PRNG state local to each operation", () => {
    const input = createInput(10, 1_001);
    const expected = generateNextGeneration(input);

    generateNextGeneration(createInput(24, 99_999));

    expect(generateNextGeneration(input)).toEqual(expected);
  });

  it("rejects a target smaller than the configured elite carryovers", () => {
    const parentGenomes = createParentGenomes(3);
    const input: GenerateNextGenerationInput = {
      selection: createSelection(parentGenomes, 2, 1),
      parentGenomes,
      seed: 1_111,
      policy: createPolicy(1),
    };

    expect(() => generateNextGeneration(input)).toThrow(
      "targetPopulationSize must not be smaller than elite carryover count.",
    );
  });

  it("delegates through the application use case", () => {
    const input = createInput(10, 1_212);
    const useCase = new GenerateNextGenerationUseCase();

    expect(useCase.execute(input)).toEqual(generateNextGeneration(input));
  });
});
