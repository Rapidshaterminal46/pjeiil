// free signals: https://194-242-56-10.sslip.io/m/gh
import { QualifyResearchChampionUseCase } from "../../src/modules/evolution/application/qualify-research-champion.use-case";
import { RunValidatedEvolutionUseCase } from "../../src/modules/evolution/application/run-validated-evolution.use-case";
import { DEFAULT_CHAMPION_QUALIFICATION_POLICY } from "../../src/modules/evolution/domain/champion-qualification";
import { DEFAULT_CHRONOLOGICAL_SPLIT_POLICY } from "../../src/modules/evolution/domain/chronological-split";
import {
  DEFAULT_EVOLUTION_POLICY,
  type EvolutionPolicy,
} from "../../src/modules/evolution/domain/evolution-policy";
import type { EvolutionStrategyCandidate } from "../../src/modules/evolution/domain/evolution-run";
import {
  DEFAULT_FITNESS_POLICY,
  type FitnessPolicy,
} from "../../src/modules/evolution/domain/fitness-policy";
import {
  classifyMarketRegime,
  type MarketRegimeClassifierPolicy,
} from "../../src/modules/evolution/domain/market-regime";
import {
  assessRegimeRobustness,
  attributeTradesToEntryRegimes,
  type RegimeAttributedTrade,
  type RegimeRobustnessPolicy,
} from "../../src/modules/evolution/domain/regime-robustness";
import type { RunValidatedEvolutionInput } from "../../src/modules/evolution/domain/research-validation";
import {
  DEFAULT_VALIDATION_POLICY,
  DEFAULT_WALK_FORWARD_POLICY,
  type ValidationPolicy,
  type WalkForwardPolicy,
} from "../../src/modules/evolution/domain/validation-policy";
import type {
  HistoricalEvaluationResult,
  ResearchTrade,
} from "../../src/modules/evaluation/domain/historical-evaluation";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";

const classifierPolicy: MarketRegimeClassifierPolicy = {
  fastEmaPeriod: 3,
  slowEmaPeriod: 8,
  minimumTrendSeparationDecimal: 0.002,
  atrPeriod: 3,
  volatilityBaselineLookback: 6,
  lowVolatilityMultiplier: 0.75,
  highVolatilityMultiplier: 1.25,
};

const robustnessPolicy: RegimeRobustnessPolicy = {
  minimumTradesPerObservedRegime: 2,
  minimumObservedRegimes: 4,
  maximumRegimeDrawdownDecimal: 0.2,
  minimumRegimeExpectancy: 0,
  maximumLosingRegimeFraction: 0.5,
  maximumSingleRegimeDependencyFraction: 0.9,
};

const createBars = (
  steps: readonly number[],
  ranges: readonly number[] = [],
): readonly MarketBar[] => {
  let previousClose = 100;
  return steps.map((step, index) => {
    const open = previousClose;
    const close = open + step;
    const range = ranges[index] ?? 2;
    const bar: MarketBar = {
      timestamp: new Date(Date.UTC(2026, 0, index + 1)),
      open,
      high: Math.max(open, close) + range,
      low: Math.min(open, close) - range,
      close,
      volume: 1_000 + index,
    };
    previousClose = close;
    return bar;
  });
};

const repeat = (count: number, value: number): readonly number[] =>
  Array.from({ length: count }, () => value);

const createTrade = (ordinal: number, netPnl: number): ResearchTrade => ({
  entryTimestamp: new Date(Date.UTC(2026, 0, ordinal * 2 + 1)),
  exitTimestamp: new Date(Date.UTC(2026, 0, ordinal * 2 + 2)),
  direction: "long",
  entryPrice: 100,
  exitPrice: 100 + netPnl / 100,
  quantity: 100,
  grossPnl: netPnl,
  netPnl,
  returnDecimal: netPnl / 10_000,
  holdingBars: 1,
  exitReason: "max_holding",
});

const asAttributedTrade = (
  ordinal: number,
  netPnl: number,
  trend: RegimeAttributedTrade["trend"],
  volatility: RegimeAttributedTrade["volatility"],
): RegimeAttributedTrade => ({
  trade: createTrade(ordinal, netPnl),
  trend,
  volatility,
});

