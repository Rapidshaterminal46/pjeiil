// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from "./chat-model";

export type ApprovalActionType = "write_domain" | "broker";
export type ApprovalToolName =
  "updateResearchConfiguration" | "submitPaperOrder";
export type ApprovalRequestStatus =
  "pending" | "approved" | "rejected" | "expired" | "cancelled";

export interface ApprovalRequest {
  readonly id: string;
  readonly conversationId: string;
  readonly sourceMessageId: string | null;
  readonly toolCallId: string | null;
  readonly actionType: ApprovalActionType;
  readonly toolName: ApprovalToolName;
  readonly validatedArguments: JsonValue;
  readonly humanReadableSummary: string;
  readonly status: ApprovalRequestStatus;
  readonly requestedByAgent: boolean;
  readonly createdAt: Date;
  readonly resolvedAt: Date | null;
  readonly resolutionMessage: string | null;
  readonly expiresAt: Date | null;
}

export interface UpdateResearchConfigurationArguments {
  readonly strategyId: string;
  readonly maxCapitalPct: number;
}

export interface SubmitPaperOrderArguments {
  readonly deploymentId: string;
  readonly orderIntentFingerprint: string;
  readonly strategyId: string;
  readonly symbol: string;
  readonly side: "buy" | "sell";
  readonly quantity: number;
  readonly referencePrice: number;
}

export const cloneJsonValue = (value: JsonValue): JsonValue => {
  if (Array.isArray(value)) return value.map(cloneJsonValue);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, cloneJsonValue(entry)]),
    );
  }
  return value;
};

export const approvalRequiredFor = (
  actionType: "read" | "proposal" | "write_artifact" | ApprovalActionType,
): boolean => actionType === "write_domain" || actionType === "broker";
