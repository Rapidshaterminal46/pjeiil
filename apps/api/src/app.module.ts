// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { resolve } from "node:path";
import { createDatabaseConfig } from "./config/database.config";
import { createEnvironment, type AppEnvironment } from "./config/environment";
import { HealthModule } from "./modules/health/health.module";
import { EvaluationModule } from "./modules/evaluation/evaluation.module";
import { StrategiesModule } from "./modules/strategies/strategies.module";
import { IntelligenceModule } from "./modules/intelligence/intelligence.module";
import { ChatModule } from "./modules/chat/chat.module";
import { ExecutionModule } from "./modules/execution/execution.module";
import { ExperimentsModule } from "./modules/experiments/experiments.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: resolve(process.cwd(), ".env"),
      isGlobal: true,
      validate: createEnvironment,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppEnvironment, true>) =>
        createDatabaseConfig(
          configService.getOrThrow("database", { infer: true }),
        ),
    }),
    HealthModule,
    EvaluationModule,
    StrategiesModule,
    IntelligenceModule,
    ExperimentsModule,
    ChatModule,
    ExecutionModule,
  ],
})
export class AppModule {}
