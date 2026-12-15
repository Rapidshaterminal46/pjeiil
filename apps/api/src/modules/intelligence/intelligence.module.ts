// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { AppEnvironment } from "../../config/environment";
import { createIntelligenceProvider } from "./infrastructure/intelligence-provider.factory";

export const INTELLIGENCE_PROVIDER = Symbol("INTELLIGENCE_PROVIDER");

@Module({
  providers: [
    {
      provide: INTELLIGENCE_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnvironment, true>) =>
        createIntelligenceProvider(
          configService.getOrThrow("intelligence", { infer: true }),
        ),
    },
  ],
  exports: [INTELLIGENCE_PROVIDER],
})
export class IntelligenceModule {}
