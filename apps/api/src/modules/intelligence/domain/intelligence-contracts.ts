import type {
  OptionStructure,
  StrategyDirection,
  StrategyFamily,
  StrategyGenome,
  TrendRegime,
  VolatilityRegime,
} from "../../strategies/domain/strategy-genome";
import type { EvolvableGenePath } from "../../evolution/domain/genome-mutation";
import type { NumericRange } from "../../strategies/domain/gene-bounds";

export type ResearchRiskPreference = "conservative" | "balanced" | "aggressive";

export type PopulationDiversityPreference = "focused" | "balanced" | "broad";

export interface PreferredStrategyRegime {
  readonly trend: TrendRegime;
  readonly volatility: VolatilityRegime;
}

export interface StrategyHypothesis {
  readonly family: StrategyFamily;
  readonly direction: StrategyDirection;
  readonly rationale: string;
  readonly preferredRegime: PreferredStrategyRegime;
  readonly suggestedOptionStructure: OptionStructure;
  readonly researchIntent: string;
}

export interface StrategyHypothesisContext {
  readonly allowedUnderlyings: readonly string[];
  readonly allowedFamilies: readonly StrategyFamily[];
  readonly allowedOptionStructures: readonly OptionStructure[];
  readonly experimentObjective: string;
  readonly riskPreference: ResearchRiskPreference;
  readonly diversityPreference: PopulationDiversityPreference;
  readonly requestedCount: number;
  readonly previousHypothesisSummaries?: readonly string[];
}

export interface MutationGeneConstraint {
  readonly gene: EvolvableGenePath;
  readonly currentValue: number | undefined;
  readonly allowedRange: NumericRange;
  readonly requiresInteger: boolean;
}

export interface MutationResearchEvidence {
  readonly evidenceReferences: readonly string[];
  readonly historicalReturnDecimal: number;
  readonly maximumDrawdownDecimal: number;
  readonly expectancyCurrencyPerTrade: number;
  readonly validationFailureReasons: readonly string[];
  readonly regimeFailureReasons: readonly string[];
}

export interface MutationProposalContext {
  readonly genome: StrategyGenome;
  readonly constraints: readonly MutationGeneConstraint[];
  readonly evidence: MutationResearchEvidence;
}

export interface LlmMutationProposal {
  readonly gene: EvolvableGenePath;
  readonly proposedValue: number;
  readonly rationale: string;
}

export type ResearchExplanationOutcome =
  | "survived"
  | "eliminated"
  | "validation_failed"
  | "qualified_research_champion"
  | "mutation_applied";

export type ResearchEvidenceValue = string | number | boolean | null;

export interface ResearchEvidenceFact {
  readonly key: string;
  readonly value: ResearchEvidenceValue;
}

export interface ResearchExplanationContext {
  readonly outcome: ResearchExplanationOutcome;
  readonly evidence: readonly ResearchEvidenceFact[];
}

export interface ResearchExplanation {
  readonly summary: string;
  readonly strengths: readonly string[];
  readonly weaknesses: readonly string[];
  readonly evidenceReferences: readonly string[];
}
