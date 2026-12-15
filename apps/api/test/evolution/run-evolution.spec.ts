import { RunEvolutionUseCase } from "../../src/modules/evolution/application/run-evolution.use-case";
import {
  deriveGenerationSeed,
  type EvolutionStrategyCandidate,
  type RunEvolutionInput,
} from "../../src/modules/evolution/domain/evolution-run";
import {
  DEFAULT_EVOLUTION_POLICY,
  type EvolutionPolicy,
} from "../../src/modules/evolution/domain/evolution-policy";
import {
  DEFAULT_FITNESS_POLICY,
  type FitnessPolicy,
} from "../../src/modules/evolution/domain/fitness-policy";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";

const createGenome = (
  index: number,
  isSignalEnabled = true,
): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction: "bullish" },
  regime: { trend: "any", volatility: "any" },
  entry: {
    rsi: { enabled: false, period: 14 + index, min: 30, max: 70 },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 8 + index,
      slowPeriod: 30 + index,
    },
    momentum: {
      enabled: false,
      lookback: 5 + index,
      minimumReturnPct: 1,
    },
    breakout: { enabled: isSignalEnabled, lookback: 2 + index },
    volume: { enabled: false, lookback: 10 + index, minimumMultiplier: 1 },
    volatility: { atrPeriod: 14 + index },
  },
  option: {
    structure: "long_call",
    minDte: 7 + index,
    maxDte: 30 + index,
    targetDelta: 0.45 + index * 0.01,
    maxBidAskSpreadPct: 5 + index,
  },
  risk: {
    maxCapitalPct: 5 + index,
    maxLossPct: 5,
    stopLossPct: 50,
    takeProfitPct: 100,
    maxOpenPositions: 1 + index,
  },
  exit: { maxHoldingDays: 3 + index, exitDte: 1 + index },
});

const createInitialPopulation = (
  size = 4,
  isSignalEnabled = true,
): readonly EvolutionStrategyCandidate[] =>
  Array.from({ length: size }, (_, index) => {
    const genome = createGenome(index, isSignalEnabled);
    return {
      strategyId: `G00-S${String(index + 1).padStart(3, "0")}`,
      generationIndex: 0,
      origin: "initial",
      genome,
      genomeFingerprint: calculateGenomeFingerprint(genome),
      parentIds: [],
      mutations: [],
    };
  });

const createTrendingBars = (size = 80): readonly MarketBar[] =>
  Array.from({ length: size }, (_, index) => {
    const open = 100 + index;
    return {
      timestamp: new Date(Date.UTC(2026, 0, index + 1)),
      open,
      high: open + 2,
      low: open - 1,
      close: open + 1,
      volume: 1_000 + index,
    };
  });

const fitnessPolicy: FitnessPolicy = {
  ...DEFAULT_FITNESS_POLICY,
  minimumTrades: 1,
  maximumDrawdownDecimal: 1,
  eliteFraction: 0.25,
  survivorFraction: 0.5,
};

const evolutionPolicy: EvolutionPolicy = {
  ...DEFAULT_EVOLUTION_POLICY,
  targetPopulationSize: 6,
  mutationProbability: 1,
  mutationStrength: 0.05,
  maxMutationAttempts: 30,
  maxOffspringAttempts: 400,
};

const createInput = (
  generations: number,
  seed = 42_017,
): RunEvolutionInput => ({
  initialPopulation: createInitialPopulation(),
  bars: createTrendingBars(),
  generations,
  initialCapital: 100_000,
  transactionCostBps: 1,
  slippageBps: 1,
  fitnessPolicy,
  evolutionPolicy,
  seed,
});

