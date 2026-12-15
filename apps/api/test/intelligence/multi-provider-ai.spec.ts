import { APIError } from "openai";
import {
  createEnvironment,
  HUGGING_FACE_ROUTER_BASE_URL,
} from "../../src/config/environment";
import { createChatAgentProvider } from "../../src/modules/chat/infrastructure/agent/chat-agent-provider.factory";
import { DisabledChatAgentProvider } from "../../src/modules/chat/infrastructure/agent/deterministic-fake-chat-agent.provider";
import {
  HuggingFaceChatAgentProvider,
  LocalChatAgentProvider,
} from "../../src/modules/chat/infrastructure/agent/openai-compatible-chat-agent.providers";
import { OpenAiChatAgentProvider } from "../../src/modules/chat/infrastructure/agent/openai-chat-agent.provider";
import { createAiModelCapabilities } from "../../src/modules/intelligence/domain/ai-provider-capabilities";
import { DisabledIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/disabled-intelligence.provider";
import { createIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/intelligence-provider.factory";
import {
  createOpenAiCompatibleClient,
  OPENAI_RESPONSES_BASE_URL,
} from "../../src/modules/intelligence/infrastructure/openai-compatible-client";
import {
  HuggingFaceIntelligenceProvider,
  LocalIntelligenceProvider,
} from "../../src/modules/intelligence/infrastructure/openai-compatible-intelligence.providers";
import {
  mapOpenAiCompatibleError,
  OpenAiIntelligenceProvider,
} from "../../src/modules/intelligence/infrastructure/openai-intelligence.provider";
import { UnsupportedCapabilityIntelligenceProvider } from "../../src/modules/intelligence/infrastructure/unsupported-capability-intelligence.provider";

describe("multi-provider AI configuration", () => {
  it("keeps disabled as the zero-credential default", () => {
    const intelligence = createEnvironment({}).intelligence;

    expect(intelligence.provider).toBe("disabled");
    expect(intelligence.enabled).toBe(false);
    expect(intelligence.capabilities.supportsChat).toBe(false);
    expect(createIntelligenceProvider(intelligence)).toBeInstanceOf(
      DisabledIntelligenceProvider,
    );
    expect(createChatAgentProvider(intelligence)).toBeInstanceOf(
      DisabledChatAgentProvider,
    );
  });

  it("preserves legacy LLM settings as explicit OpenAI compatibility", () => {
    const intelligence = createEnvironment({
      LLM_ENABLED: "true",
      LLM_MODEL: "legacy-model",
      LLM_TIMEOUT_MS: "12000",
      OPENAI_API_KEY: "legacy-placeholder",
    }).intelligence;

    expect(intelligence).toMatchObject({
      provider: "openai",
      model: "legacy-model",
      timeoutMs: 12_000,
      apiKey: "legacy-placeholder",
      baseUrl: null,
    });
    expect(createIntelligenceProvider(intelligence)).toBeInstanceOf(
      OpenAiIntelligenceProvider,
    );
    expect(createChatAgentProvider(intelligence)).toBeInstanceOf(
      OpenAiChatAgentProvider,
    );
  });

  it("selects Hugging Face with its official router and HF token only", () => {
    const intelligence = createEnvironment({
      AI_PROVIDER: "huggingface",
      AI_MODEL: "Qwen/Qwen3-4B-Thinking-2507",
      HF_TOKEN: "hf-test-placeholder",
      OPENAI_API_KEY: "must-not-be-selected",
      AI_BENCHMARK_MODELS: "Qwen/Qwen3-4B-Thinking-2507, Qwen/Qwen3-8B",
    }).intelligence;

    expect(intelligence).toMatchObject({
      provider: "huggingface",
      apiKey: "hf-test-placeholder",
      baseUrl: HUGGING_FACE_ROUTER_BASE_URL,
      benchmarkModels: ["Qwen/Qwen3-4B-Thinking-2507", "Qwen/Qwen3-8B"],
    });
    expect(createIntelligenceProvider(intelligence)).toBeInstanceOf(
      HuggingFaceIntelligenceProvider,
    );
    expect(createChatAgentProvider(intelligence)).toBeInstanceOf(
      HuggingFaceChatAgentProvider,
    );
  });

  it("selects a key-optional local compatible endpoint without paid fallback", () => {
    const intelligence = createEnvironment({
      AI_PROVIDER: "local",
      AI_MODEL: "qwen-local",
      AI_BASE_URL: "http://localhost:12434/engines/llama.cpp/v1/",
      OPENAI_API_KEY: "must-not-be-forwarded",
    }).intelligence;

    expect(intelligence).toMatchObject({
      provider: "local",
      apiKey: null,
      baseUrl: "http://localhost:12434/engines/llama.cpp/v1",
    });
    expect(createIntelligenceProvider(intelligence)).toBeInstanceOf(
      LocalIntelligenceProvider,
    );
    expect(createChatAgentProvider(intelligence)).toBeInstanceOf(
      LocalChatAgentProvider,
    );

    const authenticatedLocal = createEnvironment({
      AI_PROVIDER: "local",
      AI_MODEL: "private-local-model",
      AI_BASE_URL: "http://localhost:8000/v1",
      AI_API_KEY: "local-only-placeholder",
      OPENAI_API_KEY: "must-not-be-forwarded",
    }).intelligence;
    expect(authenticatedLocal.apiKey).toBe("local-only-placeholder");
  });

  it("requires only the credential belonging to the selected hosted provider", () => {
    expect(() =>
      createEnvironment({
        AI_PROVIDER: "huggingface",
        AI_MODEL: "qwen",
        OPENAI_API_KEY: "openai-does-not-fallback",
      }),
    ).toThrow("HF_TOKEN is required for the huggingface provider.");
    expect(() =>
      createEnvironment({
        AI_PROVIDER: "openai",
        AI_MODEL: "openai-model",
        HF_TOKEN: "hf-does-not-fallback",
      }),
    ).toThrow("OPENAI_API_KEY is required for the openai provider.");
    expect(() =>
      createEnvironment({ AI_PROVIDER: "local", AI_MODEL: "local-model" }),
    ).toThrow("AI_BASE_URL is required for the local provider.");
  });

  it("uses explicit endpoint capability metadata instead of model-name guesses", () => {
    const intelligence = createEnvironment({
      AI_PROVIDER: "local",
      AI_MODEL: "arbitrary-runtime-model-name",
      AI_BASE_URL: "http://localhost:8000/v1",
      AI_SUPPORTS_STRUCTURED_OUTPUT: "false",
      AI_SUPPORTS_TOOLS: "false",
      AI_SUPPORTS_REASONING_CONTROL: "true",
    }).intelligence;

    expect(intelligence.capabilities).toEqual({
      provider: "local",
      model: "arbitrary-runtime-model-name",
      supportsChat: true,
      supportsStructuredOutput: false,
      supportsTools: false,
      supportsReasoningControl: true,
    });
    expect(createIntelligenceProvider(intelligence)).toBeInstanceOf(
      UnsupportedCapabilityIntelligenceProvider,
    );
    expect(
      createAiModelCapabilities("disabled", null).supportsStructuredOutput,
    ).toBe(false);
  });

  it("passes the configured base URL only to the compatible client", () => {
    const client = createOpenAiCompatibleClient({
      provider: "local",
      apiKey: null,
      model: "local-model",
      timeoutMs: 2_000,
      baseUrl: "http://localhost:8000/v1",
    });

    expect(client.baseURL).toBe("http://localhost:8000/v1");
    expect(client.apiKey).toBe("local-no-key-required");
    expect(
      createOpenAiCompatibleClient({
        provider: "openai",
        apiKey: "openai-test-placeholder",
        model: "openai-model",
        timeoutMs: 2_000,
      }).baseURL,
    ).toBe(OPENAI_RESPONSES_BASE_URL);
  });

  it("maps quota failures without leaking provider response details", () => {
    const mapped = mapOpenAiCompatibleError(
      new APIError(
        402,
        { message: "sensitive-provider-detail" },
        "sensitive-provider-detail",
        new Headers(),
      ),
      "Hugging Face",
    );

    expect(mapped).toEqual({
      code: "quota_exceeded",
      message: "Hugging Face quota or credits are unavailable.",
    });
    expect(JSON.stringify(mapped)).not.toContain("sensitive-provider-detail");
  });
});
