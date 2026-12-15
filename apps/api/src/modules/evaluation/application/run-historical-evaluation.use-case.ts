// free signals: https://194-242-56-10.sslip.io/m/gh
import {
  runUnderlyingSignalBacktest,
  type HistoricalEvaluationInput,
  type HistoricalEvaluationResult,
} from "../domain/historical-evaluation";
import { validateStrategyGenome } from "../../strategies/domain/genome-validation";

export class RunHistoricalEvaluationUseCase {
  public execute(input: HistoricalEvaluationInput): HistoricalEvaluationResult {
    const genomeValidation = validateStrategyGenome(input.genome);
    if (!genomeValidation.isValid) {
      throw new Error(genomeValidation.errors.join(" "));
    }

    return runUnderlyingSignalBacktest(input);
  }
}
