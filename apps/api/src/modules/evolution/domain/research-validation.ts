// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  EvaluationPeriod,
  HistoricalEvaluationResult,
} from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";
import type { EvolutionPolicy } from "./evolution-policy";
import type {
  ChampionCandidate,
  EvolutionRunResult,
  EvolutionStrategyCandidate,
} from "./evolution-run";
import type { FitnessPolicy } from "./fitness-policy";
import type { ChronologicalSplitPolicy } from "./chronological-split";
import type { CandidateValidationResult } from "./candidate-validation";
import type { ValidationPolicy, WalkForwardPolicy } from "./validation-policy";
import type { WalkForwardValidationResult } from "./walk-forward-validation";
import { MarketRegimeClassifierPolicy } from "./market-regime";
import { RegimeRobustnessPolicy } from "./regime-robustness";

export interface RunValidatedEvolutionInput {
  readonly initialPopulation: readonly EvolutionStrategyCandidate[];
  readonly bars: readonly MarketBar[];
  readonly generations: number;
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly splitPolicy: ChronologicalSplitPolicy;
  readonly fitnessPolicy: FitnessPolicy;
  readonly evolutionPolicy: EvolutionPolicy;
  readonly validationPolicy: ValidationPolicy;
  readonly walkForwardPolicy: WalkForwardPolicy;
  readonly seed: number;
  readonly regimeClassifierPolicy: MarketRegimeClassifierPolicy;
  readonly regimePolicy: RegimeRobustnessPolicy;
}

export interface ResearchDatasetPeriods {
  readonly training: EvaluationPeriod;
  readonly validation: EvaluationPeriod;
  readonly test: EvaluationPeriod;
}

export interface SealedTestResult {
  readonly evaluation: HistoricalEvaluationResult;
}

export interface ValidatedChampionCandidate {
  readonly provisionalCandidate: ChampionCandidate;
  readonly validation: CandidateValidationResult;
  readonly walkForward: WalkForwardValidationResult;
  readonly sealedTest: SealedTestResult;
}

export type ResearchQualificationStatus =
  | "validated"
  | "no_provisional_candidate"
  | "validation_failed"
  | "walk_forward_failed";

export interface ValidatedEvolutionResult {
  readonly status: ResearchQualificationStatus;
  readonly datasetPeriods: ResearchDatasetPeriods;
  readonly evolution: EvolutionRunResult;
  readonly candidateValidation: CandidateValidationResult | null;
  readonly walkForward: WalkForwardValidationResult | null;
  readonly sealedTest: SealedTestResult | null;
  readonly validatedChampionCandidate: ValidatedChampionCandidate | null;
}
