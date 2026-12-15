import { EvaluatePopulationFitnessUseCase } from "../../src/modules/evolution/application/evaluate-population-fitness.use-case";
import {
  evaluatePopulationFitness,
  type FitnessCandidate,
  type FitnessEligibilityReason,
} from "../../src/modules/evolution/domain/fitness-selection";
import {
  DEFAULT_FITNESS_POLICY,
  validateFitnessPolicy,
  type FitnessPolicy,
} from "../../src/modules/evolution/domain/fitness-policy";
import type {
  HistoricalEvaluationResult,
  PerformanceMetrics,
  RiskViolation,
} from "../../src/modules/evaluation/domain/historical-evaluation";

const initialCapital = 100_000;
const startTimestamp = new Date("2026-01-01T00:00:00.000Z");
const endTimestamp = new Date("2026-01-31T00:00:00.000Z");

interface CandidateOptions {
  readonly fingerprint?: string;
  readonly benchmarkReturn?: number;
  readonly riskViolations?: readonly RiskViolation[];
}

const createMetrics = (
  overrides: Partial<PerformanceMetrics> = {},
): PerformanceMetrics => ({
  initialCapital,
  finalEquity: 110_000,
  netPnl: 10_000,
  totalReturnDecimal: 0.1,
  maximumDrawdownDecimal: -0.1,
  tradeCount: 10,
  winningTrades: 6,
  losingTrades: 4,
  winRate: 0.6,
  averageWin: 2_000,
  averageLoss: -500,
  expectancyCurrencyPerTrade: 1_000,
  grossProfit: 12_000,
  grossLoss: -2_000,
  profitFactor: 3,
  averageHoldingBars: 3,
  exposureDecimal: 0.5,
  turnover: 200_000,
  ...overrides,
});

const createCandidate = (
  strategyId: string,
  metricOverrides: Partial<PerformanceMetrics> = {},
  options: CandidateOptions = {},
): FitnessCandidate => {
  const genomeFingerprint = options.fingerprint ?? `fingerprint-${strategyId}`;
  const evaluation: HistoricalEvaluationResult = {
    evaluationMode: "underlying_signal",
    genomeFingerprint,
    period: { startTimestamp, endTimestamp, barCount: 31 },
    trades: [],
    equityCurve: [],
    metrics: createMetrics(metricOverrides),
    benchmark: {
      totalReturnDecimal: options.benchmarkReturn ?? 0,
      maximumDrawdownDecimal: -0.08,
    },
    riskViolations: options.riskViolations ?? [],
  };

  return { strategyId, genomeFingerprint, evaluation };
};

const getEligibilityReasons = (
  result: ReturnType<typeof evaluatePopulationFitness>,
  strategyId: string,
): readonly FitnessEligibilityReason[] =>
  result.ineligible.find((candidate) => candidate.strategyId === strategyId)
    ?.eligibilityReasons ?? [];

describe("fitness policy", () => {
  it("accepts the centralized default weights and rejects invalid totals", () => {
    expect(() => validateFitnessPolicy(DEFAULT_FITNESS_POLICY)).not.toThrow();

    const invalidPolicy: FitnessPolicy = {
      ...DEFAULT_FITNESS_POLICY,
      weights: { ...DEFAULT_FITNESS_POLICY.weights, efficiency: 0.1 },
    };
    expect(() => validateFitnessPolicy(invalidPolicy)).toThrow(
      "Fitness weights must sum to 1.",
    );
  });

  it("rejects selection fractions whose sum exceeds the population", () => {
    const invalidPolicy: FitnessPolicy = {
      ...DEFAULT_FITNESS_POLICY,
      eliteFraction: 0.6,
      survivorFraction: 0.5,
    };
    expect(() => validateFitnessPolicy(invalidPolicy)).toThrow(
      "eliteFraction and survivorFraction must not exceed 1.",
    );
  });
});

