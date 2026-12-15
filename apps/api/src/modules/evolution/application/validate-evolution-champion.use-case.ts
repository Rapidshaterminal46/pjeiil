// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { RunHistoricalEvaluationUseCase } from "../../evaluation/application/run-historical-evaluation.use-case";
import type { HistoricalEvaluationResult } from "../../evaluation/domain/historical-evaluation";
import type { MarketBar } from "../../strategies/domain/indicators";
import type { StrategyGenome } from "../../strategies/domain/strategy-genome";
import {
  assessCandidateValidation,
  type CandidateValidationResult,
} from "../domain/candidate-validation";
import type { ValidationPolicy } from "../domain/validation-policy";

export interface ValidateEvolutionChampionInput {
  readonly strategyId: string;
  readonly genome: StrategyGenome;
  readonly trainingEvaluation: HistoricalEvaluationResult;
  readonly validationContextBars: readonly MarketBar[];
  readonly validationBars: readonly MarketBar[];
  readonly initialCapital: number;
  readonly transactionCostBps: number;
  readonly slippageBps: number;
  readonly policy: ValidationPolicy;
}

export class ValidateEvolutionChampionUseCase {
  private readonly historicalEvaluation = new RunHistoricalEvaluationUseCase();

  public execute(
    input: ValidateEvolutionChampionInput,
  ): CandidateValidationResult {
    const validationEvaluation = this.historicalEvaluation.execute({
      genome: input.genome,
      bars: input.validationBars,
      signalContextBars: input.validationContextBars,
      initialCapital: input.initialCapital,
      transactionCostBps: input.transactionCostBps,
      slippageBps: input.slippageBps,
    });
    return assessCandidateValidation(
      input.strategyId,
      input.trainingEvaluation,
      validationEvaluation,
      input.policy,
    );
  }
}
