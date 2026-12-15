// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { ExplainResearchEvidenceUseCase } from "../../src/modules/intelligence/application/explain-research-evidence.use-case";
import { GenerateStrategyHypothesesUseCase } from "../../src/modules/intelligence/application/generate-strategy-hypotheses.use-case";
import { ProposeValidatedMutationUseCase } from "../../src/modules/intelligence/application/propose-validated-mutation.use-case";
import type {
  MutationResearchEvidence,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "../../src/modules/intelligence/domain/intelligence-contracts";
import type {
  IntelligenceProvider,
  IntelligenceProviderResult,
} from "../../src/modules/intelligence/domain/intelligence-provider";
import { DeterministicFakeIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/deterministic-fake-intelligence.provider";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { calculateGenomeFingerprint } from "../../src/modules/strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../src/modules/strategies/domain/genome-validation";

const enabledRuntime = { enabled: true, timeoutMs: 1_000 } as const;

const hypothesisContext: StrategyHypothesisContext = {
  allowedUnderlyings: ["SPY"],
  allowedFamilies: ["momentum", "mean_reversion"],
  allowedOptionStructures: ["long_call", "long_put"],
  experimentObjective: "Research diverse directional signals.",
  riskPreference: "balanced",
  diversityPreference: "broad",
  requestedCount: 2,
};

const createGenome = (): StrategyGenome => ({
  schemaVersion: 1,
  underlying: "SPY",
  thesis: { family: "momentum", direction: "bullish" },
  regime: { trend: "any", volatility: "any", ivRank: 40 },
  entry: {
    rsi: { enabled: true, period: 14, min: 30, max: 70 },
    movingAverage: {
      enabled: true,
      type: "ema",
      fastPeriod: 10,
      slowPeriod: 30,
    },
    momentum: { enabled: true, lookback: 10, minimumReturnPct: 2 },
    breakout: { enabled: false, lookback: 20 },
    volume: { enabled: false, lookback: 20, minimumMultiplier: 1.2 },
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
    maxCapitalPct: 5,
    maxLossPct: 5,
    stopLossPct: 20,
    takeProfitPct: 50,
    maxOpenPositions: 2,
  },
  exit: { maxHoldingDays: 10, exitDte: 2 },
});

const mutationEvidence: MutationResearchEvidence = {
  evidenceReferences: [
    "evaluation.maximumDrawdown",
    "regime.highVolatility.expectancy",
  ],
  historicalReturnDecimal: 0.18,
  maximumDrawdownDecimal: -0.12,
  expectancyCurrencyPerTrade: 140,
  validationFailureReasons: [],
  regimeFailureReasons: ["single_regime_dependency_exceeded"],
};

class ThrowingIntelligenceProvider implements IntelligenceProvider {
  private unavailable(): Promise<IntelligenceProviderResult> {
    return Promise.reject(new Error("Provider unavailable."));
  }

  public proposeHypotheses(): Promise<IntelligenceProviderResult> {
    return this.unavailable();
  }

  public proposeMutation(): Promise<IntelligenceProviderResult> {
    return this.unavailable();
  }

  public explainResearchEvidence(): Promise<IntelligenceProviderResult> {
    return this.unavailable();
  }
}

class HangingIntelligenceProvider implements IntelligenceProvider {
  private hang(): Promise<IntelligenceProviderResult> {
    return new Promise(() => undefined);
  }

  public proposeHypotheses(): Promise<IntelligenceProviderResult> {
    return this.hang();
  }

  public proposeMutation(): Promise<IntelligenceProviderResult> {
    return this.hang();
  }

  public explainResearchEvidence(): Promise<IntelligenceProviderResult> {
    return this.hang();
  }
}

describe("bounded strategy hypotheses", () => {
  it("accepts supported structured hypotheses from the deterministic fake", async () => {
    const useCase = new GenerateStrategyHypothesesUseCase(
      new DeterministicFakeIntelligenceProvider(),
      enabledRuntime,
    );
    const result = await useCase.execute(hypothesisContext);

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value).toHaveLength(2);
    expect(result.value.map(({ family }) => family)).toEqual([
      "momentum",
      "mean_reversion",
    ]);
    result.value.forEach((hypothesis) => {
      expect(hypothesisContext.allowedFamilies).toContain(hypothesis.family);
      expect(hypothesisContext.allowedOptionStructures).toContain(
        hypothesis.suggestedOptionStructure,
      );
    });
  });

  it("fails closed when a provider proposes unsupported domain values", async () => {
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        hypotheses: [
          {
            family: "guaranteed_profit",
            direction: "bullish",
            rationale: "Unsupported family.",
            preferredRegime: { trend: "any", volatility: "any" },
            suggestedOptionStructure: "unsupported_spread",
            researchIntent: "Invalid research output.",
          },
          {
            family: "momentum",
            direction: "bullish",
            rationale: "Valid shape sibling.",
            preferredRegime: { trend: "any", volatility: "any" },
            suggestedOptionStructure: "long_call",
            researchIntent: "Research only.",
          },
        ],
      },
    });
    const result = await new GenerateStrategyHypothesesUseCase(
      provider,
      enabledRuntime,
    ).execute(hypothesisContext);

    expect(result).toMatchObject({
      status: "failure",
      failure: { code: "schema_mismatch" },
    });
  });
});

