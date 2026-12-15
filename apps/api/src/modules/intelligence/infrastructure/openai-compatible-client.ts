import OpenAI from "openai";
import type { AiProviderKind } from "../domain/ai-provider-capabilities";

export type EnabledAiProviderKind = Exclude<AiProviderKind, "disabled">;
export const OPENAI_RESPONSES_BASE_URL = "https://api.openai.com/v1";

export interface OpenAiCompatibleClientConfig {
  readonly apiKey: string | null;
  readonly model: string;
  readonly timeoutMs: number;
  readonly baseUrl?: string | null;
  readonly provider?: EnabledAiProviderKind;
}

export const providerDisplayName = (
  provider: EnabledAiProviderKind | undefined,
): string => {
  if (provider === "huggingface") return "Hugging Face";
  if (provider === "local") return "Local AI provider";
  return "OpenAI";
};

export const validateOpenAiCompatibleConfig = (
  config: OpenAiCompatibleClientConfig,
): void => {
  const provider = config.provider ?? "openai";
  if (provider !== "local" && (config.apiKey ?? "").trim() === "")
    throw new Error(
      `${providerDisplayName(provider)} credentials are required.`,
    );
  if (config.model.trim() === "")
    throw new Error(`${providerDisplayName(provider)} model is required.`);
  if (
    !Number.isInteger(config.timeoutMs) ||
    config.timeoutMs < 1 ||
    config.timeoutMs > 300_000
  )
    throw new Error("AI timeoutMs must be between 1 and 300000.");
  if (provider !== "openai" && (config.baseUrl ?? "").trim() === "")
    throw new Error(`${providerDisplayName(provider)} base URL is required.`);
};

export const createOpenAiCompatibleClient = (
  config: OpenAiCompatibleClientConfig,
): OpenAI => {
  validateOpenAiCompatibleConfig(config);
  const baseUrl =
    config.provider === undefined || config.provider === "openai"
      ? OPENAI_RESPONSES_BASE_URL
      : config.baseUrl;
  return new OpenAI({
    apiKey: config.apiKey ?? "local-no-key-required",
    baseURL: baseUrl,
    organization: null,
    project: null,
    timeout: config.timeoutMs,
    maxRetries: 0,
  });
};
