// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type {
  ResearchExplanation,
  ResearchExplanationContext,
} from "../domain/intelligence-contracts";
import type { IntelligenceProvider } from "../domain/intelligence-provider";
import {
  executeIntelligenceProviderCall,
  schemaFailure,
  type IntelligenceOperationResult,
  type IntelligenceRuntimePolicy,
} from "./intelligence-operation";
import {
  decodeResearchExplanation,
  isEmptyStructuredOutput,
} from "./structured-output-validation";

const evidenceKeyPattern = /^[a-z][a-zA-Z0-9_.-]*$/;

const validateContext = (context: ResearchExplanationContext): void => {
  if (context.evidence.length === 0) {
    throw new Error("Research explanation evidence must not be empty.");
  }
  const keys = new Set<string>();
  context.evidence.forEach(({ key, value }) => {
    if (!evidenceKeyPattern.test(key) || keys.has(key)) {
      throw new Error("Research evidence keys must be stable and unique.");
    }
    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new Error("Research evidence numeric values must be finite.");
    }
    keys.add(key);
  });
};

export class ExplainResearchEvidenceUseCase {
  public constructor(
    private readonly provider: IntelligenceProvider,
    private readonly runtimePolicy: IntelligenceRuntimePolicy,
  ) {}

  public async execute(
    context: ResearchExplanationContext,
  ): Promise<IntelligenceOperationResult<ResearchExplanation>> {
    validateContext(context);
    const providerResult = await executeIntelligenceProviderCall(
      () => this.provider.explainResearchEvidence(context),
      this.runtimePolicy,
    );
    if (providerResult.status === "failure") return providerResult;
    if (isEmptyStructuredOutput(providerResult.output)) {
      return {
        status: "failure",
        failure: {
          code: "empty_response",
          message: "The intelligence provider returned no explanation.",
        },
      };
    }
    const decoded = decodeResearchExplanation(providerResult.output, context);
    return decoded.isValid
      ? { status: "success", value: decoded.value }
      : schemaFailure(decoded.message);
  }
}
