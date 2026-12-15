// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { TokenEstimator } from "../../application/ports/token-estimator";

const charactersPerEstimatedToken = 4;

export class ConservativeTokenEstimator implements TokenEstimator {
  public estimate(text: string): number {
    if (text.length === 0) return 0;
    return Math.ceil(text.length / charactersPerEstimatedToken);
  }
}