describe("multi-generation evolution orchestration", () => {
  it("evaluates, selects, reproduces, and evaluates a second generation", () => {
    const result = new RunEvolutionUseCase().execute(createInput(2));
    const firstGeneration = result.generations[0];
    const finalGeneration = result.generations[1];

    expect(result.status).toBe("completed");
    expect(result.completedGenerations).toBe(2);
    expect(firstGeneration?.evaluatedStrategies).toHaveLength(4);
    expect(firstGeneration?.selection.ranked.length).toBeGreaterThan(0);
    expect(firstGeneration?.nextGeneration?.genomes).toHaveLength(6);
    expect(finalGeneration?.evaluatedStrategies).toHaveLength(6);
    expect(finalGeneration?.nextGeneration).toBeUndefined();
    expect(result.championCandidate?.generationIndex).toBe(1);
    expect(result.championCandidate?.strategyId).toBe(
      finalGeneration?.bestStrategy?.strategy.strategyId,
    );
  });

  it("completes a multi-generation run with exact populations and valid lineage", () => {
    const result = new RunEvolutionUseCase().execute(createInput(4, 51_051));

    expect(result.status).toBe("completed");
    expect(result.generations).toHaveLength(4);
    expect(
      result.generations.map(({ populationSize }) => populationSize),
    ).toEqual([4, 6, 6, 6]);
    expect(new Set(result.generations.map(({ seed }) => seed)).size).toBe(4);

    result.generations.slice(0, -1).forEach((generation, index) => {
      const parentIds = new Set(
        generation.evaluatedStrategies.map(
          ({ strategy }) => strategy.strategyId,
        ),
      );
      expect(generation.nextGeneration?.genomes).toHaveLength(6);
      generation.nextGeneration?.offspring.forEach((offspring) => {
        offspring.parentIds.forEach((parentId) => {
          expect(parentIds.has(parentId)).toBe(true);
        });
        offspring.crossover.inheritedBlocks.forEach((contribution) => {
          expect(offspring.parentIds).toContain(contribution.sourceParentId);
        });
      });
      expect(generation.seed).toBe(deriveGenerationSeed(51_051, index));
    });
  });

  it("is deep-equal for the same run seed and varies for known different seeds", () => {
    const useCase = new RunEvolutionUseCase();
    const first = useCase.execute(createInput(3, 71_071));
    const repeat = useCase.execute(createInput(3, 71_071));
    const different = useCase.execute(createInput(3, 72_072));

    expect(repeat).toEqual(first);
    expect(
      different.generations[0]?.nextGeneration?.offspring.map(
        ({ genomeFingerprint }) => genomeFingerprint,
      ),
    ).not.toEqual(
      first.generations[0]?.nextGeneration?.offspring.map(
        ({ genomeFingerprint }) => genomeFingerprint,
      ),
    );
  });

  it("stops cleanly when every strategy is ineligible for reproduction", () => {
    const input: RunEvolutionInput = {
      ...createInput(3),
      initialPopulation: createInitialPopulation(4, false),
    };
    const result = new RunEvolutionUseCase().execute(input);

    expect(result.status).toBe("population_extinct");
    expect(result.completedGenerations).toBe(1);
    expect(result.generations).toHaveLength(1);
    expect(result.generations[0]?.selection.ineligible).toHaveLength(4);
    expect(result.generations[0]?.nextGeneration).toBeUndefined();
    expect(result.championCandidate).toBeNull();
  });

  it("does not manufacture a champion when the final generation has no eligible strategy", () => {
    const result = new RunEvolutionUseCase().execute({
      ...createInput(1),
      initialPopulation: createInitialPopulation(4, false),
    });

    expect(result.status).toBe("completed");
    expect(result.completedGenerations).toBe(1);
    expect(result.generations[0]?.bestStrategy).toBeNull();
    expect(result.championCandidate).toBeNull();
  });

  it("selects the champion only from the final population-relative ranking", () => {
    const result = new RunEvolutionUseCase().execute(createInput(3, 81_081));
    const finalGeneration = result.generations.at(-1);
    const earlierIds = new Set(
      result.generations
        .slice(0, -1)
        .flatMap(({ evaluatedStrategies }) =>
          evaluatedStrategies.map(({ strategy }) => strategy.strategyId),
        ),
    );

    expect(result.championCandidate?.generationIndex).toBe(2);
    expect(result.championCandidate?.strategyId).toBe(
      finalGeneration?.bestStrategy?.strategy.strategyId,
    );
    expect(earlierIds.has(result.championCandidate?.strategyId ?? "")).toBe(
      false,
    );
  });

  it("preserves elite carryover identity and gives offspring fresh evidence", () => {
    const result = new RunEvolutionUseCase().execute(createInput(2, 91_091));
    const firstGeneration = result.generations[0];
    const secondGeneration = result.generations[1];
    const carriedElite = firstGeneration?.nextGeneration?.eliteCarryovers[0];
    const carriedEvaluation = secondGeneration?.evaluatedStrategies.find(
      ({ strategy }) =>
        strategy.genomeFingerprint === carriedElite?.genomeFingerprint,
    );
    const offspring = firstGeneration?.nextGeneration?.offspring[0];
    const offspringEvaluation = secondGeneration?.evaluatedStrategies.find(
      ({ strategy }) =>
        strategy.genomeFingerprint === offspring?.genomeFingerprint,
    );

    expect(carriedEvaluation?.strategy.origin).toBe("elite_carryover");
    expect(carriedEvaluation?.strategy.parentIds).toEqual([
      carriedElite?.sourceStrategyId,
    ]);
    expect(carriedEvaluation?.strategy.crossover).toBeUndefined();
    expect(carriedEvaluation?.strategy.mutations).toEqual([]);
    expect(
      Object.prototype.hasOwnProperty.call(offspring ?? {}, "fitness"),
    ).toBe(false);
    expect(offspringEvaluation?.evaluation.genomeFingerprint).toBe(
      offspring?.genomeFingerprint,
    );
    expect(offspringEvaluation?.fitness.fitness).not.toBeNull();
  });

  it("retains evaluation and fitness evidence for eliminated strategies", () => {
    const result = new RunEvolutionUseCase().execute(createInput(2, 101_101));
    const firstGeneration = result.generations[0];

    expect(firstGeneration?.selection.eliminated.length).toBeGreaterThan(0);
    firstGeneration?.selection.eliminated.forEach((eliminated) => {
      const audited = firstGeneration.evaluatedStrategies.find(
        ({ strategy }) => strategy.strategyId === eliminated.strategyId,
      );
      expect(audited?.evaluation.evaluationMode).toBe("underlying_signal");
      expect(audited?.fitness.selectionStatus).toBe("eliminated");
      expect(audited?.fitness.raw).not.toBeNull();
      expect(audited?.fitness.normalized).not.toBeNull();
    });
  });

  it("does not mutate the initial population, bars, or policies", () => {
    const input = createInput(3, 111_111);
    const initialPopulationSnapshot = JSON.stringify(input.initialPopulation);
    const barsSnapshot = JSON.stringify(input.bars);
    const fitnessPolicySnapshot = JSON.stringify(input.fitnessPolicy);
    const evolutionPolicySnapshot = JSON.stringify(input.evolutionPolicy);

    new RunEvolutionUseCase().execute(input);

    expect(JSON.stringify(input.initialPopulation)).toBe(
      initialPopulationSnapshot,
    );
    expect(JSON.stringify(input.bars)).toBe(barsSnapshot);
    expect(JSON.stringify(input.fitnessPolicy)).toBe(fitnessPolicySnapshot);
    expect(JSON.stringify(input.evolutionPolicy)).toBe(evolutionPolicySnapshot);
  });

  it("preserves the canonical next-bar-open no-lookahead convention", () => {
    const bars: readonly MarketBar[] = [
      {
        timestamp: new Date("2026-01-01T00:00:00.000Z"),
        open: 100,
        high: 101,
        low: 99,
        close: 100,
        volume: 1_000,
      },
      {
        timestamp: new Date("2026-01-02T00:00:00.000Z"),
        open: 100,
        high: 102,
        low: 99,
        close: 101,
        volume: 1_000,
      },
      {
        timestamp: new Date("2026-01-03T00:00:00.000Z"),
        open: 101,
        high: 105,
        low: 100,
        close: 104,
        volume: 1_000,
      },
      {
        timestamp: new Date("2026-01-04T00:00:00.000Z"),
        open: 103,
        high: 106,
        low: 102,
        close: 105,
        volume: 1_000,
      },
    ];
    const genome = createGenome(0);
    const strategy: EvolutionStrategyCandidate = {
      strategyId: "G00-S001",
      generationIndex: 0,
      origin: "initial",
      genome,
      genomeFingerprint: calculateGenomeFingerprint(genome),
      parentIds: [],
      mutations: [],
    };
    const result = new RunEvolutionUseCase().execute({
      ...createInput(1),
      initialPopulation: [strategy],
      bars,
      fitnessPolicy: {
        ...fitnessPolicy,
        minimumTrades: 0,
        requirePositiveExpectancy: false,
      },
    });
    const trade =
      result.generations[0]?.evaluatedStrategies[0]?.evaluation.trades[0];

    expect(trade?.entryTimestamp).toEqual(bars[3]?.timestamp);
    expect(trade?.entryPrice).toBeGreaterThan(bars[3]?.open ?? 0);
  });

  it("rejects duplicate initial genomes instead of silently removing them", () => {
    const population = createInitialPopulation(2);
    const first = population[0];
    const second = population[1];
    if (first === undefined || second === undefined) {
      throw new Error("The fixture requires two strategies.");
    }
    const duplicate: EvolutionStrategyCandidate = {
      ...second,
      genome: first.genome,
      genomeFingerprint: first.genomeFingerprint,
    };

    expect(() =>
      new RunEvolutionUseCase().execute({
        ...createInput(1),
        initialPopulation: [first, duplicate],
      }),
    ).toThrow("Evolution populations must not contain duplicate genomes.");
  });
});
