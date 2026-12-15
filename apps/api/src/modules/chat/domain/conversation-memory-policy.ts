// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
export interface ConversationMemoryPolicy {
  readonly summarizeAfterMessageCount: number;
  readonly recentMessageCount: number;
  readonly maxContextTokens: number;
  readonly summaryTokenBudget: number;
  readonly historicalSearchLimit: number;
}

export const defaultConversationMemoryPolicy: ConversationMemoryPolicy = {
  summarizeAfterMessageCount: 100,
  recentMessageCount: 20,
  maxContextTokens: 8_000,
  summaryTokenBudget: 1_000,
  historicalSearchLimit: 10,
};

export const validateConversationMemoryPolicy = (
  policy: ConversationMemoryPolicy,
): void => {
  const positiveIntegerFields = [
    policy.summarizeAfterMessageCount,
    policy.recentMessageCount,
    policy.maxContextTokens,
    policy.summaryTokenBudget,
    policy.historicalSearchLimit,
  ];
  if (
    positiveIntegerFields.some((value) => !Number.isInteger(value) || value < 1)
  ) {
    throw new Error(
      "Conversation memory policy values must be positive integers.",
    );
  }
  if (policy.summaryTokenBudget >= policy.maxContextTokens) {
    throw new Error(
      "summaryTokenBudget must be smaller than maxContextTokens.",
    );
  }
};
