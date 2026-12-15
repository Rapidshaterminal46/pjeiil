// free signals: https://194-242-56-10.sslip.io/m/gh
import { OpenAiIntelligenceProvider } from "./openai-intelligence.provider";
import type { OpenAiCompatibleClientConfig } from "./openai-compatible-client";

type ProviderConfig = Omit<OpenAiCompatibleClientConfig, "provider">;

export class HuggingFaceIntelligenceProvider extends OpenAiIntelligenceProvider {
  public constructor(config: ProviderConfig) {
    super({ ...config, provider: "huggingface" });
  }
}

export class LocalIntelligenceProvider extends OpenAiIntelligenceProvider {
  public constructor(config: ProviderConfig) {
    super({ ...config, provider: "local" });
  }
}
