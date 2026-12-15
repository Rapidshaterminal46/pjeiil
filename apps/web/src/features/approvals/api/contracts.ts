// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from '@/api';
import {
  isJsonValue,
  isRecord,
  readBoolean,
  readNullableString,
  readString,
} from '@/api/validation';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
export interface ApprovalRequestResponse {
  readonly id: string;
  readonly conversationId: string;
  readonly sourceMessageId: string | null;
  readonly toolCallId: string | null;
  readonly actionType: 'write_domain' | 'broker';
  readonly toolName: 'updateResearchConfiguration' | 'submitPaperOrder';
  readonly validatedArguments: JsonValue;
  readonly humanReadableSummary: string;
  readonly status: ApprovalStatus;
  readonly requestedByAgent: boolean;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
  readonly resolutionMessage: string | null;
  readonly expiresAt: string | null;
}

const parseStatus = (value: string): ApprovalStatus => {
  switch (value) {
    case 'pending':
    case 'approved':
    case 'rejected':
    case 'expired':
    case 'cancelled':
      return value;
    default:
      throw new Error('Unknown approval status.');
  }
};
export const decodeApproval = (value: unknown): ApprovalRequestResponse => {
  if (!isRecord(value)) throw new Error('Expected approval request.');
  const actionType = readString(value, 'actionType');
  const toolName = readString(value, 'toolName');
  const validatedArguments = value.validatedArguments;
  if (actionType !== 'write_domain' && actionType !== 'broker')
    throw new Error('Unknown approval action type.');
  if (toolName !== 'updateResearchConfiguration' && toolName !== 'submitPaperOrder')
    throw new Error('Unknown approval tool name.');
  if (!isJsonValue(validatedArguments)) throw new Error('Invalid approval arguments.');
  return {
    id: readString(value, 'id'),
    conversationId: readString(value, 'conversationId'),
    sourceMessageId: readNullableString(value, 'sourceMessageId'),
    toolCallId: readNullableString(value, 'toolCallId'),
    actionType,
    toolName,
    validatedArguments,
    humanReadableSummary: readString(value, 'humanReadableSummary'),
    status: parseStatus(readString(value, 'status')),
    requestedByAgent: readBoolean(value, 'requestedByAgent'),
    createdAt: readString(value, 'createdAt'),
    resolvedAt: readNullableString(value, 'resolvedAt'),
    resolutionMessage: readNullableString(value, 'resolutionMessage'),
    expiresAt: readNullableString(value, 'expiresAt'),
  };
};
export const decodeApprovals = (value: unknown): readonly ApprovalRequestResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected approval list.');
  return value.map(decodeApproval);
};
