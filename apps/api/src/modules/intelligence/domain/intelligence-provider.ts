// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  MutationProposalContext,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "./intelligence-contracts";

export type IntelligenceProviderFailureCode =
  | "disabled"
  | "authentication_failed"
  | "rate_limited"
  | "quota_exceeded"
  | "capability_unsupported"
  | "provider_unavailable"
  | "timeout"
  | "incomplete_response"
  | "malformed_output"
  | "schema_mismatch"
  | "empty_response"
  | "unknown_provider_failure";

export interface IntelligenceProviderFailure {
  readonly code: IntelligenceProviderFailureCode;
  readonly message: string;
}

export interface IntelligenceProviderSuccess {
  readonly status: "success";
  readonly output: unknown;
}

export interface IntelligenceProviderFailed {
  readonly status: "failure";
  readonly failure: IntelligenceProviderFailure;
}

export type IntelligenceProviderResult =
  IntelligenceProviderSuccess | IntelligenceProviderFailed;

export interface IntelligenceProvider {
  proposeHypotheses(
    context: StrategyHypothesisContext,
  ): Promise<IntelligenceProviderResult>;
  proposeMutation(
    context: MutationProposalContext,
  ): Promise<IntelligenceProviderResult>;
  explainResearchEvidence(
    context: ResearchExplanationContext,
  ): Promise<IntelligenceProviderResult>;
}
