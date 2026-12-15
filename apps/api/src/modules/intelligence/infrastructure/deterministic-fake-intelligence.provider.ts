// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  MutationProposalContext,
  ResearchExplanationContext,
  StrategyHypothesisContext,
} from "../domain/intelligence-contracts";
import type {
  IntelligenceProvider,
  IntelligenceProviderFailure,
  IntelligenceProviderResult,
} from "../domain/intelligence-provider";

export interface DeterministicFakeIntelligenceOutputs {
  readonly hypotheses?: unknown;
  readonly mutation?: unknown;
  readonly explanation?: unknown;
}

export interface DeterministicFakeIntelligenceFailures {
  readonly hypotheses?: IntelligenceProviderFailure;
  readonly mutation?: IntelligenceProviderFailure;
  readonly explanation?: IntelligenceProviderFailure;
}

export interface DeterministicFakeIntelligenceProviderOptions {
  readonly outputs?: DeterministicFakeIntelligenceOutputs;
  readonly failures?: DeterministicFakeIntelligenceFailures;
}

const success = (output: unknown): IntelligenceProviderResult => ({
  status: "success",
  output,
});

const failure = (
  providerFailure: IntelligenceProviderFailure,
): IntelligenceProviderResult => ({
  status: "failure",
  failure: providerFailure,
});

const defaultHypotheses = (
  context: StrategyHypothesisContext,
): readonly unknown[] =>
  Array.from({ length: context.requestedCount }, (_, index) => {
    const family =
      context.allowedFamilies[index % context.allowedFamilies.length];
    const structure =
      context.allowedOptionStructures[
        index % context.allowedOptionStructures.length
      ];
    if (family === undefined || structure === undefined) {
      return {};
    }
    const isBearish =
      structure === "long_put" || structure === "bear_put_spread";
    return {
      family,
      direction: isBearish ? "bearish" : "bullish",
      rationale: `Deterministic ${family} research hypothesis.`,
      preferredRegime: { trend: "any", volatility: "any" },
      suggestedOptionStructure: structure,
      researchIntent: context.experimentObjective,
    };
  });

const defaultMutation = (context: MutationProposalContext): unknown => {
  const preferred = context.constraints.find(
    ({ gene }) => gene === "risk.maxCapitalPct",
  );
  const constraint = preferred ?? context.constraints[0];
  if (constraint === undefined) return null;
  const width =
    constraint.allowedRange.maximum - constraint.allowedRange.minimum;
  const current = constraint.currentValue ?? constraint.allowedRange.minimum;
  const increased = Math.min(
    constraint.allowedRange.maximum,
    current + width * 0.1,
  );
  const proposedValue =
    increased === current
      ? Math.max(constraint.allowedRange.minimum, current - width * 0.1)
      : increased;
  return {
    gene: constraint.gene,
    proposedValue: constraint.requiresInteger
      ? Math.round(proposedValue)
      : Number(proposedValue.toFixed(6)),
    rationale: "Deterministic bounded research mutation proposal.",
  };
};

const defaultExplanation = (context: ResearchExplanationContext): unknown => ({
  summary: `Deterministic explanation for ${context.outcome}.`,
  strengths: ["The explanation uses supplied deterministic evidence."],
  weaknesses: ["Research evidence does not guarantee future performance."],
  evidenceReferences: context.evidence.slice(0, 3).map(({ key }) => key),
});

export class DeterministicFakeIntelligenceProvider implements IntelligenceProvider {
  public constructor(
    private readonly options: DeterministicFakeIntelligenceProviderOptions = {},
  ) {}

  public proposeHypotheses(
    context: StrategyHypothesisContext,
  ): Promise<IntelligenceProviderResult> {
    const providerFailure = this.options.failures?.hypotheses;
    if (providerFailure !== undefined) {
      return Promise.resolve(failure(providerFailure));
    }
    return Promise.resolve(
      success(this.options.outputs?.hypotheses ?? defaultHypotheses(context)),
    );
  }

  public proposeMutation(
    context: MutationProposalContext,
  ): Promise<IntelligenceProviderResult> {
    const providerFailure = this.options.failures?.mutation;
    return Promise.resolve(
      providerFailure === undefined
        ? success(this.options.outputs?.mutation ?? defaultMutation(context))
        : failure(providerFailure),
    );
  }

  public explainResearchEvidence(
    context: ResearchExplanationContext,
  ): Promise<IntelligenceProviderResult> {
    const providerFailure = this.options.failures?.explanation;
    return Promise.resolve(
      providerFailure === undefined
        ? success(
            this.options.outputs?.explanation ?? defaultExplanation(context),
          )
        : failure(providerFailure),
    );
  }
}
