import type { IntelligenceEnvironment } from "../../../config/environment";
import type { IntelligenceProvider } from "../domain/intelligence-provider";
import { DisabledIntelligenceProvider } from "./disabled-intelligence.provider";
import {
  HuggingFaceIntelligenceProvider,
  LocalIntelligenceProvider,
} from "./openai-compatible-intelligence.providers";
import { OpenAiIntelligenceProvider } from "./openai-intelligence.provider";
import { UnsupportedCapabilityIntelligenceProvider } from "./unsupported-capability-intelligence.provider";

export const createIntelligenceProvider = (
  config: IntelligenceEnvironment,
): IntelligenceProvider => {
  if (config.provider === "disabled") return new DisabledIntelligenceProvider();
  if (!config.capabilities.supportsStructuredOutput)
    return new UnsupportedCapabilityIntelligenceProvider();
  if (config.model === null) {
    throw new Error(
      "Validated intelligence configuration is missing AI_MODEL.",
    );
  }
  const compatibleConfig = {
    apiKey: config.apiKey,
    model: config.model,
    timeoutMs: config.timeoutMs,
    baseUrl: config.baseUrl,
  };
  if (config.provider === "huggingface")
    return new HuggingFaceIntelligenceProvider(compatibleConfig);
  if (config.provider === "local")
    return new LocalIntelligenceProvider(compatibleConfig);
  return new OpenAiIntelligenceProvider({
    ...compatibleConfig,
    provider: "openai",
  });
};
