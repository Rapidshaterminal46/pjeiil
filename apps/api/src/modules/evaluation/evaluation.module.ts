import { Module } from "@nestjs/common";
import { RunHistoricalEvaluationUseCase } from "./application/run-historical-evaluation.use-case";
import { EvaluationController } from "./presentation/evaluation.controller";

@Module({
  controllers: [EvaluationController],
  providers: [RunHistoricalEvaluationUseCase],
})
export class EvaluationModule {}
