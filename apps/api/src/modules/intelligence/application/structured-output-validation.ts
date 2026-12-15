// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ResearchExplanation,
  ResearchExplanationContext,
  StrategyHypothesis,
  StrategyHypothesisContext,
} from "../domain/intelligence-contracts";
import type { UntrustedMutationProposal } from "../domain/mutation-proposal-validation";

interface DecodeSuccess<TValue> {
  readonly isValid: true;
  readonly value: TValue;
}

interface DecodeFailure {
  readonly isValid: false;
  readonly message: string;
}

export type DecodeResult<TValue> = DecodeSuccess<TValue> | DecodeFailure;

export const isEmptyStructuredOutput = (output: unknown): boolean =>
  output === null ||
  output === undefined ||
  (typeof output === "string" && output.trim() === "") ||
  (Array.isArray(output) && output.length === 0);

const strategyFamilies = [
  "momentum",
  "mean_reversion",
  "breakout",
  "volatility_expansion",
  "volatility_contraction",
] as const;
const strategyDirections = ["bullish", "bearish", "neutral"] as const;
const optionStructures = [
  "long_call",
  "long_put",
  "bull_call_spread",
  "bear_put_spread",
] as const;
const trendRegimes = ["any", "bullish", "bearish", "sideways"] as const;
const volatilityRegimes = ["any", "low", "normal", "high"] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const includesValue = <TValue extends string>(
  values: readonly TValue[],
  value: unknown,
): value is TValue =>
  typeof value === "string" && values.some((item) => item === value);

const decodeStringArray = (value: unknown): readonly string[] | undefined =>
  Array.isArray(value) && value.every(isNonEmptyString) ? value : undefined;

const decodeHypothesis = (value: unknown): StrategyHypothesis | undefined => {
  if (!isRecord(value) || !isRecord(value.preferredRegime)) return undefined;
  if (
    !includesValue(strategyFamilies, value.family) ||
    !includesValue(strategyDirections, value.direction) ||
    !isNonEmptyString(value.rationale) ||
    !includesValue(trendRegimes, value.preferredRegime.trend) ||
    !includesValue(volatilityRegimes, value.preferredRegime.volatility) ||
    !includesValue(optionStructures, value.suggestedOptionStructure) ||
    !isNonEmptyString(value.researchIntent)
  ) {
    return undefined;
  }
  return {
    family: value.family,
    direction: value.direction,
    rationale: value.rationale.trim(),
    preferredRegime: {
      trend: value.preferredRegime.trend,
      volatility: value.preferredRegime.volatility,
    },
    suggestedOptionStructure: value.suggestedOptionStructure,
    researchIntent: value.researchIntent.trim(),
  };
};

export const decodeStrategyHypotheses = (
  output: unknown,
  context: StrategyHypothesisContext,
): DecodeResult<readonly StrategyHypothesis[]> => {
  if (!Array.isArray(output) || output.length === 0) {
    return { isValid: false, message: "Hypothesis output must be non-empty." };
  }
  const hypotheses = output.map(decodeHypothesis);
  if (hypotheses.some((hypothesis) => hypothesis === undefined)) {
    return {
      isValid: false,
      message: "Hypothesis output does not match the required schema.",
    };
  }
  const validHypotheses = hypotheses.filter(
    (hypothesis): hypothesis is StrategyHypothesis => hypothesis !== undefined,
  );
  if (
    validHypotheses.length !== context.requestedCount ||
    validHypotheses.some(
      (hypothesis) =>
        !context.allowedFamilies.includes(hypothesis.family) ||
        !context.allowedOptionStructures.includes(
          hypothesis.suggestedOptionStructure,
        ),
    )
  ) {
    return {
      isValid: false,
      message: "Hypotheses exceed the supplied allowed research values.",
    };
  }
  return { isValid: true, value: validHypotheses };
};

export const decodeUntrustedMutationProposal = (
  output: unknown,
): DecodeResult<UntrustedMutationProposal> => {
  if (
    !isRecord(output) ||
    typeof output.gene !== "string" ||
    !("proposedValue" in output) ||
    !isNonEmptyString(output.rationale)
  ) {
    return {
      isValid: false,
      message: "Mutation output does not match the required schema.",
    };
  }
  return {
    isValid: true,
    value: {
      gene: output.gene,
      proposedValue: output.proposedValue,
      rationale: output.rationale.trim(),
    },
  };
};

export const decodeResearchExplanation = (
  output: unknown,
  context: ResearchExplanationContext,
): DecodeResult<ResearchExplanation> => {
  if (!isRecord(output) || !isNonEmptyString(output.summary)) {
    return {
      isValid: false,
      message: "Explanation output does not match the required schema.",
    };
  }
  const strengths = decodeStringArray(output.strengths);
  const weaknesses = decodeStringArray(output.weaknesses);
  const references = decodeStringArray(output.evidenceReferences);
  const allowedReferences = new Set(context.evidence.map(({ key }) => key));
  if (
    strengths === undefined ||
    weaknesses === undefined ||
    references === undefined ||
    references.some((reference) => !allowedReferences.has(reference))
  ) {
    return {
      isValid: false,
      message: "Explanation references must match supplied evidence keys.",
    };
  }
  return {
    isValid: true,
    value: {
      summary: output.summary.trim(),
      strengths,
      weaknesses,
      evidenceReferences: references,
    },
  };
};
