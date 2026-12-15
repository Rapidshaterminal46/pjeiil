// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import {
  evaluatePopulationFitness,
  type FitnessCandidate,
  type PopulationSelectionResult,
} from "../domain/fitness-selection";
import type { FitnessPolicy } from "../domain/fitness-policy";

export class EvaluatePopulationFitnessUseCase {
  public execute(
    candidates: readonly FitnessCandidate[],
    policy?: FitnessPolicy,
  ): PopulationSelectionResult {
    return policy === undefined
      ? evaluatePopulationFitness(candidates)
      : evaluatePopulationFitness(candidates, policy);
  }
}
