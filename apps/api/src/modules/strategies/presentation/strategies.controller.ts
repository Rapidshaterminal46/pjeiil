// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { BadRequestException, Body, Controller, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { EvaluateStrategySignalUseCase } from "../application/evaluate-strategy-signal.use-case";
import type { MarketBar } from "../domain/indicators";
import { EvaluateSignalRequestDto } from "./evaluate-signal.dto";
import { toStrategyGenome } from "../contracts/strategy-genome.dto";

@ApiTags("strategies")
@Controller("strategies")
export class StrategiesController {
  private readonly evaluateStrategySignalUseCase =
    new EvaluateStrategySignalUseCase();

  @Post("evaluate-signal")
  @ApiOperation({
    summary:
      "Evaluate a deterministic research strategy signal. This endpoint never places trades.",
  })
  @ApiOkResponse({ description: "Structured signal evidence." })
  @ApiBadRequestResponse({
    description: "The genome or market bars are invalid.",
  })
  public evaluateSignal(@Body() request: EvaluateSignalRequestDto) {
    const bars: readonly MarketBar[] = request.bars.map((bar) => ({
      ...bar,
      timestamp: new Date(bar.timestamp),
    }));
    try {
      return this.evaluateStrategySignalUseCase.execute(
        toStrategyGenome(request.genome),
        bars,
      );
    } catch (error: unknown) {
      throw new BadRequestException(
        error instanceof Error ? error.message : "Invalid strategy genome.",
      );
    }
  }
}
