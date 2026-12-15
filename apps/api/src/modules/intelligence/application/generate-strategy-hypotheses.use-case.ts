import type { StrategyHypothesisContext } from "../domain/intelligence-contracts";
import type { IntelligenceProvider } from "../domain/intelligence-provider";
import {
  executeIntelligenceProviderCall,
  schemaFailure,
  type IntelligenceOperationResult,
  type IntelligenceRuntimePolicy,
} from "./intelligence-operation";
import {
  decodeStrategyHypotheses,
  isEmptyStructuredOutput,
} from "./structured-output-validation";
import type { StrategyHypothesis } from "../domain/intelligence-contracts";

const validateContext = (context: StrategyHypothesisContext): void => {
  if (
    !Number.isInteger(context.requestedCount) ||
    context.requestedCount < 1 ||
    context.requestedCount > 10
  ) {
    throw new Error("requestedCount must be an integer between 1 and 10.");
  }
  if (
    context.allowedUnderlyings.length === 0 ||
    context.allowedUnderlyings.some(
      (underlying) => !/^[A-Z]{1,10}$/.test(underlying),
    )
  ) {
    throw new Error("allowedUnderlyings must contain valid market symbols.");
  }
  if (
    context.allowedFamilies.length === 0 ||
    context.allowedOptionStructures.length === 0
  ) {
    throw new Error("Hypothesis allowed-value sets must not be empty.");
  }
  if (context.experimentObjective.trim() === "") {
    throw new Error("experimentObjective must not be empty.");
  }
};

export class GenerateStrategyHypothesesUseCase {
  public constructor(
    private readonly provider: IntelligenceProvider,
    private readonly runtimePolicy: IntelligenceRuntimePolicy,
  ) {}

  public async execute(
    context: StrategyHypothesisContext,
  ): Promise<IntelligenceOperationResult<readonly StrategyHypothesis[]>> {
    validateContext(context);
    const providerResult = await executeIntelligenceProviderCall(
      () => this.provider.proposeHypotheses(context),
      this.runtimePolicy,
    );
    if (providerResult.status === "failure") return providerResult;
    if (isEmptyStructuredOutput(providerResult.output)) {
      return {
        status: "failure",
        failure: {
          code: "empty_response",
          message: "The intelligence provider returned no hypotheses.",
        },
      };
    }
    const decoded = decodeStrategyHypotheses(providerResult.output, context);
    return decoded.isValid
      ? { status: "success", value: decoded.value }
      : schemaFailure(decoded.message);
  }
}
