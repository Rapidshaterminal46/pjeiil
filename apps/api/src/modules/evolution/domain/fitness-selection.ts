// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { HistoricalEvaluationResult } from "../../evaluation/domain/historical-evaluation";
import {
  DEFAULT_FITNESS_POLICY,
  validateFitnessPolicy,
  type FitnessPolicy,
} from "./fitness-policy";

export interface FitnessCandidate {
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly evaluation: HistoricalEvaluationResult;
}

export type FitnessEligibilityReason =
  | "invalid_metrics"
  | "genome_fingerprint_mismatch"
  | "minimum_trade_count_not_met"
  | "maximum_drawdown_exceeded"
  | "positive_expectancy_required"
  | "risk_violation_present"
  | "duplicate_genome";

export interface FitnessRawMetrics {
  readonly excessReturn: number;
  readonly drawdown: number;
  readonly returnToDrawdown: number;
  readonly expectancyReturnProxy: number;
  readonly profitFactor: number;
  readonly efficiency: number;
}

export interface FitnessNormalizedMetrics {
  readonly excessReturn: number;
  readonly drawdown: number;
  readonly returnToDrawdown: number;
  readonly expectancy: number;
  readonly profitFactor: number;
  readonly efficiency: number;
}

export interface FitnessResult {
  readonly strategyId: string;
  readonly genomeFingerprint: string;
  readonly eligible: boolean;
  readonly eligibilityReasons: readonly FitnessEligibilityReason[];
  readonly fitness: number | null;
  readonly raw: FitnessRawMetrics | null;
  readonly normalized: FitnessNormalizedMetrics | null;
}

export type SelectionStatus =
  "elite" | "survivor" | "eliminated" | "ineligible";

export interface RankedStrategy extends FitnessResult {
  readonly rank: number | null;
  readonly selectionStatus: SelectionStatus;
}

export interface PopulationSelectionResult {
  readonly ranked: readonly RankedStrategy[];
  readonly elites: readonly RankedStrategy[];
  readonly survivors: readonly RankedStrategy[];
  readonly eliminated: readonly RankedStrategy[];
  readonly ineligible: readonly RankedStrategy[];
}

interface EligibleAssessment {
  readonly candidate: FitnessCandidate;
  readonly raw: FitnessRawMetrics;
}

interface ScoredFitnessResult extends FitnessResult {
  readonly eligible: true;
  readonly fitness: number;
  readonly raw: FitnessRawMetrics;
  readonly normalized: FitnessNormalizedMetrics;
}

const scoreTolerance = 1e-12;

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const boundedRatio = (
  numerator: number,
  denominator: number,
  policy: FitnessPolicy,
): number =>
  clamp(
    numerator / Math.max(denominator, policy.divisionEpsilon),
    -policy.comparableRatioCap,
    policy.comparableRatioCap,
  );

const hasValidEvidence = (evaluation: HistoricalEvaluationResult): boolean => {
  const { metrics, benchmark } = evaluation;
  const numericEvidence = [
    metrics.initialCapital,
    metrics.finalEquity,
    metrics.netPnl,
    metrics.totalReturnDecimal,
    metrics.maximumDrawdownDecimal,
    metrics.tradeCount,
    metrics.winningTrades,
    metrics.losingTrades,
    metrics.winRate,
    metrics.averageWin,
    metrics.averageLoss,
    metrics.expectancyCurrencyPerTrade,
    metrics.grossProfit,
    metrics.grossLoss,
    metrics.averageHoldingBars,
    metrics.exposureDecimal,
    metrics.turnover,
    benchmark.totalReturnDecimal,
    benchmark.maximumDrawdownDecimal,
  ];

  return (
    numericEvidence.every(Number.isFinite) &&
    metrics.initialCapital > 0 &&
    Number.isInteger(metrics.tradeCount) &&
    metrics.tradeCount >= 0 &&
    metrics.maximumDrawdownDecimal <= 0 &&
    metrics.exposureDecimal >= 0 &&
    (metrics.profitFactor === null ||
      (Number.isFinite(metrics.profitFactor) && metrics.profitFactor >= 0))
  );
};

const calculateRawMetrics = (
  evaluation: HistoricalEvaluationResult,
  policy: FitnessPolicy,
): FitnessRawMetrics => {
  const { metrics, benchmark } = evaluation;
  const drawdown = Math.abs(metrics.maximumDrawdownDecimal);
  const comparableProfitFactor =
    metrics.profitFactor === null
      ? policy.profitFactorCap
      : Math.min(metrics.profitFactor, policy.profitFactorCap);

  return {
    excessReturn: metrics.totalReturnDecimal - benchmark.totalReturnDecimal,
    drawdown,
    returnToDrawdown: boundedRatio(
      metrics.totalReturnDecimal,
      drawdown,
      policy,
    ),
    expectancyReturnProxy:
      metrics.expectancyCurrencyPerTrade / metrics.initialCapital,
    profitFactor: comparableProfitFactor,
    efficiency: boundedRatio(
      metrics.totalReturnDecimal,
      metrics.exposureDecimal,
      policy,
    ),
  };
};

