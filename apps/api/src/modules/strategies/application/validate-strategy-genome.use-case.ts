// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  validateStrategyGenome,
  type GenomeValidationResult,
} from "../domain/genome-validation";
import type { StrategyGenome } from "../domain/strategy-genome";
export class ValidateStrategyGenomeUseCase {
  public execute(genome: StrategyGenome): GenomeValidationResult {
    return validateStrategyGenome(genome);
  }
}
