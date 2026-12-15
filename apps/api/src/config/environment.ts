import {
  createAiModelCapabilities,
  type AiModelCapabilities,
  type AiProviderKind,
} from "../modules/intelligence/domain/ai-provider-capabilities";

export type NodeEnvironment = "development" | "test" | "production";

export interface EnvironmentVariables {
  readonly NODE_ENV?: string;
  readonly PORT?: string;
  readonly CORS_ORIGINS?: string;
  readonly DATABASE_HOST?: string;
  readonly DATABASE_PORT?: string;
  readonly DATABASE_NAME?: string;
  readonly DATABASE_USER?: string;
  readonly DATABASE_PASSWORD?: string;
  readonly DATABASE_SSL?: string;
  readonly LLM_ENABLED?: string;
  readonly LLM_MODEL?: string;
  readonly LLM_TIMEOUT_MS?: string;
  readonly OPENAI_API_KEY?: string;
  readonly AI_PROVIDER?: string;
  readonly AI_MODEL?: string;
  readonly AI_BASE_URL?: string;
  readonly AI_API_KEY?: string;
  readonly AI_TIMEOUT_MS?: string;
  readonly AI_SUPPORTS_STRUCTURED_OUTPUT?: string;
  readonly AI_SUPPORTS_TOOLS?: string;
  readonly AI_SUPPORTS_REASONING_CONTROL?: string;
  readonly AI_BENCHMARK_MODELS?: string;
  readonly HF_TOKEN?: string;
  readonly ALPACA_ENABLED?: string;
  readonly ALPACA_PAPER_API_KEY?: string;
  readonly ALPACA_PAPER_SECRET_KEY?: string;
  readonly ALPACA_TRADING_BASE_URL?: string;
  readonly ALPACA_DATA_BASE_URL?: string;
  readonly ALPACA_DATA_FEED?: string;
  readonly ALPACA_TIMEOUT_MS?: string;
  readonly ALPACA_SMOKE_SYMBOL?: string;
}

export interface AppEnvironment {
  readonly nodeEnvironment: NodeEnvironment;
  readonly port: number;
  readonly corsOrigins: readonly string[];
  readonly database: DatabaseEnvironment;
  readonly intelligence: IntelligenceEnvironment;
  readonly alpaca: AlpacaEnvironment;
}

export interface DatabaseEnvironment {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
  readonly password: string;
  readonly ssl: boolean;
}

export interface IntelligenceEnvironment {
  readonly enabled: boolean;
  readonly provider: AiProviderKind;
  readonly model: string | null;
  readonly timeoutMs: number;
  readonly apiKey: string | null;
  readonly baseUrl: string | null;
  readonly capabilities: AiModelCapabilities;
  readonly benchmarkModels: readonly string[];
}

export interface AlpacaEnvironment {
  readonly enabled: boolean;
  readonly apiKey: string | null;
  readonly secretKey: string | null;
  readonly tradingBaseUrl: "https://paper-api.alpaca.markets";
  readonly dataBaseUrl: "https://data.alpaca.markets";
  readonly dataFeed: "iex";
  readonly timeoutMs: number;
  readonly smokeSymbol: string;
}

export const ALPACA_PAPER_TRADING_BASE_URL =
  "https://paper-api.alpaca.markets" as const;
export const ALPACA_MARKET_DATA_BASE_URL =
  "https://data.alpaca.markets" as const;

export const HUGGING_FACE_ROUTER_BASE_URL = "https://router.huggingface.co/v1";

const isNodeEnvironment = (value: string): value is NodeEnvironment =>
  value === "development" || value === "test" || value === "production";

const parseInteger = (
  value: string | undefined,
  variableName: string,
  fallback?: number,
): number => {
  if (value === undefined || value.trim() === "") {
    if (fallback !== undefined) return fallback;
    throw new Error(`${variableName} is required.`);
  }

  const parsedValue = Number(value);
  if (!Number.isInteger(parsedValue) || parsedValue < 1 || parsedValue > 65535)
    throw new Error(`${variableName} must be an integer between 1 and 65535.`);
  return parsedValue;
};

