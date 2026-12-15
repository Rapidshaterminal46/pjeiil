import { RunHistoricalEvaluationUseCase } from "../../evaluation/application/run-historical-evaluation.use-case";
import { splitChronologicalBars } from "../domain/chronological-split";
import type {
  ChampionCandidate,
  EvaluatedEvolutionStrategy,
  EvolutionRunResult,
  GenerationResult,
} from "../domain/evolution-run";
import type {
  RunValidatedEvolutionInput,
  ValidatedEvolutionResult,
} from "../domain/research-validation";
import { runWalkForwardValidation } from "../domain/walk-forward-validation";
import { RunEvolutionUseCase } from "./run-evolution.use-case";
import { ValidateEvolutionChampionUseCase } from "./validate-evolution-champion.use-case";
import {
  assessRegimeRobustness,
  attributeTradesToEntryRegimes,
} from "../domain/regime-robustness";
import {
  calculateReturnDegradation,
  calculateReturnPerBar,
} from "../domain/candidate-validation";

const toChampionCandidate = (
  evaluated: EvaluatedEvolutionStrategy,
): ChampionCandidate | null => {
  const { strategy, evaluation, fitness } = evaluated;

  if (
    !fitness.eligible ||
    fitness.fitness === null ||
    fitness.raw === null ||
    fitness.normalized === null
  ) {
    return null;
  }

  return {
    strategyId: strategy.strategyId,
    generationIndex: strategy.generationIndex,
    origin: strategy.origin,
    genome: strategy.genome,
    genomeFingerprint: strategy.genomeFingerprint,
    fitness: fitness.fitness,
    rawFitness: fitness.raw,
    normalizedFitness: fitness.normalized,
    historicalMetrics: evaluation.metrics,
    benchmark: evaluation.benchmark,
    parentIds: strategy.parentIds,

    ...(strategy.crossover === undefined
      ? {}
      : {
          crossover: strategy.crossover,
        }),

    mutations: strategy.mutations,
  };
};

interface InnerResearchPartition {
  readonly developmentBars: RunValidatedEvolutionInput["bars"];
  readonly selectionBars: RunValidatedEvolutionInput["bars"];
}

const splitInnerResearchTraining = (
  bars: RunValidatedEvolutionInput["bars"],
): InnerResearchPartition => {
  if (bars.length < 10) {
    throw new Error(
      "Research training partition is too small for nested selection.",
    );
  }

  const splitIndex = Math.floor(bars.length * 0.7);

  if (splitIndex < 1 || splitIndex >= bars.length) {
    throw new Error("Nested research split produced an empty partition.");
  }

  return {
    developmentBars: bars.slice(0, splitIndex),

    selectionBars: bars.slice(splitIndex),
  };
};

export type ValidatedEvolutionProgressPhase =
  | "evolution"
  | "stability_selection"
  | "candidate_validation"
  | "walk_forward"
  | "sealed_test";

export interface ValidatedEvolutionProgressObserver {
  readonly onPhaseChange: (
    phase: ValidatedEvolutionProgressPhase,
  ) => Promise<void>;

  readonly onGenerationComplete: (
    generation: GenerationResult,
  ) => Promise<void>;
}

export class RunValidatedEvolutionUseCase {
  private readonly evolution = new RunEvolutionUseCase();
  private readonly championValidation = new ValidateEvolutionChampionUseCase();
  private readonly historicalEvaluation = new RunHistoricalEvaluationUseCase();

