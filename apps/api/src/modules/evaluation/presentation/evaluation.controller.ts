// free signals: https://194-242-56-10.sslip.io/m/gh
import { BadRequestException, Body, Controller, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { RunHistoricalEvaluationUseCase } from "../application/run-historical-evaluation.use-case";
import {
  HistoricalEvaluationResponseDto,
  toHistoricalEvaluationResponseDto,
} from "./dto/historical-evaluation.response.dto";
import {
  RunHistoricalEvaluationRequestDto,
  toHistoricalEvaluationInput,
} from "./dto/run-historical-evaluation.request.dto";

@ApiTags("evaluations")
@Controller("evaluations")
export class EvaluationController {
  public constructor(
    private readonly runHistoricalEvaluationUseCase: RunHistoricalEvaluationUseCase,
  ) {}

  @Post("backtest")
  @ApiOperation({
    summary: "Run a deterministic underlying-signal research backtest.",
    description:
      "Evaluates a StrategyGenome against supplied underlying OHLCV bars. It performs no broker execution and is not historical options P&L.",
  })
  @ApiOkResponse({
    description: "Deterministic underlying-signal evaluation evidence.",
    type: HistoricalEvaluationResponseDto,
  })
  @ApiBadRequestResponse({
    description: "DTO or domain validation rejected the research input.",
  })
  public runBacktest(
    @Body() request: RunHistoricalEvaluationRequestDto,
  ): HistoricalEvaluationResponseDto {
    try {
      const result = this.runHistoricalEvaluationUseCase.execute(
        toHistoricalEvaluationInput(request),
      );
      return toHistoricalEvaluationResponseDto(result);
    } catch (error: unknown) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : "Invalid historical evaluation input.",
      );
    }
  }
}
