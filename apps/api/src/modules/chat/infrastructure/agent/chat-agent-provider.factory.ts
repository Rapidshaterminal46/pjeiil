// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { IntelligenceEnvironment } from "../../../../config/environment";
import type { ChatAgentProvider } from "../../domain/chat-agent";
import { DisabledChatAgentProvider } from "./deterministic-fake-chat-agent.provider";
import {
  HuggingFaceChatAgentProvider,
  LocalChatAgentProvider,
} from "./openai-compatible-chat-agent.providers";
import { OpenAiChatAgentProvider } from "./openai-chat-agent.provider";

export const createChatAgentProvider = (
  config: IntelligenceEnvironment,
): ChatAgentProvider => {
  if (config.provider === "disabled") return new DisabledChatAgentProvider();
  if (config.model === null) {
    throw new Error("Validated intelligence configuration is incomplete.");
  }
  const compatibleConfig = {
    apiKey: config.apiKey,
    model: config.model,
    timeoutMs: config.timeoutMs,
    baseUrl: config.baseUrl,
    supportsTools: config.capabilities.supportsTools,
  };
  if (config.provider === "huggingface")
    return new HuggingFaceChatAgentProvider(compatibleConfig);
  if (config.provider === "local")
    return new LocalChatAgentProvider(compatibleConfig);
  return new OpenAiChatAgentProvider({
    ...compatibleConfig,
    provider: "openai",
  });
};
