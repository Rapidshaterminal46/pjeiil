// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { EvolutionRunResult } from "./evolution-run";
import type { RegimeRobustnessResult } from "./regime-robustness";
import type {
  SealedTestResult,
  ValidatedEvolutionResult,
} from "./research-validation";
import type { CandidateValidationResult } from "./candidate-validation";
import type { WalkForwardValidationResult } from "./walk-forward-validation";

export interface ChampionQualificationPolicy {
  readonly allowResearchRiskViolations: boolean;
}

export const DEFAULT_CHAMPION_QUALIFICATION_POLICY: ChampionQualificationPolicy =
  Object.freeze({
    allowResearchRiskViolations: false,
  });

export type ChampionQualificationStatus =
  | "no_provisional_candidate"
  | "provisional"
  | "validation_failed"
  | "walk_forward_failed"
  | "regime_robustness_failed"
  | "research_risk_failed"
  | "qualified_research_champion";

export type ChampionDisqualificationReason =
  | "no_provisional_candidate"
  | "validation_failed"
  | "walk_forward_failed"
  | "regime_robustness_failed"
  | "research_risk_violation";

export interface ResearchChampionQualification {
  readonly status: ChampionQualificationStatus;
  readonly strategyId: string | null;
  readonly genomeFingerprint: string | null;
  readonly historicalEvidence: EvolutionRunResult;
  readonly validationEvidence: CandidateValidationResult | null;
  readonly walkForwardEvidence: WalkForwardValidationResult | null;
  readonly sealedTestEvidence: SealedTestResult | null;
  readonly regimeEvidence: RegimeRobustnessResult | null;
  readonly disqualificationReasons: readonly ChampionDisqualificationReason[];
}

export const hasDisqualifyingRiskViolations = (
  result: ValidatedEvolutionResult,
): boolean => {
  const validation = result.candidateValidation;
  const walkForward = result.walkForward;
  const sealedTest = result.sealedTest;
  if (validation === null || walkForward === null || sealedTest === null) {
    return false;
  }
  return (
    validation.trainingEvaluation.riskViolations.length > 0 ||
    validation.validationEvaluation.riskViolations.length > 0 ||
    walkForward.folds.some(
      ({ evaluation }) => evaluation.riskViolations.length > 0,
    ) ||
    sealedTest.evaluation.riskViolations.length > 0
  );
};
