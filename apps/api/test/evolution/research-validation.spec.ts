// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { RunValidatedEvolutionUseCase } from "../../src/modules/evolution/application/run-validated-evolution.use-case";
import {
  assessCandidateValidation,
  calculateReturnDegradation,
  calculateReturnPerBar,
} from "../../src/modules/evolution/domain/candidate-validation";
import {
  DEFAULT_CHRONOLOGICAL_SPLIT_POLICY,
  splitChronologicalBars,
  validateChronologicalSplitPolicy,
} from "../../src/modules/evolution/domain/chronological-split";
import {
  DEFAULT_EVOLUTION_POLICY,
  type EvolutionPolicy,
} from "../../src/modules/evolution/domain/evolution-policy";
import type { EvolutionStrategyCandidate } from "../../src/modules/evolution/domain/evolution-run";
import {
  DEFAULT_FITNESS_POLICY,
  type FitnessPolicy,
} from "../../src/modules/evolution/domain/fitness-policy";
import type { RunValidatedEvolutionInput } from "../../src/modules/evolution/domain/research-validation";
import {
  DEFAULT_VALIDATION_POLICY,
  DEFAULT_WALK_FORWARD_POLICY,
  type ValidationPolicy,
  type WalkForwardPolicy,
} from "../../src/modules/evolution/domain/validation-policy";
import { runWalkForwardValidation } from "../../src/modules/evolution/domain/walk-forward-validation";
import type {
  HistoricalEvaluationResult,
  PerformanceMetrics,
} from "../../src/modules/evaluation/domain/historical-evaluation";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { RegimeRobustnessPolicy } from "../../src/modules/evolution/domain/regime-robustness";
import { MarketRegimeClassifierPolicy } from "../../src/modules/evolution/domain/market-regime";

const createGenome = (stopLossPct = 20): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "breakout", direction: "bullish" },
  regime: { trend: "any", volatility: "any" },
  entry: {
    rsi: { enabled: false, period: 14, min: 30, max: 70 },
    movingAverage: {
      enabled: false,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: { enabled: false, lookback: 5, minimumReturnPct: 1 },
    breakout: { enabled: true, lookback: 2 },
    volume: { enabled: false, lookback: 10, minimumMultiplier: 1 },
    volatility: { atrPeriod: 14 },
  },
  option: {
    structure: "long_call",
    minDte: 7,
    maxDte: 30,
    targetDelta: 0.5,
    maxBidAskSpreadPct: 5,
  },
  risk: {
    maxCapitalPct: 10,
    maxLossPct: 5,
    stopLossPct,
    takeProfitPct: 100,
    maxOpenPositions: 1,
  },
  exit: { maxHoldingDays: 3, exitDte: 1 },
});

const createInitialStrategy = (): EvolutionStrategyCandidate => {
  const genome = createGenome();
  return {
    strategyId: "G00-S001",
    generationIndex: 0,
    origin: "initial",
    genome,
    genomeFingerprint: calculateGenomeFingerprint(genome),
    parentIds: [],
    mutations: [],
  };
};

const createBarsFromSteps = (
  steps: readonly number[],
): readonly MarketBar[] => {
  let previousClose = 100;
  return steps.map((step, index) => {
    const open = previousClose;
    const close = open + step;
    const bar: MarketBar = {
      timestamp: new Date(Date.UTC(2026, 0, index + 1)),
      open,
      high: Math.max(open, close) + 1,
      low: Math.min(open, close) - 1,
      close,
      volume: 1_000 + index,
    };
    previousClose = close;
    return bar;
  });
};

const repeatStep = (count: number, step: number): readonly number[] =>
  Array.from({ length: count }, () => step);

const robustBars = (): readonly MarketBar[] =>
  createBarsFromSteps(repeatStep(100, 1));

const overfitBars = (): readonly MarketBar[] =>
  createBarsFromSteps([
    ...repeatStep(60, 1),
    ...repeatStep(20, -2),
    ...repeatStep(20, 1),
  ]);

const alternateFutureBars = (): readonly MarketBar[] =>
  createBarsFromSteps([...repeatStep(60, 1), ...repeatStep(40, -2)]);

const alternateTestBars = (): readonly MarketBar[] =>
  createBarsFromSteps([...repeatStep(80, 1), ...repeatStep(20, -2)]);

const fitnessPolicy: FitnessPolicy = {
  ...DEFAULT_FITNESS_POLICY,
  minimumTrades: 1,
  maximumDrawdownDecimal: 1,
  eliteFraction: 0.25,
  survivorFraction: 0.5,
};