const createEvaluation = (
  trades: readonly ResearchTrade[],
): HistoricalEvaluationResult => ({
  evaluationMode: "underlying_signal",
  genomeFingerprint: "fixture-fingerprint",
  period: {
    startTimestamp: new Date("2026-01-01T00:00:00.000Z"),
    endTimestamp: new Date("2026-02-28T00:00:00.000Z"),
    barCount: 59,
  },
  trades,
  equityCurve: [],
  metrics: {
    initialCapital: 10_000,
    finalEquity: 10_000 + trades.reduce((sum, trade) => sum + trade.netPnl, 0),
    netPnl: trades.reduce((sum, trade) => sum + trade.netPnl, 0),
    totalReturnDecimal:
      trades.reduce((sum, trade) => sum + trade.netPnl, 0) / 10_000,
    maximumDrawdownDecimal: 0,
    tradeCount: trades.length,
    winningTrades: trades.filter(({ netPnl }) => netPnl > 0).length,
    losingTrades: trades.filter(({ netPnl }) => netPnl < 0).length,
    winRate: 0,
    averageWin: 0,
    averageLoss: 0,
    expectancyCurrencyPerTrade: 0,
    grossProfit: 0,
    grossLoss: 0,
    profitFactor: null,
    averageHoldingBars: 1,
    exposureDecimal: 0.1,
    turnover: 0,
  },
  benchmark: { totalReturnDecimal: 0, maximumDrawdownDecimal: 0 },
  riskViolations: [],
});

describe("deterministic market regime classification", () => {
  it("classifies bullish, bearish, and sideways trend fixtures", () => {
    const bullish = createBars(repeat(30, 1));
    const bearish = createBars(repeat(30, -1));
    const sideways = createBars(
      Array.from({ length: 30 }, (_, index) => (index % 2 === 0 ? 0.1 : -0.1)),
    );

    expect(
      classifyMarketRegime(bullish, bullish.length - 1, classifierPolicy).trend,
    ).toBe("bullish");
    expect(
      classifyMarketRegime(bearish, bearish.length - 1, classifierPolicy).trend,
    ).toBe("bearish");
    expect(
      classifyMarketRegime(sideways, sideways.length - 1, classifierPolicy)
        .trend,
    ).toBe("sideways");
  });

  it("classifies low, normal, and high ATR-relative volatility fixtures", () => {
    const normal = createBars(repeat(40, 0), repeat(40, 2));
    const low = createBars(repeat(40, 0), [
      ...repeat(37, 4),
      ...repeat(3, 0.25),
    ]);
    const high = createBars(repeat(40, 0), [
      ...repeat(37, 0.25),
      ...repeat(3, 4),
    ]);

    expect(
      classifyMarketRegime(normal, normal.length - 1, classifierPolicy)
        .volatility,
    ).toBe("normal");
    expect(
      classifyMarketRegime(low, low.length - 1, classifierPolicy).volatility,
    ).toBe("low");
    expect(
      classifyMarketRegime(high, high.length - 1, classifierPolicy).volatility,
    ).toBe("high");
  });

  it("does not let future bars change a historical classification", () => {
    const shared = createBars(repeat(30, 1));
    const first = [
      ...shared,
      ...createBars(repeat(10, 5)).map((bar, index) => ({
        ...bar,
        timestamp: new Date(Date.UTC(2026, 0, 31 + index)),
      })),
    ];
    const second = [
      ...shared,
      ...createBars(repeat(10, -5)).map((bar, index) => ({
        ...bar,
        timestamp: new Date(Date.UTC(2026, 0, 31 + index)),
      })),
    ];

    expect(classifyMarketRegime(first, 29, classifierPolicy)).toEqual(
      classifyMarketRegime(second, 29, classifierPolicy),
    );
  });

  it("attributes a trade to the last completed pre-entry regime", () => {
    const bars = createBars(repeat(30, 1));
    const entryBar = bars[20];
    if (entryBar === undefined) throw new Error("Missing entry fixture bar.");
    const trade: ResearchTrade = {
      ...createTrade(1, 100),
      entryTimestamp: entryBar.timestamp,
      exitTimestamp: bars[22]?.timestamp ?? entryBar.timestamp,
    };
    const attributed = attributeTradesToEntryRegimes(
      createEvaluation([trade]),
      bars,
      classifierPolicy,
    );
    const expected = classifyMarketRegime(bars, 19, classifierPolicy);

    expect(attributed).toHaveLength(1);
    expect(attributed[0]?.trend).toBe(expected.trend);
    expect(attributed[0]?.volatility).toBe(expected.volatility);
  });
});

