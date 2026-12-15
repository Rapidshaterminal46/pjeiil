// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { Module } from "@nestjs/common";
import { HealthController } from "./presentation/health.controller";

@Module({ controllers: [HealthController] })
export class HealthModule {}