const evolutionPolicy: EvolutionPolicy = {
  ...DEFAULT_EVOLUTION_POLICY,
  targetPopulationSize: 4,
  mutationProbability: 1,
  maxMutationAttempts: 30,
  maxOffspringAttempts: 300,
};

const validationPolicy: ValidationPolicy = {
  ...DEFAULT_VALIDATION_POLICY,
  minimumValidationTrades: 1,
  maximumDrawdownDecimal: 1,
  maximumPerformanceDegradation: 10,
};

const walkForwardPolicy: WalkForwardPolicy = {
  ...DEFAULT_WALK_FORWARD_POLICY,
  numberOfFolds: 3,
  initialTrainingFraction: 0.4,
  minimumFolds: 3,
  minimumPositiveReturnFraction: 1,
  minimumPositiveExpectancyFraction: 1,
  maximumFoldDrawdownDecimal: 1,
};

const regimeClassifierPolicy: MarketRegimeClassifierPolicy = {
  fastEmaPeriod: 3,
  slowEmaPeriod: 8,
  minimumTrendSeparationDecimal: 0.002,
  atrPeriod: 3,
  volatilityBaselineLookback: 6,
  lowVolatilityMultiplier: 0.75,
  highVolatilityMultiplier: 1.25,
};

const regimePolicy: RegimeRobustnessPolicy = {
  minimumTradesPerObservedRegime: 3,
  minimumObservedRegimes: 3,
  maximumRegimeDrawdownDecimal: 0.2,
  minimumRegimeExpectancy: 0,
  maximumLosingRegimeFraction: 0.5,
  maximumSingleRegimeDependencyFraction: 0.8,
};

const createPipelineInput = (
  bars: readonly MarketBar[],
  seed = 50_500,
): RunValidatedEvolutionInput => ({
  initialPopulation: [createInitialStrategy()],
  bars,
  generations: 1,
  initialCapital: 100_000,
  transactionCostBps: 0,
  slippageBps: 0,
  splitPolicy: DEFAULT_CHRONOLOGICAL_SPLIT_POLICY,
  fitnessPolicy,
  evolutionPolicy,
  validationPolicy,
  walkForwardPolicy,
  regimeClassifierPolicy,
  regimePolicy,
  seed,
});

const createMetrics = (
  overrides: Partial<PerformanceMetrics> = {},
): PerformanceMetrics => ({
  initialCapital: 100_000,
  finalEquity: 110_000,
  netPnl: 10_000,
  totalReturnDecimal: 0.1,
  maximumDrawdownDecimal: -0.1,
  tradeCount: 5,
  winningTrades: 3,
  losingTrades: 2,
  winRate: 0.6,
  averageWin: 4_000,
  averageLoss: -1_000,
  expectancyCurrencyPerTrade: 2_000,
  grossProfit: 12_000,
  grossLoss: -2_000,
  profitFactor: 6,
  averageHoldingBars: 3,
  exposureDecimal: 0.5,
  turnover: 100_000,
  ...overrides,
});

const createEvaluation = (
  metrics: PerformanceMetrics,
): HistoricalEvaluationResult => ({
  evaluationMode: "underlying_signal",
  genomeFingerprint: "fixture-fingerprint",
  period: {
    startTimestamp: new Date("2026-01-01T00:00:00.000Z"),
    endTimestamp: new Date("2026-01-31T00:00:00.000Z"),
    barCount: 31,
  },
  trades: [],
  equityCurve: [],
  metrics,
  benchmark: {
    totalReturnDecimal: 0.05,
    maximumDrawdownDecimal: -0.08,
  },
  riskViolations: [],
});

