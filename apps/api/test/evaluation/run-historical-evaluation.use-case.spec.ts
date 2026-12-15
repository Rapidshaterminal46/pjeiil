import { RunHistoricalEvaluationUseCase } from "../../src/modules/evaluation/application/run-historical-evaluation.use-case";
import { createEvaluationInput } from "./evaluation-fixture";

describe("RunHistoricalEvaluationUseCase", () => {
  it("runs the real deterministic evaluation domain", () => {
    const useCase = new RunHistoricalEvaluationUseCase();

    const result = useCase.execute(createEvaluationInput());

    expect(result.evaluationMode).toBe("underlying_signal");
    expect(result.metrics.tradeCount).toBe(1);
    expect(result.metrics.finalEquity).toBeCloseTo(101_000);
  });
});