const assessCandidate = (
  candidate: FitnessCandidate,
  policy: FitnessPolicy,
): FitnessResult | EligibleAssessment => {
  const reasons: FitnessEligibilityReason[] = [];
  const isEvidenceValid = hasValidEvidence(candidate.evaluation);

  if (!isEvidenceValid) reasons.push("invalid_metrics");
  if (candidate.genomeFingerprint !== candidate.evaluation.genomeFingerprint) {
    reasons.push("genome_fingerprint_mismatch");
  }
  if (
    Number.isFinite(candidate.evaluation.metrics.tradeCount) &&
    candidate.evaluation.metrics.tradeCount < policy.minimumTrades
  ) {
    reasons.push("minimum_trade_count_not_met");
  }
  if (
    Number.isFinite(candidate.evaluation.metrics.maximumDrawdownDecimal) &&
    Math.abs(candidate.evaluation.metrics.maximumDrawdownDecimal) >
      policy.maximumDrawdownDecimal
  ) {
    reasons.push("maximum_drawdown_exceeded");
  }
  if (
    policy.requirePositiveExpectancy &&
    Number.isFinite(candidate.evaluation.metrics.expectancyCurrencyPerTrade) &&
    candidate.evaluation.metrics.expectancyCurrencyPerTrade <= 0
  ) {
    reasons.push("positive_expectancy_required");
  }
  if (
    !policy.allowRiskViolations &&
    candidate.evaluation.riskViolations.length > 0
  ) {
    reasons.push("risk_violation_present");
  }

  let raw = isEvidenceValid
    ? calculateRawMetrics(candidate.evaluation, policy)
    : null;
  if (
    raw !== null &&
    Object.values(raw).some((value) => !Number.isFinite(value))
  ) {
    raw = null;
    reasons.push("invalid_metrics");
  }
  if (reasons.length > 0 || raw === null) {
    return {
      strategyId: candidate.strategyId,
      genomeFingerprint: candidate.genomeFingerprint,
      eligible: false,
      eligibilityReasons: reasons,
      fitness: null,
      raw,
      normalized: null,
    };
  }

  return { candidate, raw };
};

const normalizeComponent = (
  assessments: readonly EligibleAssessment[],
  valueOf: (raw: FitnessRawMetrics) => number,
  isHigherBetter: boolean,
): ReadonlyMap<string, number> => {
  const distinctValues = [
    ...new Set(assessments.map((assessment) => valueOf(assessment.raw))),
  ].sort((left, right) => (isHigherBetter ? left - right : right - left));
  const denominator = distinctValues.length - 1;
  const normalizedByValue = new Map<number, number>();

  distinctValues.forEach((value, index) => {
    // A single eligible value receives full evidence rather than dividing by zero.
    normalizedByValue.set(value, denominator === 0 ? 1 : index / denominator);
  });

  return new Map(
    assessments.map((assessment) => [
      assessment.candidate.strategyId,
      normalizedByValue.get(valueOf(assessment.raw)) ?? 1,
    ]),
  );
};

const scoreAssessments = (
  assessments: readonly EligibleAssessment[],
  policy: FitnessPolicy,
): readonly ScoredFitnessResult[] => {
  const excessReturn = normalizeComponent(
    assessments,
    (raw) => raw.excessReturn,
    true,
  );
  const drawdown = normalizeComponent(
    assessments,
    (raw) => raw.drawdown,
    false,
  );
  const returnToDrawdown = normalizeComponent(
    assessments,
    (raw) => raw.returnToDrawdown,
    true,
  );
  const expectancy = normalizeComponent(
    assessments,
    (raw) => raw.expectancyReturnProxy,
    true,
  );
  const profitFactor = normalizeComponent(
    assessments,
    (raw) => raw.profitFactor,
    true,
  );
  const efficiency = normalizeComponent(
    assessments,
    (raw) => raw.efficiency,
    true,
  );

  return assessments.map(({ candidate, raw }) => {
    const normalized: FitnessNormalizedMetrics = {
      excessReturn: excessReturn.get(candidate.strategyId) ?? 1,
      drawdown: drawdown.get(candidate.strategyId) ?? 1,
      returnToDrawdown: returnToDrawdown.get(candidate.strategyId) ?? 1,
      expectancy: expectancy.get(candidate.strategyId) ?? 1,
      profitFactor: profitFactor.get(candidate.strategyId) ?? 1,
      efficiency: efficiency.get(candidate.strategyId) ?? 1,
    };
    const weightedFitness =
      normalized.excessReturn * policy.weights.excessReturn +
      normalized.drawdown * policy.weights.drawdown +
      normalized.returnToDrawdown * policy.weights.returnToDrawdown +
      normalized.expectancy * policy.weights.expectancy +
      normalized.profitFactor * policy.weights.profitFactor +
      normalized.efficiency * policy.weights.efficiency;

    return {
      strategyId: candidate.strategyId,
      genomeFingerprint: candidate.genomeFingerprint,
      eligible: true,
      eligibilityReasons: [],
      fitness: clamp(weightedFitness, 0, 1),
      raw,
      normalized,
    };
  });
};