describe("research validation domain", () => {
  it("splits every bar once in exact chronological order", () => {
    const bars = createBarsFromSteps(repeatStep(10, 1));
    const split = splitChronologicalBars(bars);

    expect(split.training.bars).toHaveLength(6);
    expect(split.validation.bars).toHaveLength(2);
    expect(split.test.bars).toHaveLength(2);
    expect([
      ...split.training.bars,
      ...split.validation.bars,
      ...split.test.bars,
    ]).toEqual(bars);
    expect(split.training.period.endTimestamp).toEqual(bars[5]?.timestamp);
    expect(split.validation.period.startTimestamp).toEqual(bars[6]?.timestamp);
    expect(split.test.period.startTimestamp).toEqual(bars[8]?.timestamp);
  });

  it("validates split fractions and rejects non-chronological bars", () => {
    expect(() =>
      validateChronologicalSplitPolicy(DEFAULT_CHRONOLOGICAL_SPLIT_POLICY),
    ).not.toThrow();
    expect(() =>
      validateChronologicalSplitPolicy({
        trainingFraction: 0.5,
        validationFraction: 0.3,
        testFraction: 0.3,
      }),
    ).toThrow("Chronological split fractions must sum to 1.");

    const bars = createBarsFromSteps(repeatStep(10, 1));
    const reversed = [bars[1], bars[0], ...bars.slice(2)].filter(
      (bar): bar is MarketBar => bar !== undefined,
    );
    expect(() => splitChronologicalBars(reversed)).toThrow(
      "Historical bars must have strictly increasing timestamps.",
    );
  });

  it("calculates safe degradation for positive, improved, zero, and negative training returns", () => {
    expect(calculateReturnDegradation(0.2, 0.1, 1e-12)).toBeCloseTo(0.5);
    expect(calculateReturnDegradation(0.2, 0.3, 1e-12)).toBeCloseTo(-0.5);
    expect(calculateReturnDegradation(0, 0.1, 1e-12)).toBeNull();
    expect(calculateReturnDegradation(-0.1, -0.2, 1e-12)).toBeNull();
  });

  it("returns every applicable validation failure as structured evidence", () => {
    const training = createEvaluation(
      createMetrics({ totalReturnDecimal: 0.2 }),
    );
    const validation = createEvaluation(
      createMetrics({
        totalReturnDecimal: -0.1,
        maximumDrawdownDecimal: -0.5,
        tradeCount: 1,
        expectancyCurrencyPerTrade: -500,
        profitFactor: 0.5,
      }),
    );
    const result = assessCandidateValidation(
      "strategy-1",
      training,
      validation,
      {
        ...DEFAULT_VALIDATION_POLICY,
        minimumValidationTrades: 3,
        maximumDrawdownDecimal: 0.25,
        minimumProfitFactor: 1,
        maximumPerformanceDegradation: 1,
      },
    );
    const expectedReturnDegradation = calculateReturnDegradation(
      calculateReturnPerBar(
        training.metrics.totalReturnDecimal,
        training.period.barCount,
      ),
      calculateReturnPerBar(
        validation.metrics.totalReturnDecimal,
        validation.period.barCount,
      ),
      DEFAULT_VALIDATION_POLICY.degradationEpsilon,
    );

    if (expectedReturnDegradation === null) {
      throw new Error("Expected a positive training-return baseline.");
    }

    expect(result.passed).toBe(false);
    expect(result.failureReasons).toEqual([
      "insufficient_validation_trades",
      "negative_validation_return",
      "negative_validation_expectancy",
      "validation_drawdown_exceeded",
      "validation_profit_factor_below_minimum",
      "performance_degradation_exceeded",
    ]);
    expect(result.degradation.returnDegradation).toBeCloseTo(
      expectedReturnDegradation,
      12,
    );
    expect(result.degradation.drawdownChange).toBeCloseTo(0.4);
    expect(result.degradation.expectancyChange).toBe(-2_500);
  });

  it("creates expanding walk-forward folds and exact aggregate evidence", () => {
    const bars = createBarsFromSteps(repeatStep(20, 1));
    const result = runWalkForwardValidation({
      genome: createGenome(),
      bars,
      initialCapital: 100_000,
      transactionCostBps: 0,
      slippageBps: 0,
      policy: walkForwardPolicy,
    });
    const foldReturns = result.folds.map(
      ({ evaluation }) => evaluation.metrics.totalReturnDecimal,
    );

    expect(result.folds).toHaveLength(3);
    expect(
      result.folds.map(({ trainingPeriod }) => trainingPeriod.barCount),
    ).toEqual([8, 12, 16]);
    expect(
      result.folds.map(({ validationPeriod }) => validationPeriod.barCount),
    ).toEqual([4, 4, 4]);
    expect(result.folds[0]?.validationPeriod.startTimestamp).toEqual(
      bars[8]?.timestamp,
    );
    expect(result.summary.foldCount).toBe(3);
    expect(result.summary.positiveReturnFraction).toBe(1);
    expect(result.summary.positiveExpectancyFraction).toBe(1);
    expect(result.summary.averageReturnDecimal).toBeCloseTo(
      foldReturns.reduce((sum, value) => sum + value, 0) / 3,
    );
    expect(result.summary.worstReturnDecimal).toBeCloseTo(
      Math.min(...foldReturns),
    );
    expect(result.passed).toBe(true);
  });

  it("does not average away a catastrophic fold drawdown", () => {
    const bars = createBarsFromSteps([
      ...repeatStep(12, 1),
      1,
      1,
      1,
      1,
      -25,
      1,
      ...repeatStep(6, 1),
    ]);
    const result = runWalkForwardValidation({
      genome: createGenome(10),
      bars,
      initialCapital: 100_000,
      transactionCostBps: 0,
      slippageBps: 0,
      policy: {
        ...walkForwardPolicy,
        initialTrainingFraction: 0.25,
        minimumPositiveReturnFraction: 0.5,
        minimumPositiveExpectancyFraction: 0.5,
        maximumFoldDrawdownDecimal: 0.005,
      },
    });

    expect(
      result.folds.some(
        ({ evaluation }) =>
          Math.abs(evaluation.metrics.maximumDrawdownDecimal) > 0.005,
      ),
    ).toBe(true);
    expect(result.failureReasons).toContain("catastrophic_fold_drawdown");
    expect(result.passed).toBe(false);
  });
});

