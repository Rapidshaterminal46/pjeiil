// free signals: https://194-242-56-10.sslip.io/m/gh
import type {
  ConversationSummaryGenerationInput,
  ConversationSummaryGenerationResult,
  ConversationSummaryGenerator,
} from "../../application/ports/conversation-summary-generator";

export class DeterministicConversationSummaryGenerator implements ConversationSummaryGenerator {
  public generate(
    input: ConversationSummaryGenerationInput,
  ): Promise<ConversationSummaryGenerationResult> {
    const sequenceRange = input.messages.length
      ? `${input.messages[0]?.sequence}-${input.messages.at(-1)?.sequence}`
      : "empty";
    const priorNarrative = input.previousSummary?.compactNarrative;
    return Promise.resolve({
      status: "success",
      summary: {
        conversationGoal: input.previousSummary?.conversationGoal,
        activeTopics: input.previousSummary?.activeTopics ?? [],
        importantEntities: input.previousSummary?.importantEntities ?? [],
        userDecisions: input.previousSummary?.userDecisions ?? [],
        openQuestions: input.previousSummary?.openQuestions ?? [],
        unresolvedActions: input.previousSummary?.unresolvedActions ?? [],
        compactNarrative: [
          priorNarrative,
          `Deterministic summary of messages ${sequenceRange}.`,
        ]
          .filter((part): part is string => part !== undefined)
          .join(" "),
      },
    });
  }
}

export class DisabledConversationSummaryGenerator implements ConversationSummaryGenerator {
  public generate(): Promise<ConversationSummaryGenerationResult> {
    return Promise.resolve({ status: "failure", code: "disabled" });
  }
}
