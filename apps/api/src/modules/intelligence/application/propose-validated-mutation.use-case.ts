// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { MutationResearchEvidence } from "../domain/intelligence-contracts";
import type { IntelligenceProvider } from "../domain/intelligence-provider";
import {
  createMutationGeneConstraints,
  validateMutationProposal,
  type MutationProposalValidationResult,
} from "../domain/mutation-proposal-validation";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  executeIntelligenceProviderCall,
  schemaFailure,
  type IntelligenceOperationResult,
  type IntelligenceRuntimePolicy,
} from "./intelligence-operation";
import {
  decodeUntrustedMutationProposal,
  isEmptyStructuredOutput,
} from "./structured-output-validation";

export interface ProposeValidatedMutationInput {
  readonly genome: StrategyGenome;
  readonly evidence: MutationResearchEvidence;
}

export class ProposeValidatedMutationUseCase {
  public constructor(
    private readonly provider: IntelligenceProvider,
    private readonly runtimePolicy: IntelligenceRuntimePolicy,
  ) {}

  public async execute(
    input: ProposeValidatedMutationInput,
  ): Promise<IntelligenceOperationResult<MutationProposalValidationResult>> {
    const context = {
      genome: input.genome,
      constraints: createMutationGeneConstraints(input.genome),
      evidence: input.evidence,
    };
    const providerResult = await executeIntelligenceProviderCall(
      () => this.provider.proposeMutation(context),
      this.runtimePolicy,
    );
    if (providerResult.status === "failure") return providerResult;
    if (isEmptyStructuredOutput(providerResult.output)) {
      return {
        status: "failure",
        failure: {
          code: "empty_response",
          message: "The intelligence provider returned no mutation proposal.",
        },
      };
    }
    const decoded = decodeUntrustedMutationProposal(providerResult.output);
    return decoded.isValid
      ? {
          status: "success",
          value: validateMutationProposal(input.genome, decoded.value),
        }
      : schemaFailure(decoded.message);
  }
}
