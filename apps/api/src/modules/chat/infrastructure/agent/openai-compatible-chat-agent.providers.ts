// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import {
  LocalChatCompletionsAgentClient,
  OpenAiChatAgentProvider,
  type OpenAiChatAgentProviderConfig,
} from "./openai-chat-agent.provider";

type ProviderConfig = Omit<OpenAiChatAgentProviderConfig, "provider">;

export class HuggingFaceChatAgentProvider extends OpenAiChatAgentProvider {
  public constructor(config: ProviderConfig) {
    super({ ...config, provider: "huggingface" });
  }
}

export class LocalChatAgentProvider extends OpenAiChatAgentProvider {
  public constructor(config: ProviderConfig) {
    const localConfig = { ...config, provider: "local" } as const;
    super(localConfig, new LocalChatCompletionsAgentClient(localConfig));
  }
}