describe("regime robustness evidence", () => {
  it("passes balanced positive evidence across sufficiently sampled regimes", () => {
    const trades: readonly RegimeAttributedTrade[] = [
      asAttributedTrade(1, 100, "bullish", "low"),
      asAttributedTrade(2, 50, "bullish", "low"),
      asAttributedTrade(3, 80, "bearish", "normal"),
      asAttributedTrade(4, 40, "bearish", "normal"),
      asAttributedTrade(5, 70, "sideways", "high"),
      asAttributedTrade(6, 30, "sideways", "high"),
    ];
    const result = assessRegimeRobustness(trades, 10_000, {
      ...robustnessPolicy,
      minimumObservedRegimes: 6,
    });

    expect(result.passed).toBe(true);
    expect(result.summary.observedRegimes).toBe(6);
    expect(result.summary.sufficientlySampledRegimes).toBe(6);
    expect(result.summary.losingRegimeFraction).toBe(0);
    expect(result.summary.maximumSingleRegimeDependencyFraction).toBeLessThan(
      0.5,
    );
  });

  it("fails concentration and losing-regime gates with structured reasons", () => {
    const trades: readonly RegimeAttributedTrade[] = [
      asAttributedTrade(1, 900, "bullish", "low"),
      asAttributedTrade(2, 50, "bullish", "low"),
      asAttributedTrade(3, -20, "bearish", "normal"),
      asAttributedTrade(4, -30, "bearish", "normal"),
    ];
    const result = assessRegimeRobustness(trades, 10_000, {
      ...robustnessPolicy,
      maximumLosingRegimeFraction: 0.25,
    });

    expect(result.passed).toBe(false);
    expect(result.summary.maximumSingleRegimeDependencyFraction).toBe(1);
    expect(result.summary.losingRegimeFraction).toBe(0.5);
    expect(result.failureReasons).toContain(
      "single_regime_dependency_exceeded",
    );
    expect(result.failureReasons).toContain("losing_regime_fraction_exceeded");
  });

  it("fails a catastrophic sufficiently sampled regime despite strong total PnL", () => {
    const trades: readonly RegimeAttributedTrade[] = [
      asAttributedTrade(1, 5_000, "bullish", "low"),
      asAttributedTrade(2, 5_000, "bullish", "low"),
      asAttributedTrade(3, 100, "bearish", "normal"),
      asAttributedTrade(4, -2_000, "bearish", "normal"),
    ];
    const result = assessRegimeRobustness(trades, 10_000, {
      ...robustnessPolicy,
      maximumRegimeDrawdownDecimal: 0.1,
      maximumLosingRegimeFraction: 1,
      maximumSingleRegimeDependencyFraction: 1,
      minimumRegimeExpectancy: -1_000,
    });

    expect(
      trades.reduce((sum, item) => sum + item.trade.netPnl, 0),
    ).toBeGreaterThan(0);
    expect(result.passed).toBe(false);
    expect(result.failureReasons).toContain("catastrophic_regime_drawdown");
  });

  it("marks empty regimes as unobserved rather than perfect", () => {
    const result = assessRegimeRobustness(
      [
        asAttributedTrade(1, 100, "bullish", "low"),
        asAttributedTrade(2, 100, "bullish", "low"),
      ],
      10_000,
      { ...robustnessPolicy, minimumObservedRegimes: 2 },
    );
    const bearish = result.trendRegimes.find(
      ({ regime }) => regime === "bearish",
    );

    expect(bearish).toMatchObject({
      observed: false,
      sampleStatus: "unobserved",
      tradeCount: 0,
      netPnl: 0,
      positivePnlDependencyFraction: 0,
    });
    expect(bearish?.profitFactor).toBeNull();
    expect(bearish?.worstTradeNetPnl).toBeNull();
  });

  it("marks observed regimes below the configured sample as insufficient", () => {
    const result = assessRegimeRobustness(
      [
        asAttributedTrade(1, 100, "bullish", "low"),
        asAttributedTrade(2, 100, "bearish", "normal"),
        asAttributedTrade(3, 50, "bearish", "normal"),
      ],
      10_000,
      robustnessPolicy,
    );
    const bullish = result.trendRegimes.find(
      ({ regime }) => regime === "bullish",
    );

    expect(bullish).toMatchObject({
      observed: true,
      sampleStatus: "insufficient_sample",
      tradeCount: 1,
    });
    expect(result.failureReasons).toContain(
      "insufficient_sufficiently_sampled_regimes",
    );
  });
});

const createGenome = (): StrategyGenome => ({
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
    stopLossPct: 20,
    takeProfitPct: 100,
    maxOpenPositions: 1,
  },
  exit: { maxHoldingDays: 3, exitDte: 1 },
});

