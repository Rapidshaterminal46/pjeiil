// free signals: https://194-242-56-10.sslip.io/m/gh
import { Module } from "@nestjs/common";
import { StrategiesController } from "./presentation/strategies.controller";
@Module({ controllers: [StrategiesController] })
export class StrategiesModule {}
