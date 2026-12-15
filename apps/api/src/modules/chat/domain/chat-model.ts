// free signals: https://194-242-56-10.sslip.io/m/gh
export type ConversationMessageRole = "user" | "assistant" | "system";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue =
  JsonPrimitive | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export const isJsonValue = (value: unknown): value is JsonValue => {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  if (typeof value !== "object") return false;
  return Object.values(value).every(isJsonValue);
};

export interface Conversation {
  readonly id: string;
  readonly title: string;
  readonly activeExperimentReference: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly archivedAt: Date | null;
  readonly latestMessageSequence: number;
}

export interface ConversationMessage {
  readonly id: string;
  readonly conversationId: string;
  readonly sequence: number;
  readonly role: ConversationMessageRole;
  readonly content: string;
  readonly metadata: JsonValue | null;
  readonly createdAt: Date;
}

export interface ConversationMemoryEntity {
  readonly entityType: string;
  readonly entityId?: string;
  readonly label: string;
  readonly notes: readonly string[];
}

export interface ConversationMemorySummary {
  readonly conversationGoal?: string;
  readonly activeTopics: readonly string[];
  readonly importantEntities: readonly ConversationMemoryEntity[];
  readonly userDecisions: readonly string[];
  readonly openQuestions: readonly string[];
  readonly unresolvedActions: readonly string[];
  readonly compactNarrative: string;
}

export interface ConversationSummary {
  readonly id: string;
  readonly conversationId: string;
  readonly throughMessageSequence: number;
  readonly content: ConversationMemorySummary;
  readonly createdAt: Date;
  readonly version: number;
}

export interface PinnedConversationContext {
  readonly id: string;
  readonly conversationId: string;
  readonly label: string;
  readonly content: string;
  readonly createdAt: Date;
}

export type ToolCallStatus =
  "requested" | "running" | "completed" | "failed" | "cancelled";

export interface ToolCallRecord {
  readonly id: string;
  readonly conversationId: string;
  readonly assistantMessageId: string | null;
  readonly toolName: string;
  readonly arguments: JsonValue;
  readonly resultReference: string | null;
  readonly compactResultSnapshot: JsonValue | null;
  readonly status: ToolCallStatus;
  readonly errorCode: string | null;
  readonly startedAt: Date;
  readonly completedAt: Date | null;
}

export type ArtifactType =
  "research_report" | "comparison_report" | "conversation_summary_export";

export interface ArtifactRecord {
  readonly id: string;
  readonly artifactGroupId: string;
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly type: ArtifactType;
  readonly title: string;
  readonly version: number;
  readonly contentReference: string;
  readonly content: JsonValue;
  readonly metadata: JsonValue | null;
  readonly createdAt: Date;
}

export interface HistoricalMessageMatch {
  readonly messageId: string;
  readonly sequence: number;
  readonly role: ConversationMessageRole;
  readonly content: string;
  readonly createdAt: Date;
}

// Persisted audit data intentionally excludes hidden model reasoning and chain-of-thought.
export interface DecisionTrace {
  readonly intent: string;
  readonly toolsUsed: readonly string[];
  readonly evidenceReferences: readonly string[];
  readonly conclusion: string;
}
