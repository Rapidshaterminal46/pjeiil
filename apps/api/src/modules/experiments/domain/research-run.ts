import type { HistoricalEvaluationResult } from "../../evaluation/domain/historical-evaluation";
import type { CandidateValidationResult } from "../../evolution/domain/candidate-validation";
import type { ResearchChampionQualification } from "../../evolution/domain/champion-qualification";
import type { EvolutionStrategyOrigin } from "../../evolution/domain/evolution-run";
import type {
  FitnessNormalizedMetrics,
  FitnessRawMetrics,
  SelectionStatus,
} from "../../evolution/domain/fitness-selection";
import type { CrossoverEvent } from "../../evolution/domain/genome-crossover";
import type { MutationEvent } from "../../evolution/domain/genome-mutation";
import type { RegimeRobustnessResult } from "../../evolution/domain/regime-robustness";
import type { WalkForwardValidationResult } from "../../evolution/domain/walk-forward-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type { ExperimentConfiguration } from "./experiment";

export type PersistedEvolutionRunStatus =
  "queued" | "running" | "completed" | "extinct" | "failed" | "cancelled";

export type ResearchRunPhase =
  | "preparing"
  | "evolution"
  | "stability_selection"
  | "candidate_validation"
  | "walk_forward"
  | "sealed_test"
  | "qualification"
  | "finished";

export type RunTerminationReason =
  | "requested_generations_completed"
  | "population_extinct"
  | "research_pipeline_failed"
  | "cancelled";

export interface ResearchDatasetMetadata {
  readonly source: string;
  readonly symbol: string;
  readonly timeframe: string;
  readonly startTimestamp: Date;
  readonly endTimestamp: Date;
  readonly barCount: number;
  readonly datasetFingerprint: string;
  readonly requestedStartTimestamp?: Date;
  readonly requestedEndTimestamp?: Date;
}

export interface EvolutionRun {
  readonly id: string;
  readonly experimentId: string;
  readonly status: PersistedEvolutionRunStatus;
  readonly phase: ResearchRunPhase;
  readonly seed: number;
  readonly requestedGenerationCount: number;
  readonly completedGenerationCount: number;
  readonly populationSize: number;
  readonly configurationSnapshot: ExperimentConfiguration;
  readonly dataset: ResearchDatasetMetadata;
  readonly startedAt: Date;
  readonly completedAt: Date | null;
  readonly provisionalChampionStrategyId: string | null;
  readonly qualifiedChampionStrategyId: string | null;
  readonly terminationReason: RunTerminationReason | null;
  readonly failureCategory: string | null;
  readonly createdAt: Date;
}

export interface PersistedGeneration {
  readonly id: string;
  readonly runId: string;
  readonly generationNumber: number;
  readonly generationSeed: number;
  readonly populationCount: number;
  readonly eligibleCount: number;
  readonly survivorCount: number;
  readonly eliteCount: number;
  readonly eliminatedCount: number;
  readonly bestStrategyId: string | null;
  readonly bestFitness: number | null;
  readonly createdAt: Date;
}

export type StrategyCreationOrigin =
  "initial" | "elite" | "crossover" | "mutation" | "crossover_mutation";

export interface PersistedStrategyInstance {
  readonly id: string;
  readonly sourceStrategyReference: string;
  readonly runId: string;
  readonly generationId: string;
  readonly generationNumber: number;
  readonly genome: StrategyGenome;
  readonly genomeFingerprint: string;
  readonly origin: StrategyCreationOrigin;
  readonly evolutionOrigin: EvolutionStrategyOrigin;
  readonly parentIds: readonly string[];
  readonly crossover: CrossoverEvent | null;
  readonly mutations: readonly MutationEvent[];
  readonly selectionStatus: SelectionStatus | "final_candidate";
  readonly eligible: boolean;
  readonly fitness: number | null;
  readonly rank: number | null;
  readonly rawFitness: FitnessRawMetrics | null;
  readonly normalizedFitness: FitnessNormalizedMetrics | null;
  readonly eligibilityReasons: readonly string[];
  readonly evaluation: HistoricalEvaluationResult;
  readonly createdAt: Date;
}

export interface PersistedLineage {
  readonly id: string;
  readonly runId: string;
  readonly childStrategyId: string;
  readonly parentAId: string | null;
  readonly parentBId: string | null;
  readonly crossover: CrossoverEvent | null;
  readonly mutations: readonly MutationEvent[];
  readonly originGeneration: number | null;
  readonly targetGeneration: number;
}

export interface PersistedQualificationEvidence {
  readonly id: string;
  readonly runId: string;
  readonly strategyId: string | null;
  readonly status: ResearchChampionQualification["status"];
  readonly candidateValidation: CandidateValidationResult | null;
  readonly walkForward: WalkForwardValidationResult | null;
  readonly sealedTestEvaluation: HistoricalEvaluationResult | null;
  readonly regime: RegimeRobustnessResult | null;
  readonly disqualificationReasons: readonly string[];
  readonly evidenceReferences: readonly string[];
  readonly createdAt: Date;
}

export interface StrategyLineageGraph {
  readonly nodes: readonly PersistedStrategyInstance[];
  readonly edges: readonly PersistedLineage[];
}

export interface FrontendSafeReasoningEvidenceItem {
  readonly kind:
    | "experiment"
    | "generation"
    | "strategy"
    | "evaluation"
    | "fitness"
    | "validation"
    | "regime"
    | "qualification";
  readonly label: string;
  readonly value: string | number | boolean | null;
  readonly status?: string;
  readonly sourceReference: string;
}

export interface FrontendSafeReasoningEvidence {
  readonly intent: string;
  readonly conclusion: string;
  readonly toolsUsed: readonly string[];
  readonly evidenceReferences: readonly string[];
  readonly evidence: readonly FrontendSafeReasoningEvidenceItem[];
}
