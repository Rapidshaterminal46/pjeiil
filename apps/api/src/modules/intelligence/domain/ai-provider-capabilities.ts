// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
export type AiProviderKind = "openai" | "huggingface" | "local" | "disabled";

export interface AiModelCapabilities {
  readonly provider: AiProviderKind;
  readonly model: string | null;
  readonly supportsChat: boolean;
  readonly supportsStructuredOutput: boolean;
  readonly supportsTools: boolean;
  readonly supportsReasoningControl: boolean;
}

export interface AiCapabilityOverrides {
  readonly supportsStructuredOutput?: boolean;
  readonly supportsTools?: boolean;
  readonly supportsReasoningControl?: boolean;
}

/** Capabilities describe the configured endpoint contract, never model-name guesses. */
export const createAiModelCapabilities = (
  provider: AiProviderKind,
  model: string | null,
  overrides: AiCapabilityOverrides = {},
): AiModelCapabilities => {
  const isEnabled = provider !== "disabled";
  return {
    provider,
    model,
    supportsChat: isEnabled,
    supportsStructuredOutput:
      isEnabled && (overrides.supportsStructuredOutput ?? true),
    supportsTools: isEnabled && (overrides.supportsTools ?? true),
    supportsReasoningControl:
      isEnabled && (overrides.supportsReasoningControl ?? false),
  };
};