  private selectNestedHoldoutChampion(
    evolution: EvolutionRunResult,
    developmentBars: RunValidatedEvolutionInput["bars"],
    selectionBars: RunValidatedEvolutionInput["bars"],
    input: RunValidatedEvolutionInput,
  ): ChampionCandidate | null {
    if (evolution.status === "population_extinct") {
      return null;
    }

    const finalGeneration = evolution.generations.at(-1);

    if (finalGeneration === undefined) {
      return null;
    }

    const rankedCandidates = [...finalGeneration.evaluatedStrategies]
      .filter(
        ({ fitness }) =>
          fitness.eligible &&
          fitness.rank !== null &&
          (fitness.selectionStatus === "elite" ||
            fitness.selectionStatus === "survivor"),
      )
      .sort(
        (left, right) =>
          (left.fitness.rank ?? Number.MAX_SAFE_INTEGER) -
          (right.fitness.rank ?? Number.MAX_SAFE_INTEGER),
      );

    interface HoldoutAssessment {
      readonly candidate: ChampionCandidate;
      readonly originalRank: number;
      readonly returnDegradation: number | null;
      readonly passesNestedDegradation: boolean;

      readonly tradeCount: number;
      readonly totalReturnDecimal: number;
      readonly expectancyCurrencyPerTrade: number;
      readonly profitFactor: number | null;
      readonly maximumDrawdownDecimal: number;
      readonly riskViolationCount: number;

      readonly observedRegimes: number;
      readonly sufficientlySampledRegimes: number;
      readonly hasMinimumRegimeCoverage: boolean;
      readonly losingRegimeFraction: number;
      readonly maximumSingleRegimeDependencyFraction: number;
    }

    const assessments: HoldoutAssessment[] = [];

    /*
     * Regime classification needs the completed history
     * preceding every selection-period entry.
     *
     * Trades still come ONLY from selectionBars.
     * developmentBars are context only.
     */
    const regimeContextBars = [...developmentBars, ...selectionBars];

    for (const evaluated of rankedCandidates) {
      const candidate = toChampionCandidate(evaluated);

      if (candidate === null) {
        continue;
      }

      const holdoutEvaluation = this.historicalEvaluation.execute({
        genome: candidate.genome,

        bars: selectionBars,

        signalContextBars: developmentBars,

        initialCapital: input.initialCapital,

        transactionCostBps: input.transactionCostBps,

        slippageBps: input.slippageBps,
      });

      const developmentReturnPerBar = calculateReturnPerBar(
        evaluated.evaluation.metrics.totalReturnDecimal,
        evaluated.evaluation.period.barCount,
      );

      const holdoutReturnPerBar = calculateReturnPerBar(
        holdoutEvaluation.metrics.totalReturnDecimal,
        holdoutEvaluation.period.barCount,
      );

      const returnDegradation = calculateReturnDegradation(
        developmentReturnPerBar,
        holdoutReturnPerBar,
        input.validationPolicy.degradationEpsilon,
      );

      const passesNestedDegradation =
        returnDegradation !== null &&
        returnDegradation <=
          input.validationPolicy.maximumPerformanceDegradation;

      const attributedTrades = attributeTradesToEntryRegimes(
        holdoutEvaluation,
        regimeContextBars,
        input.regimeClassifierPolicy,
      );

      const regimeEvidence = assessRegimeRobustness(
        attributedTrades,
        input.initialCapital,
        input.regimePolicy,
      );

      assessments.push({
        candidate,

        originalRank: evaluated.fitness.rank ?? Number.MAX_SAFE_INTEGER,

        tradeCount: holdoutEvaluation.metrics.tradeCount,

        totalReturnDecimal: holdoutEvaluation.metrics.totalReturnDecimal,

        expectancyCurrencyPerTrade:
          holdoutEvaluation.metrics.expectancyCurrencyPerTrade,

        profitFactor: holdoutEvaluation.metrics.profitFactor,

        returnDegradation,
        passesNestedDegradation,

        maximumDrawdownDecimal: Math.abs(
          holdoutEvaluation.metrics.maximumDrawdownDecimal,
        ),

        riskViolationCount: holdoutEvaluation.riskViolations.length,

        observedRegimes: regimeEvidence.summary.observedRegimes,

        sufficientlySampledRegimes:
          regimeEvidence.summary.sufficientlySampledRegimes,

        hasMinimumRegimeCoverage:
          regimeEvidence.summary.sufficientlySampledRegimes >=
          input.regimePolicy.minimumObservedRegimes,

        losingRegimeFraction: regimeEvidence.summary.losingRegimeFraction,

        maximumSingleRegimeDependencyFraction:
          regimeEvidence.summary.maximumSingleRegimeDependencyFraction,
      });
    }

    assessments.sort((left, right) => {
      /*
       * 1. Safety first.
       */
      const riskDifference = left.riskViolationCount - right.riskViolationCount;

      if (riskDifference !== 0) {
        return riskDifference;
      }

      const degradationPassDifference =
        Number(right.passesNestedDegradation) -
        Number(left.passesNestedDegradation);

      if (degradationPassDifference !== 0) {
        return degradationPassDifference;
      }

      if (left.returnDegradation !== null && right.returnDegradation !== null) {
        const degradationDifference =
          left.returnDegradation - right.returnDegradation;

        if (Math.abs(degradationDifference) > 1e-12) {
          return degradationDifference;
        }
      }

      /*
       * 2. Prefer candidates that are actually
       * profitable on the unseen nested holdout.
       */
      const positiveReturnDifference =
        Number(right.totalReturnDecimal > 0) -
        Number(left.totalReturnDecimal > 0);

      if (positiveReturnDifference !== 0) {
        return positiveReturnDifference;
      }

      /*
       * 3. Prefer positive OOS expectancy.
       */
      const positiveExpectancyDifference =
        Number(right.expectancyCurrencyPerTrade > 0) -
        Number(left.expectancyCurrencyPerTrade > 0);

      if (positiveExpectancyDifference !== 0) {
        return positiveExpectancyDifference;
      }

      /*
       * 4. Prefer candidates that already have
       * enough regime coverage on the nested
       * unseen holdout.
       */
      const regimeCoverageDifference =
        Number(right.hasMinimumRegimeCoverage) -
        Number(left.hasMinimumRegimeCoverage);

      if (regimeCoverageDifference !== 0) {
        return regimeCoverageDifference;
      }

      /*
       * When BOTH candidates already satisfy
       * the minimum coverage requirement,
       * concentration becomes more important
       * than collecting one extra regime.
       */
      if (left.hasMinimumRegimeCoverage && right.hasMinimumRegimeCoverage) {
        const dependencyDifference =
          left.maximumSingleRegimeDependencyFraction -
          right.maximumSingleRegimeDependencyFraction;

        if (Math.abs(dependencyDifference) > 1e-12) {
          return dependencyDifference;
        }

        const losingRegimeDifference =
          left.losingRegimeFraction - right.losingRegimeFraction;

        if (Math.abs(losingRegimeDifference) > 1e-12) {
          return losingRegimeDifference;
        }
      }

      /*
       * 5. If coverage is still insufficient,
       * prefer the candidate with more
       * sufficiently sampled regimes.
       */
      const sampledRegimeDifference =
        right.sufficientlySampledRegimes - left.sufficientlySampledRegimes;

      if (sampledRegimeDifference !== 0) {
        return sampledRegimeDifference;
      }

      const observedRegimeDifference =
        right.observedRegimes - left.observedRegimes;

      if (observedRegimeDifference !== 0) {
        return observedRegimeDifference;
      }

      /*
       * 6. Even below minimum coverage,
       * lower concentration is preferable
       * once sample coverage is equal.
       */
      const dependencyDifference =
        left.maximumSingleRegimeDependencyFraction -
        right.maximumSingleRegimeDependencyFraction;

      if (Math.abs(dependencyDifference) > 1e-12) {
        return dependencyDifference;
      }

      const losingRegimeDifference =
        left.losingRegimeFraction - right.losingRegimeFraction;

      if (Math.abs(losingRegimeDifference) > 1e-12) {
        return losingRegimeDifference;
      }

      /*
       * 7. Prefer enough OOS activity.
       */
      const activityDifference = right.tradeCount - left.tradeCount;

      if (activityDifference !== 0) {
        return activityDifference;
      }

      /*
       * 8. Then raw OOS return.
       */
      const returnDifference =
        right.totalReturnDecimal - left.totalReturnDecimal;

      if (Math.abs(returnDifference) > 1e-12) {
        return returnDifference;
      }

      /*
       * 9. Then lower drawdown.
       */
      const drawdownDifference =
        left.maximumDrawdownDecimal - right.maximumDrawdownDecimal;

      if (Math.abs(drawdownDifference) > 1e-12) {
        return drawdownDifference;
      }

      /*
       * 10. Deterministic final tie-break.
       */
      return left.originalRank - right.originalRank;
    });

    return assessments.at(0)?.candidate ?? null;
  }