describe("population fitness and selection", () => {
  it("does not let the highest-return strategy win on return alone", () => {
    const highReturnHighDrawdown = createCandidate("strategy-a", {
      totalReturnDecimal: 0.3,
      maximumDrawdownDecimal: -0.34,
      expectancyCurrencyPerTrade: 100,
      profitFactor: 1.2,
      exposureDecimal: 0.9,
    });
    const balancedStrategy = createCandidate("strategy-b", {
      totalReturnDecimal: 0.2,
      maximumDrawdownDecimal: -0.05,
      expectancyCurrencyPerTrade: 300,
      profitFactor: 2,
      exposureDecimal: 0.2,
    });

    const result = evaluatePopulationFitness([
      highReturnHighDrawdown,
      balancedStrategy,
    ]);

    expect(result.ranked.map((candidate) => candidate.strategyId)).toEqual([
      "strategy-b",
      "strategy-a",
    ]);
    expect(result.ranked[0]?.fitness).toBeGreaterThan(
      result.ranked[1]?.fitness ?? 1,
    );
  });

  it("uses benchmark-relative return evidence", () => {
    const higherAbsoluteReturn = createCandidate(
      "higher-absolute",
      { totalReturnDecimal: 0.2 },
      { benchmarkReturn: 0.18 },
    );
    const higherExcessReturn = createCandidate(
      "higher-excess",
      { totalReturnDecimal: 0.15 },
      { benchmarkReturn: 0.05 },
    );

    const result = evaluatePopulationFitness([
      higherAbsoluteReturn,
      higherExcessReturn,
    ]);
    const absolute = result.ranked.find(
      (candidate) => candidate.strategyId === "higher-absolute",
    );
    const excess = result.ranked.find(
      (candidate) => candidate.strategyId === "higher-excess",
    );

    expect(absolute?.raw?.excessReturn).toBeCloseTo(0.02);
    expect(excess?.raw?.excessReturn).toBeCloseTo(0.1);
    expect(excess?.normalized?.excessReturn).toBeGreaterThan(
      absolute?.normalized?.excessReturn ?? 1,
    );
  });

  it("rewards lower absolute drawdown after normalization", () => {
    const shallow = createCandidate("shallow", {
      maximumDrawdownDecimal: -0.05,
    });
    const deep = createCandidate("deep", {
      maximumDrawdownDecimal: -0.25,
    });

    const result = evaluatePopulationFitness([deep, shallow]);
    const shallowResult = result.ranked.find(
      (candidate) => candidate.strategyId === "shallow",
    );
    const deepResult = result.ranked.find(
      (candidate) => candidate.strategyId === "deep",
    );

    expect(shallowResult?.normalized?.drawdown).toBe(1);
    expect(deepResult?.normalized?.drawdown).toBe(0);
  });

  it("applies every eligibility gate and rejects non-finite evidence", () => {
    const violation: RiskViolation = {
      code: "invalid_position_size",
      message: "Fixture risk violation.",
    };
    const result = evaluatePopulationFitness([
      createCandidate("insufficient", { tradeCount: 2 }),
      createCandidate("drawdown", { maximumDrawdownDecimal: -0.5 }),
      createCandidate("expectancy", { expectancyCurrencyPerTrade: -1 }),
      createCandidate("risk", {}, { riskViolations: [violation] }),
      createCandidate("invalid", { totalReturnDecimal: Number.NaN }),
    ]);

    expect(result.ranked).toHaveLength(0);
    expect(getEligibilityReasons(result, "insufficient")).toContain(
      "minimum_trade_count_not_met",
    );
    expect(getEligibilityReasons(result, "drawdown")).toContain(
      "maximum_drawdown_exceeded",
    );
    expect(getEligibilityReasons(result, "expectancy")).toContain(
      "positive_expectancy_required",
    );
    expect(getEligibilityReasons(result, "risk")).toContain(
      "risk_violation_present",
    );
    expect(getEligibilityReasons(result, "invalid")).toContain(
      "invalid_metrics",
    );
    result.ineligible.forEach((candidate) => {
      expect(candidate.fitness).toBeNull();
      expect(candidate.selectionStatus).toBe("ineligible");
    });
  });

  it("retains only the highest-ranked duplicate genome", () => {
    const fingerprint = "shared-fingerprint";
    const weaker = createCandidate(
      "weaker-clone",
      { totalReturnDecimal: 0.05, expectancyCurrencyPerTrade: 100 },
      { fingerprint },
    );
    const stronger = createCandidate(
      "stronger-clone",
      { totalReturnDecimal: 0.2, expectancyCurrencyPerTrade: 500 },
      { fingerprint },
    );

    const result = evaluatePopulationFitness([weaker, stronger]);

    expect(result.ranked.map((candidate) => candidate.strategyId)).toEqual([
      "stronger-clone",
    ]);
    expect(getEligibilityReasons(result, "weaker-clone")).toEqual([
      "duplicate_genome",
    ]);
  });

  it("uses explicit fingerprint and strategy identity tie-breakers", () => {
    const later = createCandidate("strategy-z", {}, { fingerprint: "fp-z" });
    const earlier = createCandidate("strategy-a", {}, { fingerprint: "fp-a" });

    const first = evaluatePopulationFitness([later, earlier]);
    const second = evaluatePopulationFitness([earlier, later]);

    expect(first.ranked.map((candidate) => candidate.strategyId)).toEqual([
      "strategy-a",
      "strategy-z",
    ]);
    expect(second.ranked).toEqual(first.ranked);
  });

  it.each([1, 2, 5, 10, 17, 24])(
    "reconciles selection counts for %i eligible candidates",
    (populationSize) => {
      const candidates = Array.from({ length: populationSize }, (_, index) =>
        createCandidate(`strategy-${index}`, {
          totalReturnDecimal: 0.05 + index / 1_000,
          expectancyCurrencyPerTrade: 100 + index,
        }),
      );

      const result = evaluatePopulationFitness(candidates);
      const expectedEliteCount = Math.max(
        1,
        Math.floor(populationSize * DEFAULT_FITNESS_POLICY.eliteFraction),
      );
      const expectedSurvivorCount = Math.min(
        populationSize - expectedEliteCount,
        Math.floor(populationSize * DEFAULT_FITNESS_POLICY.survivorFraction),
      );

      expect(result.elites).toHaveLength(expectedEliteCount);
      expect(result.survivors).toHaveLength(expectedSurvivorCount);
      expect(result.eliminated).toHaveLength(
        populationSize - expectedEliteCount - expectedSurvivorCount,
      );
      expect(result.ineligible).toHaveLength(0);
      expect(
        result.elites.length +
          result.survivors.length +
          result.eliminated.length +
          result.ineligible.length,
      ).toBe(populationSize);
    },
  );

  it("uses full normalized evidence for one eligible candidate", () => {
    const result = evaluatePopulationFitness([
      createCandidate("only-candidate", { profitFactor: null }),
    ]);
    const candidate = result.ranked[0];

    expect(candidate?.fitness).toBeCloseTo(1);
    expect(candidate?.raw?.profitFactor).toBe(
      DEFAULT_FITNESS_POLICY.profitFactorCap,
    );
    Object.values(candidate?.normalized ?? {}).forEach((value) => {
      expect(value).toBe(1);
    });
  });

  it("keeps every component and final fitness finite and within range", () => {
    const result = evaluatePopulationFitness([
      createCandidate("first", {
        totalReturnDecimal: -0.02,
        expectancyCurrencyPerTrade: 10,
      }),
      createCandidate("second", {
        totalReturnDecimal: 0.08,
        expectancyCurrencyPerTrade: 100,
      }),
      createCandidate("third", {
        totalReturnDecimal: 0.2,
        maximumDrawdownDecimal: 0,
        expectancyCurrencyPerTrade: 500,
        exposureDecimal: 0,
        profitFactor: null,
      }),
    ]);

    result.ranked.forEach((candidate) => {
      expect(Number.isFinite(candidate.fitness)).toBe(true);
      expect(candidate.fitness).toBeGreaterThanOrEqual(0);
      expect(candidate.fitness).toBeLessThanOrEqual(1);
      Object.values(candidate.normalized ?? {}).forEach((value) => {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      });
    });
  });

  it("is deterministic through both the domain and application APIs", () => {
    const candidates = [
      createCandidate("one", { totalReturnDecimal: 0.08 }),
      createCandidate("two", { totalReturnDecimal: 0.12 }),
      createCandidate("three", { totalReturnDecimal: 0.1 }),
    ];
    const useCase = new EvaluatePopulationFitnessUseCase();
    const domainResult = evaluatePopulationFitness(candidates);

    expect(evaluatePopulationFitness(candidates)).toEqual(domainResult);
    expect(useCase.execute(candidates)).toEqual(domainResult);
  });
});
