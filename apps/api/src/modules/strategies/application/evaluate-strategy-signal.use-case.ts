import {
  evaluateStrategySignal,
  type SignalEvaluation,
} from "../domain/signal-evaluator";
import type { MarketBar } from "../domain/indicators";
import type { StrategyGenome } from "../domain/strategy-genome";
import { validateStrategyGenome } from "../domain/genome-validation";
export class EvaluateStrategySignalUseCase {
  public execute(
    genome: StrategyGenome,
    bars: readonly MarketBar[],
  ): SignalEvaluation {
    const validation = validateStrategyGenome(genome);
    if (!validation.isValid) throw new Error(validation.errors.join(" "));
    return evaluateStrategySignal(genome, bars);
  }
}
