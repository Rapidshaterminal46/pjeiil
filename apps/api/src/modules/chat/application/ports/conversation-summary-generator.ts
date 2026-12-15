// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type {
  ConversationMemorySummary,
  ConversationMessage,
} from "../../domain/chat-model";

export interface ConversationSummaryGenerationInput {
  readonly previousSummary: ConversationMemorySummary | null;
  readonly messages: readonly ConversationMessage[];
  readonly maximumEstimatedTokens: number;
}

export type ConversationSummaryGenerationFailureCode =
  | "disabled"
  | "provider_unavailable"
  | "timeout"
  | "malformed_output"
  | "unknown_failure";

export interface ConversationSummaryGenerationSuccess {
  readonly status: "success";
  readonly summary: ConversationMemorySummary;
}

export interface ConversationSummaryGenerationFailure {
  readonly status: "failure";
  readonly code: ConversationSummaryGenerationFailureCode;
}

export type ConversationSummaryGenerationResult =
  ConversationSummaryGenerationSuccess | ConversationSummaryGenerationFailure;

export interface ConversationSummaryGenerator {
  generate(
    input: ConversationSummaryGenerationInput,
  ): Promise<ConversationSummaryGenerationResult>;
}