describe("validated evolution research pipeline", () => {
  it("prevents validation and test futures from leaking into TRAIN evolution", () => {
    const useCase = new RunValidatedEvolutionUseCase();
    const first = useCase.execute(createPipelineInput(robustBars(), 61_061));
    const alteredFuture = useCase.execute(
      createPipelineInput(alternateFutureBars(), 61_061),
    );

    expect(first.datasetPeriods.training.barCount).toBe(60);
    expect(first.evolution).toEqual(alteredFuture.evolution);
    expect(first.candidateValidation).not.toEqual(
      alteredFuture.candidateValidation,
    );
  });

  it("rejects a provisional strategy that collapses out of sample", () => {
    const result = new RunValidatedEvolutionUseCase().execute(
      createPipelineInput(overfitBars()),
    );

    expect(result.evolution.championCandidate).not.toBeNull();
    expect(result.status).toBe("validation_failed");
    expect(result.candidateValidation?.passed).toBe(false);
    expect(result.candidateValidation?.failureReasons).toContain(
      "insufficient_validation_trades",
    );
    expect(result.validatedChampionCandidate).toBeNull();
    expect(result.sealedTest).toBeNull();
  });

  it("qualifies one robust provisional candidate with validation, folds, and sealed evidence", () => {
    const result = new RunValidatedEvolutionUseCase().execute(
      createPipelineInput(robustBars()),
    );

    expect(result.status).toBe("validated");
    expect(result.datasetPeriods).toMatchObject({
      training: { barCount: 60 },
      validation: { barCount: 20 },
      test: { barCount: 20 },
    });
    expect(result.candidateValidation?.passed).toBe(true);
    expect(result.walkForward?.passed).toBe(true);
    expect(result.sealedTest?.evaluation.period.barCount).toBe(20);
    expect(result.sealedTest?.evaluation.evaluationMode).toBe(
      "underlying_signal",
    );
    expect(
      result.validatedChampionCandidate?.provisionalCandidate.genomeFingerprint,
    ).toBe(result.evolution.championCandidate?.genomeFingerprint);
    expect(result.validatedChampionCandidate?.validation.passed).toBe(true);
  });

  it("keeps selection and validation unchanged when only sealed TEST changes", () => {
    const useCase = new RunValidatedEvolutionUseCase();
    const profitableTest = useCase.execute(
      createPipelineInput(robustBars(), 71_071),
    );
    const adverseTest = useCase.execute(
      createPipelineInput(alternateTestBars(), 71_071),
    );

    expect(adverseTest.evolution).toEqual(profitableTest.evolution);
    expect(adverseTest.candidateValidation).toEqual(
      profitableTest.candidateValidation,
    );
    expect(adverseTest.walkForward).toEqual(profitableTest.walkForward);
    expect(adverseTest.status).toBe(profitableTest.status);
    expect(adverseTest.sealedTest).not.toEqual(profitableTest.sealedTest);
    expect(
      adverseTest.sealedTest?.evaluation.metrics.totalReturnDecimal,
    ).not.toBe(
      profitableTest.sealedTest?.evaluation.metrics.totalReturnDecimal,
    );
  });

  it("is deterministic and does not mutate validation inputs", () => {
    const input = createPipelineInput(robustBars(), 81_081);
    const snapshot = JSON.stringify(input);
    const useCase = new RunValidatedEvolutionUseCase();
    const first = useCase.execute(input);

    expect(useCase.execute(input)).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});