describe("validated LLM mutation proposals", () => {
  it("accepts a bounded mutation with a new fingerprint and immutable source", async () => {
    const genome = createGenome();
    const sourceSnapshot = JSON.stringify(genome);
    const sourceFingerprint = calculateGenomeFingerprint(genome);
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: {
          gene: "risk.maxCapitalPct",
          proposedValue: 3,
          rationale: "Reduce capital concentration.",
        },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      provider,
      enabledRuntime,
    ).execute({ genome, evidence: mutationEvidence });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value.accepted).toBe(true);
    if (!result.value.accepted) return;
    expect(result.value.resultingGenome.risk.maxCapitalPct).toBe(3);
    expect(validateStrategyGenome(result.value.resultingGenome).isValid).toBe(
      true,
    );
    expect(result.value.resultingFingerprint).not.toBe(sourceFingerprint);
    expect(JSON.stringify(genome)).toBe(sourceSnapshot);
  });

  it("rejects a value outside canonical target-delta bounds", async () => {
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: {
          gene: "option.targetDelta",
          proposedValue: 9,
          rationale: "Invalid oversized delta.",
        },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      provider,
      enabledRuntime,
    ).execute({ genome: createGenome(), evidence: mutationEvidence });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value).toMatchObject({
      accepted: false,
      rejectionReasons: ["outside_gene_bounds"],
    });
  });

  it("rejects a bounded value that violates a cross-field genome invariant", async () => {
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: {
          gene: "entry.movingAverage.fastPeriod",
          proposedValue: 40,
          rationale: "Invalid fast/slow ordering.",
        },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      provider,
      enabledRuntime,
    ).execute({ genome: createGenome(), evidence: mutationEvidence });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value).toMatchObject({
      accepted: false,
      rejectionReasons: ["genome_invariant_violation"],
    });
  });

  it("rejects a no-op mutation", async () => {
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: {
          gene: "risk.stopLossPct",
          proposedValue: 20,
          rationale: "No change.",
        },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      provider,
      enabledRuntime,
    ).execute({ genome: createGenome(), evidence: mutationEvidence });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value).toMatchObject({
      accepted: false,
      rejectionReasons: ["no_actual_change"],
    });
  });

  it.each([
    [
      "unknown gene",
      "unknown_gene",
      { gene: "risk.mystery", proposedValue: 2 },
    ],
    [
      "invalid primitive",
      "invalid_value_type",
      { gene: "risk.maxCapitalPct", proposedValue: "three" },
    ],
  ])("rejects %s proposals", async (_label, reason, proposal) => {
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: { ...proposal, rationale: "Invalid structured proposal." },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      provider,
      enabledRuntime,
    ).execute({ genome: createGenome(), evidence: mutationEvidence });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.value.accepted).toBe(false);
    expect(result.value.rejectionReasons).toEqual([reason]);
  });
});

describe("recoverable provider and explanation boundaries", () => {
  it("maps provider exceptions and timeouts to typed recoverable failures", async () => {
    const unavailable = await new GenerateStrategyHypothesesUseCase(
      new ThrowingIntelligenceProvider(),
      enabledRuntime,
    ).execute(hypothesisContext);
    const timedOut = await new GenerateStrategyHypothesesUseCase(
      new HangingIntelligenceProvider(),
      { enabled: true, timeoutMs: 5 },
    ).execute(hypothesisContext);

    expect(unavailable).toMatchObject({
      status: "failure",
      failure: { code: "provider_unavailable" },
    });
    expect(timedOut).toMatchObject({
      status: "failure",
      failure: { code: "timeout" },
    });
    expect(validateStrategyGenome(createGenome()).isValid).toBe(true);
  });

  it("fails closed on malformed structured output", async () => {
    const malformed = new DeterministicFakeIntelligenceProvider({
      outputs: {
        mutation: {
          gene: "risk.maxCapitalPct",
          rationale: "Missing proposedValue.",
        },
      },
    });
    const result = await new ProposeValidatedMutationUseCase(
      malformed,
      enabledRuntime,
    ).execute({ genome: createGenome(), evidence: mutationEvidence });

    expect(result).toMatchObject({
      status: "failure",
      failure: { code: "schema_mismatch" },
    });
  });

  it("keeps explanations separate from authoritative evidence and state", async () => {
    const context: ResearchExplanationContext = {
      outcome: "qualified_research_champion",
      evidence: [
        { key: "evaluation.totalReturn", value: 0.182 },
        { key: "evaluation.maximumDrawdown", value: -0.064 },
      ],
    };
    const snapshot = JSON.stringify(context);
    const provider = new DeterministicFakeIntelligenceProvider({
      outputs: {
        explanation: {
          summary: "Provider prose claims 42%, but cannot change evidence.",
          strengths: ["Controlled drawdown evidence."],
          weaknesses: ["Historical evidence is not a guarantee."],
          evidenceReferences: ["evaluation.totalReturn"],
        },
      },
    });
    const result = await new ExplainResearchEvidenceUseCase(
      provider,
      enabledRuntime,
    ).execute(context);

    expect(result.status).toBe("success");
    expect(JSON.stringify(context)).toBe(snapshot);
    expect(context.evidence[0]?.value).toBe(0.182);
  });

  it("returns an explicit disabled result while deterministic domains remain usable", async () => {
    const result = await new GenerateStrategyHypothesesUseCase(
      new DeterministicFakeIntelligenceProvider(),
      { enabled: false, timeoutMs: 1_000 },
    ).execute(hypothesisContext);

    expect(result).toEqual({
      status: "failure",
      failure: {
        code: "disabled",
        message: "The intelligence provider is disabled.",
      },
    });
    expect(validateStrategyGenome(createGenome()).isValid).toBe(true);
  });
});
