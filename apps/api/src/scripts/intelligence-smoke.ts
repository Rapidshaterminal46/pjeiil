import { config as loadEnvironmentFile } from "dotenv";
import { resolve } from "node:path";
import { createEnvironment } from "../config/environment";
import { ExplainResearchEvidenceUseCase } from "../modules/intelligence/application/explain-research-evidence.use-case";
import { GenerateStrategyHypothesesUseCase } from "../modules/intelligence/application/generate-strategy-hypotheses.use-case";
import { ProposeValidatedMutationUseCase } from "../modules/intelligence/application/propose-validated-mutation.use-case";
import { createIntelligenceProvider } from "../modules/intelligence/infrastructure/intelligence-provider.factory";
import type { StrategyGenome } from "../modules/strategies/domain/strategy-genome";

const createSmokeGenome = (): StrategyGenome => ({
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

const assertOperationSuccess = (
  operation: string,
  result:
    | { readonly status: "success" }
    | {
        readonly status: "failure";
        readonly failure: { readonly code: string };
      },
): void => {
  if (result.status === "failure") {
    throw new Error(`${operation} failed with ${result.failure.code}.`);
  }
};

const runIntelligenceSmoke = async (): Promise<void> => {
  loadEnvironmentFile({ path: resolve(__dirname, "../../.env") });
  const environment = createEnvironment(process.env);
  if (environment.intelligence.provider === "disabled") {
    console.log("LIVE LLM SMOKE: SKIPPED - credentials/config not enabled");
    return;
  }

  const provider = createIntelligenceProvider(environment.intelligence);
  const runtimePolicy = {
    enabled: environment.intelligence.enabled,
    timeoutMs: environment.intelligence.timeoutMs,
  };

  const hypothesisResult = await new GenerateStrategyHypothesesUseCase(
    provider,
    runtimePolicy,
  ).execute({
    allowedUnderlyings: ["SPY"],
    allowedFamilies: ["momentum", "mean_reversion", "breakout"],
    allowedOptionStructures: ["long_call", "long_put"],
    experimentObjective:
      "Propose one bounded directional signal research hypothesis.",
    riskPreference: "balanced",
    diversityPreference: "focused",
    requestedCount: 1,
  });
  assertOperationSuccess("LIVE HYPOTHESIS", hypothesisResult);
  console.log("LIVE HYPOTHESIS: PASS");

  const mutationResult = await new ProposeValidatedMutationUseCase(
    provider,
    runtimePolicy,
  ).execute({
    genome: createSmokeGenome(),
    evidence: {
      evidenceReferences: ["evaluation.maximumDrawdown"],
      historicalReturnDecimal: 0.08,
      maximumDrawdownDecimal: -0.16,
      expectancyCurrencyPerTrade: 45,
      validationFailureReasons: [],
      regimeFailureReasons: ["single_regime_dependency_exceeded"],
    },
  });
  assertOperationSuccess("LIVE MUTATION", mutationResult);
  if (mutationResult.status === "success") {
    console.log(
      mutationResult.value.accepted
        ? "LIVE MUTATION: PASS"
        : `LIVE MUTATION: CLEAN DOMAIN REJECTION (${mutationResult.value.rejectionReasons.join(",")})`,
    );
  }

  const explanationResult = await new ExplainResearchEvidenceUseCase(
    provider,
    runtimePolicy,
  ).execute({
    outcome: "validation_failed",
    evidence: [
      { key: "validation.returnDegradation", value: 0.42 },
      { key: "evaluation.maximumDrawdown", value: -0.16 },
    ],
  });
  assertOperationSuccess("LIVE EXPLANATION", explanationResult);
  console.log("LIVE EXPLANATION: PASS");
};

void runIntelligenceSmoke().catch(() => {
  console.error("LIVE LLM SMOKE: FAILED");
  process.exitCode = 1;
});