  public async executeIncremental(
    input: RunValidatedEvolutionInput,
    observer: ValidatedEvolutionProgressObserver,
  ): Promise<ValidatedEvolutionResult> {
    const partitions = splitChronologicalBars(input.bars, input.splitPolicy);

    const innerResearch = splitInnerResearchTraining(partitions.training.bars);

    const datasetPeriods = {
      training: partitions.training.period,
      validation: partitions.validation.period,
      test: partitions.test.period,
    };

    await observer.onPhaseChange("evolution");

    const rawEvolution = await this.evolution.executeIncremental(
      {
        initialPopulation: input.initialPopulation,
        bars: innerResearch.developmentBars,
        generations: input.generations,
        initialCapital: input.initialCapital,
        transactionCostBps: input.transactionCostBps,
        slippageBps: input.slippageBps,
        fitnessPolicy: input.fitnessPolicy,
        evolutionPolicy: input.evolutionPolicy,
        seed: input.seed,
      },

      async (generation) => {
        await observer.onGenerationComplete(generation);
      },
    );

    await observer.onPhaseChange("stability_selection");

    const stableChampion = this.selectNestedHoldoutChampion(
      rawEvolution,
      innerResearch.developmentBars,
      innerResearch.selectionBars,
      input,
    );

    const evolution: EvolutionRunResult = {
      ...rawEvolution,
      championCandidate: stableChampion,
    };

    const provisionalCandidate = evolution.championCandidate;

    if (provisionalCandidate === null) {
      return {
        status: "no_provisional_candidate",
        datasetPeriods,
        evolution,
        candidateValidation: null,
        walkForward: null,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    const trainingEvaluation = this.historicalEvaluation.execute({
      genome: provisionalCandidate.genome,
      bars: partitions.training.bars,
      initialCapital: input.initialCapital,
      transactionCostBps: input.transactionCostBps,
      slippageBps: input.slippageBps,
    });

    await observer.onPhaseChange("candidate_validation");

    const candidateValidation = this.championValidation.execute({
      strategyId: provisionalCandidate.strategyId,

      genome: provisionalCandidate.genome,

      trainingEvaluation,

      validationContextBars: partitions.training.bars,

      validationBars: partitions.validation.bars,

      initialCapital: input.initialCapital,

      transactionCostBps: input.transactionCostBps,

      slippageBps: input.slippageBps,

      policy: input.validationPolicy,
    });

    if (!candidateValidation.passed) {
      return {
        status: "validation_failed",
        datasetPeriods,
        evolution,
        candidateValidation,
        walkForward: null,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    await observer.onPhaseChange("walk_forward");

    const walkForward = runWalkForwardValidation({
      genome: provisionalCandidate.genome,

      bars: partitions.validation.bars,

      signalContextBars: partitions.training.bars,

      initialCapital: input.initialCapital,

      transactionCostBps: input.transactionCostBps,

      slippageBps: input.slippageBps,

      policy: input.walkForwardPolicy,
    });

    if (!walkForward.passed) {
      return {
        status: "walk_forward_failed",
        datasetPeriods,
        evolution,
        candidateValidation,
        walkForward,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    await observer.onPhaseChange("sealed_test");

    const sealedTest = {
      evaluation: this.historicalEvaluation.execute({
        genome: provisionalCandidate.genome,

        bars: partitions.test.bars,

        signalContextBars: [
          ...partitions.training.bars,
          ...partitions.validation.bars,
        ],

        initialCapital: input.initialCapital,

        transactionCostBps: input.transactionCostBps,

        slippageBps: input.slippageBps,
      }),
    };

    return {
      status: "validated",
      datasetPeriods,
      evolution,
      candidateValidation,
      walkForward,
      sealedTest,

      validatedChampionCandidate: {
        provisionalCandidate,
        validation: candidateValidation,
        walkForward,
        sealedTest,
      },
    };
  }

  public execute(input: RunValidatedEvolutionInput): ValidatedEvolutionResult {
    const partitions = splitChronologicalBars(input.bars, input.splitPolicy);
    const innerResearch = splitInnerResearchTraining(partitions.training.bars);
    const datasetPeriods = {
      training: partitions.training.period,
      validation: partitions.validation.period,
      test: partitions.test.period,
    };
    const rawEvolution = this.evolution.execute({
      initialPopulation: input.initialPopulation,
      bars: innerResearch.developmentBars,
      generations: input.generations,
      initialCapital: input.initialCapital,
      transactionCostBps: input.transactionCostBps,
      slippageBps: input.slippageBps,
      fitnessPolicy: input.fitnessPolicy,
      evolutionPolicy: input.evolutionPolicy,
      seed: input.seed,
    });

    const stableChampion = this.selectNestedHoldoutChampion(
      rawEvolution,
      innerResearch.developmentBars,
      innerResearch.selectionBars,
      input,
    );

    const evolution: EvolutionRunResult = {
      ...rawEvolution,
      championCandidate: stableChampion,
    };

    const provisionalCandidate = evolution.championCandidate;
    if (provisionalCandidate === null) {
      return {
        status: "no_provisional_candidate",
        datasetPeriods,
        evolution,
        candidateValidation: null,
        walkForward: null,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    const trainingEvaluation = this.historicalEvaluation.execute({
      genome: provisionalCandidate.genome,
      bars: partitions.training.bars,
      initialCapital: input.initialCapital,
      transactionCostBps: input.transactionCostBps,
      slippageBps: input.slippageBps,
    });
    const candidateValidation = this.championValidation.execute({
      strategyId: provisionalCandidate.strategyId,
      genome: provisionalCandidate.genome,
      trainingEvaluation,
      validationContextBars: partitions.training.bars,
      validationBars: partitions.validation.bars,
      initialCapital: input.initialCapital,
      transactionCostBps: input.transactionCostBps,
      slippageBps: input.slippageBps,
      policy: input.validationPolicy,
    });
    if (!candidateValidation.passed) {
      return {
        status: "validation_failed",
        datasetPeriods,
        evolution,
        candidateValidation,
        walkForward: null,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    // Robustness folds remain inside the unseen validation partition. The
    // candidate is fixed, and the sealed test partition is not touched here.
    const walkForward = runWalkForwardValidation({
      genome: provisionalCandidate.genome,

      bars: partitions.validation.bars,

      signalContextBars: partitions.training.bars,

      initialCapital: input.initialCapital,

      transactionCostBps: input.transactionCostBps,

      slippageBps: input.slippageBps,

      policy: input.walkForwardPolicy,
    });
    if (!walkForward.passed) {
      return {
        status: "walk_forward_failed",
        datasetPeriods,
        evolution,
        candidateValidation,
        walkForward,
        sealedTest: null,
        validatedChampionCandidate: null,
      };
    }

    const sealedTest = {
      evaluation: this.historicalEvaluation.execute({
        genome: provisionalCandidate.genome,

        bars: partitions.test.bars,

        signalContextBars: [
          ...partitions.training.bars,
          ...partitions.validation.bars,
        ],

        initialCapital: input.initialCapital,

        transactionCostBps: input.transactionCostBps,

        slippageBps: input.slippageBps,
      }),
    };
    return {
      status: "validated",
      datasetPeriods,
      evolution,
      candidateValidation,
      walkForward,
      sealedTest,
      validatedChampionCandidate: {
        provisionalCandidate,
        validation: candidateValidation,
        walkForward,
        sealedTest,
      },
    };
  }
}
