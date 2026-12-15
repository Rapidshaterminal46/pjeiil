// free signals: https://194-242-56-10.sslip.io/m/gh
import { BadRequestException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { RunHistoricalEvaluationUseCase } from "../../src/modules/evaluation/application/run-historical-evaluation.use-case";
import { EvaluationController } from "../../src/modules/evaluation/presentation/evaluation.controller";
import { RunHistoricalEvaluationRequestDto } from "../../src/modules/evaluation/presentation/dto/run-historical-evaluation.request.dto";
import { createEvaluationRequestPayload } from "./evaluation-fixture";

describe("EvaluationController", () => {
  const controller = new EvaluationController(
    new RunHistoricalEvaluationUseCase(),
  );

  it("returns a serialized successful underlying-signal evaluation", () => {
    const request = plainToInstance(
      RunHistoricalEvaluationRequestDto,
      createEvaluationRequestPayload(),
    );

    const response = controller.runBacktest(request);

    expect(response.evaluationMode).toBe("underlying_signal");
    expect(response.metrics.tradeCount).toBe(1);
    expect(response.period.startTimestamp).toBe("2026-01-01T00:00:00.000Z");
    expect(response.trades[0]?.entryTimestamp).toBe("2026-01-04T00:00:00.000Z");
  });

  it("rejects non-positive initial capital through DTO validation", async () => {
    const request = plainToInstance(RunHistoricalEvaluationRequestDto, {
      ...createEvaluationRequestPayload(),
      initialCapital: 0,
    });

    const errors = await validate(request);

    expect(errors.some((error) => error.property === "initialCapital")).toBe(
      true,
    );
  });

  it("rejects malformed primitive bar input through nested DTO validation", async () => {
    const payload = createEvaluationRequestPayload();
    const request = plainToInstance(RunHistoricalEvaluationRequestDto, {
      ...payload,
      bars: payload.bars.map((bar, index) =>
        index === 0 ? { ...bar, high: "invalid" } : bar,
      ),
    });

    const errors = await validate(request);

    expect(errors.some((error) => error.property === "bars")).toBe(true);
  });

  it("maps domain OHLC relationship rejection to HTTP 400", () => {
    const payload = createEvaluationRequestPayload();
    const request = plainToInstance(RunHistoricalEvaluationRequestDto, {
      ...payload,
      bars: payload.bars.map((bar, index) =>
        index === 0 ? { ...bar, high: 90 } : bar,
      ),
    });

    expect(() => controller.runBacktest(request)).toThrow(BadRequestException);
  });

  it("uses an in-memory use case with no persistence or broker dependency", () => {
    const useCase = new RunHistoricalEvaluationUseCase();
    expect(Object.keys(useCase)).toHaveLength(0);
  });
});