const compareScoredResults = (
  left: ScoredFitnessResult,
  right: ScoredFitnessResult,
): number => {
  const fitnessDifference = right.fitness - left.fitness;
  if (Math.abs(fitnessDifference) > scoreTolerance) return fitnessDifference;

  const drawdownDifference = left.raw.drawdown - right.raw.drawdown;
  if (Math.abs(drawdownDifference) > scoreTolerance) return drawdownDifference;

  const excessReturnDifference = right.raw.excessReturn - left.raw.excessReturn;
  if (Math.abs(excessReturnDifference) > scoreTolerance) {
    return excessReturnDifference;
  }

  return (
    left.genomeFingerprint.localeCompare(right.genomeFingerprint) ||
    left.strategyId.localeCompare(right.strategyId)
  );
};

const asDuplicateResult = (result: ScoredFitnessResult): FitnessResult => ({
  strategyId: result.strategyId,
  genomeFingerprint: result.genomeFingerprint,
  eligible: false,
  eligibilityReasons: ["duplicate_genome"],
  fitness: null,
  raw: result.raw,
  normalized: null,
});

const asIneligibleRankedStrategy = (result: FitnessResult): RankedStrategy => ({
  ...result,
  rank: null,
  selectionStatus: "ineligible",
});

const validateCandidateIdentities = (
  candidates: readonly FitnessCandidate[],
): void => {
  const strategyIds = new Set<string>();
  candidates.forEach((candidate) => {
    if (candidate.strategyId.trim() === "") {
      throw new Error("strategyId must not be empty.");
    }
    if (strategyIds.has(candidate.strategyId)) {
      throw new Error("strategyId must be unique within a population.");
    }
    strategyIds.add(candidate.strategyId);
  });
};

export const evaluatePopulationFitness = (
  candidates: readonly FitnessCandidate[],
  policy: FitnessPolicy = DEFAULT_FITNESS_POLICY,
): PopulationSelectionResult => {
  validateFitnessPolicy(policy);
  validateCandidateIdentities(candidates);

  const initiallyEligible: EligibleAssessment[] = [];
  const ineligibleResults: FitnessResult[] = [];
  candidates.forEach((candidate) => {
    const assessment = assessCandidate(candidate, policy);
    if ("candidate" in assessment) initiallyEligible.push(assessment);
    else ineligibleResults.push(assessment);
  });

  // Score once to select the strongest representative of each fingerprint.
  const preliminaryRanking = [
    ...scoreAssessments(initiallyEligible, policy),
  ].sort(compareScoredResults);
  const retainedFingerprints = new Set<string>();
  const retainedStrategyIds = new Set<string>();
  preliminaryRanking.forEach((result) => {
    if (retainedFingerprints.has(result.genomeFingerprint)) {
      ineligibleResults.push(asDuplicateResult(result));
      return;
    }
    retainedFingerprints.add(result.genomeFingerprint);
    retainedStrategyIds.add(result.strategyId);
  });

  const uniqueEligible = initiallyEligible.filter((assessment) =>
    retainedStrategyIds.has(assessment.candidate.strategyId),
  );
  const finalRanking = [...scoreAssessments(uniqueEligible, policy)].sort(
    compareScoredResults,
  );
  const eligibleCount = finalRanking.length;
  const eliteCount =
    eligibleCount > 0 && policy.eliteFraction > 0
      ? Math.min(
          eligibleCount,
          Math.max(1, Math.floor(eligibleCount * policy.eliteFraction)),
        )
      : 0;
  // Survivor fraction is a fraction of the full eligible population; remainders are eliminated.
  const survivorCount = Math.min(
    eligibleCount - eliteCount,
    Math.floor(eligibleCount * policy.survivorFraction),
  );
  const ranked = finalRanking.map<RankedStrategy>((result, index) => ({
    ...result,
    rank: index + 1,
    selectionStatus:
      index < eliteCount
        ? "elite"
        : index < eliteCount + survivorCount
          ? "survivor"
          : "eliminated",
  }));
  const ineligible = ineligibleResults
    .map(asIneligibleRankedStrategy)
    .sort(
      (left, right) =>
        left.genomeFingerprint.localeCompare(right.genomeFingerprint) ||
        left.strategyId.localeCompare(right.strategyId),
    );

  return {
    ranked,
    elites: ranked.filter((result) => result.selectionStatus === "elite"),
    survivors: ranked.filter((result) => result.selectionStatus === "survivor"),
    eliminated: ranked.filter(
      (result) => result.selectionStatus === "eliminated",
    ),
    ineligible,
  };
};