const createValidatedEvolutionInput = (): RunValidatedEvolutionInput => {
  const genome = createGenome();
  const initialStrategy: EvolutionStrategyCandidate = {
    strategyId: "G00-S001",
    generationIndex: 0,
    origin: "initial",
    genome,
    genomeFingerprint: calculateGenomeFingerprint(genome),
    parentIds: [],
    mutations: [],
  };
  const pipelineFitnessPolicy: FitnessPolicy = {
    ...DEFAULT_FITNESS_POLICY,
    minimumTrades: 1,
    maximumDrawdownDecimal: 1,
    eliteFraction: 0.25,
    survivorFraction: 0.5,
  };
  const pipelineEvolutionPolicy: EvolutionPolicy = {
    ...DEFAULT_EVOLUTION_POLICY,
    targetPopulationSize: 4,
  };
  const pipelineValidationPolicy: ValidationPolicy = {
    ...DEFAULT_VALIDATION_POLICY,
    minimumValidationTrades: 1,
    maximumDrawdownDecimal: 1,
    maximumPerformanceDegradation: 10,
  };
  const pipelineWalkForwardPolicy: WalkForwardPolicy = {
    ...DEFAULT_WALK_FORWARD_POLICY,
    numberOfFolds: 3,
    initialTrainingFraction: 0.4,
    minimumFolds: 3,
    minimumPositiveReturnFraction: 1,
    minimumPositiveExpectancyFraction: 1,
    maximumFoldDrawdownDecimal: 1,
  };

  return {
    initialPopulation: [initialStrategy],
    bars: createBars(repeat(100, 1)),
    generations: 1,
    initialCapital: 100_000,
    transactionCostBps: 0,
    slippageBps: 0,
    splitPolicy: DEFAULT_CHRONOLOGICAL_SPLIT_POLICY,
    fitnessPolicy: pipelineFitnessPolicy,
    evolutionPolicy: pipelineEvolutionPolicy,
    validationPolicy: pipelineValidationPolicy,
    walkForwardPolicy: pipelineWalkForwardPolicy,
    regimeClassifierPolicy: classifierPolicy,
    regimePolicy: robustnessPolicy,
    seed: 90_900,
  };
};

describe("research champion qualification", () => {
  it("qualifies a validated, robust, risk-clean candidate", () => {
    const input = createValidatedEvolutionInput();
    const validatedEvolution = new RunValidatedEvolutionUseCase().execute(
      input,
    );
    const qualification = new QualifyResearchChampionUseCase().execute({
      validatedEvolution,
      bars: input.bars,
      classifierPolicy,
      regimePolicy: {
        ...robustnessPolicy,
        minimumTradesPerObservedRegime: 1,
        minimumObservedRegimes: 2,
        maximumSingleRegimeDependencyFraction: 1,
      },
      qualificationPolicy: DEFAULT_CHAMPION_QUALIFICATION_POLICY,
    });

    expect(validatedEvolution.status).toBe("validated");
    expect(qualification.status).toBe("qualified_research_champion");
    expect(qualification.strategyId).toBe(
      validatedEvolution.evolution.championCandidate?.strategyId,
    );
    expect(qualification.regimeEvidence?.passed).toBe(true);
    expect(qualification.disqualificationReasons).toEqual([]);
  });

  it("keeps strong validated evidence but rejects regime dependency", () => {
    const input = createValidatedEvolutionInput();
    const validatedEvolution = new RunValidatedEvolutionUseCase().execute(
      input,
    );
    const qualification = new QualifyResearchChampionUseCase().execute({
      validatedEvolution,
      bars: input.bars,
      classifierPolicy,
      regimePolicy: {
        ...robustnessPolicy,
        minimumTradesPerObservedRegime: 1,
        minimumObservedRegimes: 2,
        maximumSingleRegimeDependencyFraction: 0.9,
      },
      qualificationPolicy: DEFAULT_CHAMPION_QUALIFICATION_POLICY,
    });

    expect(validatedEvolution.validatedChampionCandidate).not.toBeNull();
    expect(qualification.status).toBe("regime_robustness_failed");
    expect(qualification.regimeEvidence?.failureReasons).toContain(
      "single_regime_dependency_exceeded",
    );
    expect(qualification.disqualificationReasons).toEqual([
      "regime_robustness_failed",
    ]);
    expect(qualification.sealedTestEvidence).not.toBeNull();
  });

  it("is deep-equal for identical candidate, bars, and policies", () => {
    const input = createValidatedEvolutionInput();
    const validatedEvolution = new RunValidatedEvolutionUseCase().execute(
      input,
    );
    const qualificationInput = {
      validatedEvolution,
      bars: input.bars,
      classifierPolicy,
      regimePolicy: {
        ...robustnessPolicy,
        minimumTradesPerObservedRegime: 1,
        minimumObservedRegimes: 2,
        maximumSingleRegimeDependencyFraction: 1,
      },
      qualificationPolicy: DEFAULT_CHAMPION_QUALIFICATION_POLICY,
    };
    const useCase = new QualifyResearchChampionUseCase();
    const snapshot = JSON.stringify(qualificationInput);

    expect(useCase.execute(qualificationInput)).toEqual(
      useCase.execute(qualificationInput),
    );
    expect(JSON.stringify(qualificationInput)).toBe(snapshot);
  });
});
