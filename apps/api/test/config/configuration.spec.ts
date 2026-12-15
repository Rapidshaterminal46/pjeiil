// free signals: https://194-242-56-10.sslip.io/m/gh
import { ConfigModule, ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { createDatabaseConfig } from "../../src/config/database.config";
import {
  createEnvironment,
  type AppEnvironment,
} from "../../src/config/environment";

const validProductionVariables = {
  NODE_ENV: "production",
  PORT: "3000",
  CORS_ORIGINS: "https://species.example",
  DATABASE_HOST: "database.internal",
  DATABASE_PORT: "5432",
  DATABASE_NAME: "species",
  DATABASE_USER: "species_api",
  DATABASE_PASSWORD: "test-password",
  DATABASE_SSL: "true",
} as const;

describe("API configuration", () => {
  it("wires the validated database namespace into TypeORM options", async () => {
    const environment = createEnvironment(validProductionVariables);
    const moduleReference = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          validate: () => environment,
        }),
      ],
    }).compile();
    const configService =
      moduleReference.get<ConfigService<AppEnvironment, true>>(ConfigService);

    const database = configService.getOrThrow("database", { infer: true });
    const typeOrmOptions = createDatabaseConfig(database);

    expect(typeOrmOptions).toMatchObject({
      type: "postgres",
      host: "database.internal",
      port: 5432,
      database: "species",
      username: "species_api",
      password: "test-password",
      ssl: { rejectUnauthorized: false },
      synchronize: false,
    });

    await moduleReference.close();
  });

  it("reports a missing production database host clearly", () => {
    const { DATABASE_HOST: omittedHost, ...variablesWithoutHost } =
      validProductionVariables;

    expect(omittedHost).toBe("database.internal");
    expect(() => createEnvironment(variablesWithoutHost)).toThrow(
      "DATABASE_HOST is required.",
    );
  });

  it("retains intentional local database defaults", () => {
    const environment = createEnvironment({ NODE_ENV: "development" });

    expect(environment.database).toEqual({
      host: "localhost",
      port: 5432,
      name: "species",
      user: "postgres",
      password: "",
      ssl: false,
    });
    expect(environment.intelligence).toEqual({
      enabled: false,
      provider: "disabled",
      model: null,
      timeoutMs: 15_000,
      apiKey: null,
      baseUrl: null,
      capabilities: {
        provider: "disabled",
        model: null,
        supportsChat: false,
        supportsStructuredOutput: false,
        supportsTools: false,
        supportsReasoningControl: false,
      },
      benchmarkModels: [],
    });
  });

  it("validates enabled intelligence configuration without exposing secrets", () => {
    const environment = createEnvironment({
      NODE_ENV: "development",
      LLM_ENABLED: "true",
      LLM_MODEL: "approved-model",
      LLM_TIMEOUT_MS: "20000",
      OPENAI_API_KEY: "test-placeholder",
    });

    expect(environment.intelligence).toEqual({
      enabled: true,
      provider: "openai",
      model: "approved-model",
      timeoutMs: 20_000,
      apiKey: "test-placeholder",
      baseUrl: null,
      capabilities: {
        provider: "openai",
        model: "approved-model",
        supportsChat: true,
        supportsStructuredOutput: true,
        supportsTools: true,
        supportsReasoningControl: false,
      },
      benchmarkModels: [],
    });
    expect(() =>
      createEnvironment({
        NODE_ENV: "development",
        LLM_ENABLED: "true",
        OPENAI_API_KEY: "test-placeholder",
      }),
    ).toThrow("AI_MODEL is required.");

    expect(() =>
      createEnvironment({
        NODE_ENV: "development",
        LLM_ENABLED: "true",
        LLM_MODEL: "approved-model",
      }),
    ).toThrow("OPENAI_API_KEY is required for the openai provider.");
  });

  it("validates optional Alpaca PAPER configuration and rejects live hosts", () => {
    const disabled = createEnvironment({ NODE_ENV: "development" });
    expect(disabled.alpaca).toEqual({
      enabled: false,
      apiKey: null,
      secretKey: null,
      tradingBaseUrl: "https://paper-api.alpaca.markets",
      dataBaseUrl: "https://data.alpaca.markets",
      dataFeed: "iex",
      timeoutMs: 15_000,
      smokeSymbol: "SPY",
    });
    const enabled = createEnvironment({
      NODE_ENV: "development",
      ALPACA_ENABLED: "true",
      ALPACA_PAPER_API_KEY: "paper-key-placeholder",
      ALPACA_PAPER_SECRET_KEY: "paper-secret-placeholder",
      ALPACA_TIMEOUT_MS: "12000",
    });
    expect(enabled.alpaca.enabled).toBe(true);
    expect(enabled.alpaca.timeoutMs).toBe(12_000);
    expect(() =>
      createEnvironment({
        NODE_ENV: "development",
        ALPACA_ENABLED: "true",
        ALPACA_PAPER_SECRET_KEY: "paper-secret-placeholder",
      }),
    ).toThrow("ALPACA_PAPER_API_KEY is required");
    expect(() =>
      createEnvironment({
        NODE_ENV: "development",
        ALPACA_TRADING_BASE_URL: "https://api.alpaca.markets",
      }),
    ).toThrow(
      "ALPACA_TRADING_BASE_URL must be https://paper-api.alpaca.markets",
    );
  });
});
