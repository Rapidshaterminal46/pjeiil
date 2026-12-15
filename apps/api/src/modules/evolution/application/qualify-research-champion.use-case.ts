// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { MarketBar } from "../../strategies/domain/indicators";
import {
  hasDisqualifyingRiskViolations,
  type ChampionQualificationPolicy,
  type ResearchChampionQualification,
} from "../domain/champion-qualification";
import type { MarketRegimeClassifierPolicy } from "../domain/market-regime";
import {
  assessRegimeRobustness,
  attributeTradesToEntryRegimes,
  type RegimeRobustnessPolicy,
} from "../domain/regime-robustness";
import type { ValidatedEvolutionResult } from "../domain/research-validation";

export interface QualifyResearchChampionInput {
  readonly validatedEvolution: ValidatedEvolutionResult;
  readonly bars: readonly MarketBar[];
  readonly classifierPolicy: MarketRegimeClassifierPolicy;
  readonly regimePolicy: RegimeRobustnessPolicy;
  readonly qualificationPolicy: ChampionQualificationPolicy;
}

const qualificationBeforeRegimeAnalysis = (
  result: ValidatedEvolutionResult,
): ResearchChampionQualification | undefined => {
  const provisional = result.evolution.championCandidate;

  const common = {
    strategyId: provisional?.strategyId ?? null,
    genomeFingerprint: provisional?.genomeFingerprint ?? null,
    historicalEvidence: result.evolution,
    validationEvidence: result.candidateValidation,
    walkForwardEvidence: result.walkForward,
    sealedTestEvidence: result.sealedTest,
    regimeEvidence: null,
  };

  if (provisional === null) {
    return {
      ...common,
      status: "no_provisional_candidate",
      disqualificationReasons: ["no_provisional_candidate"],
    };
  }

  if (result.status === "validation_failed") {
    return {
      ...common,
      status: "validation_failed",
      disqualificationReasons: ["validation_failed"],
    };
  }

  if (result.status === "walk_forward_failed") {
    return {
      ...common,
      status: "walk_forward_failed",
      disqualificationReasons: ["walk_forward_failed"],
    };
  }

  if (result.status !== "validated") {
    return {
      ...common,
      status: "provisional",
      disqualificationReasons: [],
    };
  }

  return undefined;
};

export class QualifyResearchChampionUseCase {
  public execute(
    input: QualifyResearchChampionInput,
  ): ResearchChampionQualification {
    const earlyResult = qualificationBeforeRegimeAnalysis(
      input.validatedEvolution,
    );

    if (earlyResult !== undefined) {
      return earlyResult;
    }

    const validatedCandidate =
      input.validatedEvolution.validatedChampionCandidate;

    const sealedTest = input.validatedEvolution.sealedTest;

    if (validatedCandidate === null || sealedTest === null) {
      throw new Error(
        "A validated candidate must include validation, walk-forward, and sealed test evidence.",
      );
    }

    /*
     * Regime robustness must use genuine out-of-sample evidence.
     *
     * Candidate validation and sealed test are chronologically separate
     * unseen partitions.
     *
     * Walk-forward folds are intentionally NOT added here because they
     * reuse the validation partition and would double-count the same
     * out-of-sample period.
     */
    const validationAttributedTrades = attributeTradesToEntryRegimes(
      validatedCandidate.validation.validationEvaluation,
      input.bars,
      input.classifierPolicy,
    );

    const sealedAttributedTrades = attributeTradesToEntryRegimes(
      sealedTest.evaluation,
      input.bars,
      input.classifierPolicy,
    );

    const combinedOutOfSampleTrades = [
      ...validationAttributedTrades,
      ...sealedAttributedTrades,
    ];

    const regimeEvidence = assessRegimeRobustness(
      combinedOutOfSampleTrades,
      sealedTest.evaluation.metrics.initialCapital,
      input.regimePolicy,
    );

    const hasRiskViolations = hasDisqualifyingRiskViolations(
      input.validatedEvolution,
    );

    const common = {
      strategyId: validatedCandidate.provisionalCandidate.strategyId,

      genomeFingerprint:
        validatedCandidate.provisionalCandidate.genomeFingerprint,

      historicalEvidence: input.validatedEvolution.evolution,

      validationEvidence: input.validatedEvolution.candidateValidation,

      walkForwardEvidence: input.validatedEvolution.walkForward,

      sealedTestEvidence: sealedTest,

      regimeEvidence,
    };

    if (!regimeEvidence.passed) {
      return {
        ...common,
        status: "regime_robustness_failed",
        disqualificationReasons: ["regime_robustness_failed"],
      };
    }

    if (
      hasRiskViolations &&
      !input.qualificationPolicy.allowResearchRiskViolations
    ) {
      return {
        ...common,
        status: "research_risk_failed",
        disqualificationReasons: ["research_risk_violation"],
      };
    }

    return {
      ...common,
      status: "qualified_research_champion",
      disqualificationReasons: [],
    };
  }
}
