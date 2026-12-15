// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
export interface ChatAgentPolicy {
  readonly maxAgentSteps: number;
  readonly maxToolCallsPerStep: number;
  readonly maxTotalToolCalls: number;
  readonly maxContextTokens: number;
  readonly requireApprovalForWrites: boolean;
  readonly toolResultTokenBudget: number;
}

export const defaultChatAgentPolicy: ChatAgentPolicy = {
  maxAgentSteps: 6,
  maxToolCallsPerStep: 4,
  maxTotalToolCalls: 10,
  maxContextTokens: 8_000,
  requireApprovalForWrites: true,
  toolResultTokenBudget: 1_000,
};

export const validateChatAgentPolicy = (policy: ChatAgentPolicy): void => {
  const boundedIntegers = [
    policy.maxAgentSteps,
    policy.maxToolCallsPerStep,
    policy.maxTotalToolCalls,
    policy.maxContextTokens,
    policy.toolResultTokenBudget,
  ];
  if (boundedIntegers.some((value) => !Number.isInteger(value) || value < 1)) {
    throw new Error("Chat agent policy limits must be positive integers.");
  }
  if (policy.maxToolCallsPerStep > policy.maxTotalToolCalls) {
    throw new Error("maxToolCallsPerStep cannot exceed maxTotalToolCalls.");
  }
  if (policy.toolResultTokenBudget >= policy.maxContextTokens) {
    throw new Error(
      "toolResultTokenBudget must be smaller than maxContextTokens.",
    );
  }
};