const parseBoolean = (
  value: string | undefined,
  variableName: string,
  fallback: boolean,
): boolean => {
  if (value === undefined || value === "") return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${variableName} must be either true or false.`);
};

const requiredValue = (
  value: string | undefined,
  variableName: string,
  fallback?: string,
): string => {
  const resolvedValue = value?.trim();
  if (resolvedValue) return resolvedValue;
  if (fallback !== undefined) return fallback;
  throw new Error(`${variableName} is required.`);
};

const resolveDatabasePassword = (
  value: string | undefined,
  isProduction: boolean,
): string => {
  if (!isProduction) return value ?? "";
  return requiredValue(value, "DATABASE_PASSWORD");
};

const parseTimeout = (
  value: string | undefined,
  variableName: string,
): number => {
  if (value === undefined || value.trim() === "") return 15_000;
  const parsedValue = Number(value);
  if (
    !Number.isInteger(parsedValue) ||
    parsedValue < 1 ||
    parsedValue > 300_000
  ) {
    throw new Error(`${variableName} must be between 1 and 300000.`);
  }
  return parsedValue;
};

const isAiProviderKind = (value: string): value is AiProviderKind =>
  value === "openai" ||
  value === "huggingface" ||
  value === "local" ||
  value === "disabled";

const resolveAiProvider = (variables: EnvironmentVariables): AiProviderKind => {
  const configured = variables.AI_PROVIDER?.trim();
  if (configured !== undefined && configured !== "") {
    if (!isAiProviderKind(configured))
      throw new Error(
        "AI_PROVIDER must be openai, huggingface, local, or disabled.",
      );
    return configured;
  }
  return parseBoolean(variables.LLM_ENABLED, "LLM_ENABLED", false)
    ? "openai"
    : "disabled";
};

const parseOptionalBoolean = (
  value: string | undefined,
  variableName: string,
): boolean | undefined =>
  value === undefined || value === ""
    ? undefined
    : parseBoolean(value, variableName, false);

const parseBaseUrl = (value: string | undefined): string | null => {
  const candidate = value?.trim();
  if (!candidate) return null;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("AI_BASE_URL must be an absolute HTTP(S) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    throw new Error("AI_BASE_URL must be an absolute HTTP(S) URL.");
  return candidate.replace(/\/$/, "");
};

const parseBenchmarkModels = (value: string | undefined): readonly string[] =>
  (value ?? "")
    .split(",")
    .map((model) => model.trim())
    .filter((model) => model.length > 0);

const createIntelligenceEnvironment = (
  variables: EnvironmentVariables,
): IntelligenceEnvironment => {
  const provider = resolveAiProvider(variables);
  const enabled = provider !== "disabled";
  const configuredModel =
    variables.AI_MODEL?.trim() || variables.LLM_MODEL?.trim() || null;
  const model = enabled ? configuredModel : null;
  if (enabled && model === null) throw new Error("AI_MODEL is required.");
  const configuredBaseUrl = parseBaseUrl(variables.AI_BASE_URL);
  if (provider === "local" && configuredBaseUrl === null)
    throw new Error("AI_BASE_URL is required for the local provider.");
  if (provider === "openai" && configuredBaseUrl !== null)
    throw new Error("AI_BASE_URL is not used by the openai provider.");
  if (
    provider === "huggingface" &&
    configuredBaseUrl !== null &&
    configuredBaseUrl !== HUGGING_FACE_ROUTER_BASE_URL
  )
    throw new Error(
      `The huggingface provider uses ${HUGGING_FACE_ROUTER_BASE_URL}.`,
    );
  const baseUrl =
    provider === "huggingface"
      ? HUGGING_FACE_ROUTER_BASE_URL
      : provider === "local"
        ? configuredBaseUrl
        : null;
  const apiKey =
    provider === "openai"
      ? variables.OPENAI_API_KEY?.trim() || null
      : provider === "huggingface"
        ? variables.HF_TOKEN?.trim() || null
        : provider === "local"
          ? variables.AI_API_KEY?.trim() || null
          : null;
  if (provider === "openai" && apiKey === null)
    throw new Error("OPENAI_API_KEY is required for the openai provider.");
  if (provider === "huggingface" && apiKey === null)
    throw new Error("HF_TOKEN is required for the huggingface provider.");
  const timeoutVariable =
    variables.AI_TIMEOUT_MS === undefined ? "LLM_TIMEOUT_MS" : "AI_TIMEOUT_MS";
  const timeoutValue = variables.AI_TIMEOUT_MS ?? variables.LLM_TIMEOUT_MS;
  const capabilities = createAiModelCapabilities(provider, model, {
    supportsStructuredOutput: parseOptionalBoolean(
      variables.AI_SUPPORTS_STRUCTURED_OUTPUT,
      "AI_SUPPORTS_STRUCTURED_OUTPUT",
    ),
    supportsTools: parseOptionalBoolean(
      variables.AI_SUPPORTS_TOOLS,
      "AI_SUPPORTS_TOOLS",
    ),
    supportsReasoningControl: parseOptionalBoolean(
      variables.AI_SUPPORTS_REASONING_CONTROL,
      "AI_SUPPORTS_REASONING_CONTROL",
    ),
  });
  return {
    enabled,
    provider,
    model,
    timeoutMs: parseTimeout(timeoutValue, timeoutVariable),
    apiKey,
    baseUrl,
    capabilities,
    benchmarkModels: parseBenchmarkModels(variables.AI_BENCHMARK_MODELS),
  };
};

const createAlpacaEnvironment = (
  variables: EnvironmentVariables,
): AlpacaEnvironment => {
  const enabled = parseBoolean(
    variables.ALPACA_ENABLED,
    "ALPACA_ENABLED",
    false,
  );
  const tradingBaseUrl =
    variables.ALPACA_TRADING_BASE_URL?.trim() || ALPACA_PAPER_TRADING_BASE_URL;
  const dataBaseUrl =
    variables.ALPACA_DATA_BASE_URL?.trim() || ALPACA_MARKET_DATA_BASE_URL;
  if (tradingBaseUrl !== ALPACA_PAPER_TRADING_BASE_URL)
    throw new Error(
      `ALPACA_TRADING_BASE_URL must be ${ALPACA_PAPER_TRADING_BASE_URL}.`,
    );
  if (dataBaseUrl !== ALPACA_MARKET_DATA_BASE_URL)
    throw new Error(
      `ALPACA_DATA_BASE_URL must be ${ALPACA_MARKET_DATA_BASE_URL}.`,
    );
  const dataFeed = variables.ALPACA_DATA_FEED?.trim() || "iex";
  if (dataFeed !== "iex")
    throw new Error("ALPACA_DATA_FEED must be iex in SPECIES V1.");
  const apiKey = variables.ALPACA_PAPER_API_KEY?.trim() || null;
  const secretKey = variables.ALPACA_PAPER_SECRET_KEY?.trim() || null;
  if (enabled && apiKey === null)
    throw new Error("ALPACA_PAPER_API_KEY is required when Alpaca is enabled.");
  if (enabled && secretKey === null)
    throw new Error(
      "ALPACA_PAPER_SECRET_KEY is required when Alpaca is enabled.",
    );
  const smokeSymbol = variables.ALPACA_SMOKE_SYMBOL?.trim() || "SPY";
  if (!/^[A-Z]{1,10}$/.test(smokeSymbol))
    throw new Error("ALPACA_SMOKE_SYMBOL must be an uppercase equity symbol.");
  return {
    enabled,
    apiKey,
    secretKey,
    tradingBaseUrl,
    dataBaseUrl,
    dataFeed,
    timeoutMs: parseTimeout(variables.ALPACA_TIMEOUT_MS, "ALPACA_TIMEOUT_MS"),
    smokeSymbol,
  };
};

export const createEnvironment = (
  variables: EnvironmentVariables,
): AppEnvironment => {
  const nodeEnvironmentValue = variables.NODE_ENV ?? "development";
  if (!isNodeEnvironment(nodeEnvironmentValue))
    throw new Error("NODE_ENV must be development, test, or production.");

  const nodeEnvironment = nodeEnvironmentValue;
  const isProduction = nodeEnvironment === "production";
  const corsOrigins = (variables.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  if (corsOrigins.length === 0)
    throw new Error("CORS_ORIGINS must include at least one origin.");

  return {
    nodeEnvironment,
    port: parseInteger(variables.PORT, "PORT", 3000),
    corsOrigins,
    database: {
      host: requiredValue(
        variables.DATABASE_HOST,
        "DATABASE_HOST",
        isProduction ? undefined : "localhost",
      ),
      port: parseInteger(
        variables.DATABASE_PORT,
        "DATABASE_PORT",
        isProduction ? undefined : 5432,
      ),
      name: requiredValue(
        variables.DATABASE_NAME,
        "DATABASE_NAME",
        isProduction ? undefined : "species",
      ),
      user: requiredValue(
        variables.DATABASE_USER,
        "DATABASE_USER",
        isProduction ? undefined : "postgres",
      ),
      password: resolveDatabasePassword(
        variables.DATABASE_PASSWORD,
        isProduction,
      ),
      ssl: parseBoolean(variables.DATABASE_SSL, "DATABASE_SSL", false),
    },
    intelligence: createIntelligenceEnvironment(variables),
    alpaca: createAlpacaEnvironment(variables),
  };
};
