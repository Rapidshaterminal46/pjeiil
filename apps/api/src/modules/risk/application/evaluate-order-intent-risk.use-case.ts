import {
  evaluateOrderIntentRisk,
  type EvaluateRiskInput,
  type RiskGuardDecision,
} from "../domain/risk-guard";

export class EvaluateOrderIntentRiskUseCase {
  public execute(input: EvaluateRiskInput): RiskGuardDecision {
    return evaluateOrderIntentRisk(input);
  }
}
