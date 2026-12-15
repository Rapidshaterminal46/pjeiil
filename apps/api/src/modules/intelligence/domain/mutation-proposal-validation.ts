// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import {
  applyEvolvableNumericGene,
  getEvolvableNumericGenes,
  isEvolvableGenePath,
} from "../../evolution/domain/genome-mutation";
import { calculateGenomeFingerprint } from "../../strategies/domain/genome-fingerprint";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import type {
  LlmMutationProposal,
  MutationGeneConstraint,
} from "./intelligence-contracts";

export type MutationProposalRejectionReason =
  | "unknown_gene"
  | "invalid_value_type"
  | "outside_gene_bounds"
  | "genome_invariant_violation"
  | "no_actual_change";

export interface UntrustedMutationProposal {
  readonly gene: string;
  readonly proposedValue: unknown;
  readonly rationale: string;
}

export interface AcceptedMutationProposalValidationResult {
  readonly accepted: true;
  readonly proposal: LlmMutationProposal;
  readonly resultingGenome: StrategyGenome;
  readonly resultingFingerprint: string;
  readonly rejectionReasons: readonly [];
}

export interface RejectedMutationProposalValidationResult {
  readonly accepted: false;
  readonly proposal: UntrustedMutationProposal;
  readonly rejectionReasons: readonly MutationProposalRejectionReason[];
}

export type MutationProposalValidationResult =
  | AcceptedMutationProposalValidationResult
  | RejectedMutationProposalValidationResult;

export const createMutationGeneConstraints = (
  genome: StrategyGenome,
): readonly MutationGeneConstraint[] =>
  getEvolvableNumericGenes(genome).map((gene) => ({
    gene: gene.path,
    currentValue: gene.currentValue,
    allowedRange: gene.range,
    requiresInteger: gene.isInteger,
  }));

export const validateMutationProposal = (
  sourceGenome: StrategyGenome,
  proposal: UntrustedMutationProposal,
): MutationProposalValidationResult => {
  if (!isEvolvableGenePath(proposal.gene)) {
    return {
      accepted: false,
      proposal,
      rejectionReasons: ["unknown_gene"],
    };
  }

  const constraint = createMutationGeneConstraints(sourceGenome).find(
    ({ gene }) => gene === proposal.gene,
  );
  if (constraint === undefined) {
    throw new Error(`Missing mutation constraint for ${proposal.gene}.`);
  }
  if (
    typeof proposal.proposedValue !== "number" ||
    !Number.isFinite(proposal.proposedValue) ||
    (constraint.requiresInteger && !Number.isInteger(proposal.proposedValue))
  ) {
    return {
      accepted: false,
      proposal,
      rejectionReasons: ["invalid_value_type"],
    };
  }
  if (
    proposal.proposedValue < constraint.allowedRange.minimum ||
    proposal.proposedValue > constraint.allowedRange.maximum
  ) {
    return {
      accepted: false,
      proposal,
      rejectionReasons: ["outside_gene_bounds"],
    };
  }
  if (proposal.proposedValue === constraint.currentValue) {
    return {
      accepted: false,
      proposal,
      rejectionReasons: ["no_actual_change"],
    };
  }

  const resultingGenome = applyEvolvableNumericGene(
    sourceGenome,
    proposal.gene,
    proposal.proposedValue,
  );
  const validation = validateStrategyGenome(resultingGenome);
  if (!validation.isValid) {
    return {
      accepted: false,
      proposal,
      rejectionReasons: ["genome_invariant_violation"],
    };
  }

  return {
    accepted: true,
    proposal: {
      gene: proposal.gene,
      proposedValue: proposal.proposedValue,
      rationale: proposal.rationale,
    },
    resultingGenome,
    resultingFingerprint: calculateGenomeFingerprint(resultingGenome),
    rejectionReasons: [],
  };
};
