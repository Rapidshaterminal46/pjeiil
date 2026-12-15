// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module";
import type { AppEnvironment } from "./config/environment";

const apiPrefix = "api/v1";
const swaggerPath = "api/docs";

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService<AppEnvironment, true>);

  app.setGlobalPrefix(apiPrefix);
  app.enableCors({
    origin: configService.getOrThrow("corsOrigins", { infer: true }),
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle("SPECIES API")
    .setDescription("Evolutionary trading research platform API.")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  SwaggerModule.setup(
    swaggerPath,
    app,
    SwaggerModule.createDocument(app, swaggerConfig),
  );

  await app.listen(configService.getOrThrow("port", { infer: true }));
};

void bootstrap();
