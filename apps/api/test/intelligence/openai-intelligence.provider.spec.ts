// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  APIConnectionError,
  APIConnectionTimeoutError,
  AuthenticationError,
  RateLimitError,
} from "openai";
import { createMutationGeneConstraints } from "../../src/modules/intelligence/domain/mutation-proposal-validation";
import type {
  MutationProposalContext,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "../../src/modules/intelligence/domain/intelligence-contracts";
import { DisabledIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/disabled-intelligence.provider";
import { createIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/intelligence-provider.factory";
import {
  mapOpenAiError,
  OpenAiIntelligenceProvider,
  type OpenAiParsedResponse,
  type OpenAiStructuredRequest,
  type OpenAiStructuredResponseClient,
} from "../../src/modules/intelligence/infrastructure/openai-intelligence.provider";
import type { StrategyGenome } from "../../src/modules/strategies/domain/strategy-genome";
import { createEnvironment } from "../../src/config/environment";

const providerConfig = {
  apiKey: "unit-test-placeholder",
  model: "configured-test-model",
  timeoutMs: 2_000,
} as const;

const hypothesisContext: StrategyHypothesisContext = {
  allowedUnderlyings: ["SPY"],
  allowedFamilies: ["momentum", "breakout"],
  allowedOptionStructures: ["long_call", "long_put"],
  experimentObjective: "Research diverse deterministic signals.",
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

const createMutationContext = (): MutationProposalContext => {
  const genome = createGenome();
  return {
    genome,
    constraints: createMutationGeneConstraints(genome),
    evidence: {
      evidenceReferences: ["evaluation.maximumDrawdown"],
      historicalReturnDecimal: 0.18,
      maximumDrawdownDecimal: -0.12,
      expectancyCurrencyPerTrade: 140,
      validationFailureReasons: [],
      regimeFailureReasons: ["single_regime_dependency_exceeded"],
    },
  };
};

const explanationContext: ResearchExplanationContext = {
  outcome: "qualified_research_champion",
  evidence: [
    { key: "evaluation.totalReturn", value: 0.182 },
    { key: "evaluation.maximumDrawdown", value: -0.064 },
  ],
};

type StubOutcome = OpenAiParsedResponse | Error;

class StubOpenAiResponseClient implements OpenAiStructuredResponseClient {
  public readonly requests: OpenAiStructuredRequest[] = [];

  public constructor(private readonly outcomes: StubOutcome[]) {}

  public parse(
    request: OpenAiStructuredRequest,
  ): Promise<OpenAiParsedResponse> {
    this.requests.push(request);
    const outcome = this.outcomes.shift();
    if (outcome === undefined) {
      return Promise.reject(new Error("Missing stub response."));
    }
    return outcome instanceof Error
      ? Promise.reject(outcome)
      : Promise.resolve(outcome);
  }
}

const completed = (outputParsed: unknown): OpenAiParsedResponse => ({
  status: "completed",
  outputParsed,
});

describe("OpenAI IntelligenceProvider adapter", () => {
  it("maps schema-constrained hypotheses to the BE-006A provider contract", async () => {
    const client = new StubOpenAiResponseClient([
      completed({
        hypotheses: [
          {
            family: "momentum",
            direction: "bullish",
            rationale: "Momentum with bounded trend confirmation.",
            preferredRegime: { trend: "bullish", volatility: "normal" },
            suggestedOptionStructure: "long_call",
            researchIntent: "Evaluate directional signal quality.",
          },
          {
            family: "breakout",
            direction: "bearish",
            rationale: "Bearish breakout research hypothesis.",
            preferredRegime: { trend: "bearish", volatility: "high" },
            suggestedOptionStructure: "long_put",
            researchIntent: "Evaluate downside breakout evidence.",
          },
        ],
      }),
    ]);
    const result = await new OpenAiIntelligenceProvider(
      providerConfig,
      client,
    ).proposeHypotheses(hypothesisContext);

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toHaveLength(2);
    expect(client.requests[0]).toMatchObject({
      model: "configured-test-model",
      operation: "hypothesis",
      schemaName: "species_strategy_hypotheses",
    });
    expect(client.requests[0]?.systemPrompt).toContain("broker orders");
  });

  it("maps one canonical structured mutation proposal", async () => {
    const client = new StubOpenAiResponseClient([
      completed({
        gene: "risk.maxCapitalPct",
        proposedValue: 3,
        rationale: "Reduce exposure concentration.",
      }),
    ]);
    const result = await new OpenAiIntelligenceProvider(
      providerConfig,
      client,
    ).proposeMutation(createMutationContext());

    expect(result).toEqual({
      status: "success",
      output: {
        gene: "risk.maxCapitalPct",
        proposedValue: 3,
        rationale: "Reduce exposure concentration.",
      },
    });
  });

  it("maps explanations and constrains evidence references", async () => {
    const client = new StubOpenAiResponseClient([
      completed({
        summary: "The candidate retained controlled drawdown evidence.",
        strengths: ["Positive research evidence."],
        weaknesses: ["Historical evidence is not a guarantee."],
        evidenceReferences: ["evaluation.maximumDrawdown"],
      }),
    ]);
    const result = await new OpenAiIntelligenceProvider(
      providerConfig,
      client,
    ).explainResearchEvidence(explanationContext);

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.output).toMatchObject({
      evidenceReferences: ["evaluation.maximumDrawdown"],
    });
  });

  it.each([
    [
      "missing parsed output",
      {
        status: "completed",
        outputParsed: null,
      } satisfies OpenAiParsedResponse,
      "empty_response",
    ],
    [
      "incomplete response",
      {
        status: "incomplete",
        outputParsed: null,
      } satisfies OpenAiParsedResponse,
      "incomplete_response",
    ],
    [
      "malformed structured output",
      completed({ hypotheses: [{ family: "unsupported" }] }),
      "malformed_output",
    ],
  ])("fails closed for %s", async (_label, response, expectedCode) => {
    const result = await new OpenAiIntelligenceProvider(
      providerConfig,
      new StubOpenAiResponseClient([response]),
    ).proposeHypotheses(hypothesisContext);

    expect(result).toMatchObject({
      status: "failure",
      failure: { code: expectedCode },
    });
  });

  it("maps SDK failures without leaking provider secrets", () => {
    const headers = new Headers();
    const authentication = mapOpenAiError(
      new AuthenticationError(
        401,
        { message: "unit-test-secret" },
        "unit-test-secret",
        headers,
      ),
    );
    const rateLimit = mapOpenAiError(
      new RateLimitError(429, {}, "Rate limited.", headers),
    );
    const timeout = mapOpenAiError(new APIConnectionTimeoutError());
    const unavailable = mapOpenAiError(
      new APIConnectionError({ message: "Network unavailable." }),
    );
    const unknown = mapOpenAiError(new Error("unit-test-secret"));

    expect(authentication.code).toBe("authentication_failed");
    expect(rateLimit.code).toBe("rate_limited");
    expect(timeout.code).toBe("timeout");
    expect(unavailable.code).toBe("provider_unavailable");
    expect(unknown.code).toBe("unknown_provider_failure");
    expect(JSON.stringify([authentication, unknown])).not.toContain(
      "unit-test-secret",
    );
  });

  it("selects disabled or OpenAI infrastructure from centralized config", () => {
    const disabled = createIntelligenceProvider({
      ...createEnvironment({ AI_PROVIDER: "disabled" }).intelligence,
    });
    const enabled = createIntelligenceProvider(
      createEnvironment({
        AI_PROVIDER: "openai",
        AI_MODEL: "configured-test-model",
        OPENAI_API_KEY: "unit-test-placeholder",
      }).intelligence,
    );

    expect(disabled).toBeInstanceOf(DisabledIntelligenceProvider);
    expect(enabled).toBeInstanceOf(OpenAiIntelligenceProvider);
  });
});
