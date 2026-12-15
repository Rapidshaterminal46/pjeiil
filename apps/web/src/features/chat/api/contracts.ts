// free signals: https://194-242-56-10.sslip.io/m/gh
import type { JsonValue } from '@/api';
import {
  isJsonValue,
  isRecord,
  readArray,
  readNullableString,
  readNumber,
  readString,
  readStringArray,
} from '@/api/validation';

export type ConversationMessageRole = 'user' | 'assistant' | 'system';
export type ToolCallStatus = 'requested' | 'running' | 'completed' | 'failed' | 'cancelled';
export type AiEvidenceStatus = 'positive' | 'negative' | 'neutral' | 'warning' | 'informational';

export interface ConversationResponse {
  readonly id: string;
  readonly title: string;
  readonly activeExperimentReference: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly archivedAt: string | null;
  readonly latestMessageSequence: number;
}
export interface ConversationMessageResponse {
  readonly id: string;
  readonly conversationId: string;
  readonly sequence: number;
  readonly role: ConversationMessageRole;
  readonly content: string;
  readonly metadata: JsonValue | null;
  readonly createdAt: string;
}
export interface ConversationMessagePageResponse {
  readonly messages: readonly ConversationMessageResponse[];
  readonly nextBeforeSequence: number | null;
}
export interface AgentToolCallResponse {
  readonly id: string;
  readonly toolName: string;
  readonly status: ToolCallStatus;
  readonly resultReference: string | null;
  readonly errorCode: string | null;
  readonly startedAt?: string;
  readonly completedAt?: string | null;
}
export interface DecisionTraceResponse {
  readonly intent: string;
  readonly toolsUsed: readonly string[];
  readonly evidenceReferences: readonly string[];
  readonly conclusion: string;
}
export interface AiReasoningEvidenceItem {
  readonly kind: string;
  readonly label: string;
  readonly value: string | number | boolean | null;
  readonly status?: AiEvidenceStatus;
  readonly sourceReference: string;
}
export interface AiReasoningResponse extends DecisionTraceResponse {
  readonly evidence: readonly AiReasoningEvidenceItem[];
  readonly limitations: readonly string[];
}
export interface ChatAgentTurnResponse {
  readonly status: 'completed' | 'partial' | 'failed';
  readonly assistantMessage: ConversationMessageResponse;
  readonly toolCalls: readonly AgentToolCallResponse[];
  readonly decisionTrace: DecisionTraceResponse;
  readonly reasoning: AiReasoningResponse;
  readonly failureCode: string | null;
}
export interface ArtifactResponse {
  readonly id: string;
  readonly artifactGroupId: string;
  readonly conversationId: string;
  readonly sourceMessageId: string;
  readonly type: string;
  readonly title: string;
  readonly version: number;
  readonly contentReference: string;
  readonly content: JsonValue;
  readonly metadata: JsonValue | null;
  readonly createdAt: string;
}
export interface CreateConversationRequest {
  readonly title?: string;
  readonly activeExperimentReference?: string;
}
export interface SendAgentTurnRequest {
  readonly message: string;
  readonly turnId?: string;
  readonly context?:
    | { readonly kind: 'experiment'; readonly experimentId: string }
    | { readonly kind: 'run'; readonly experimentId: string; readonly runId: string }
    | {
        readonly kind: 'generation';
        readonly experimentId: string;
        readonly runId: string;
        readonly generationNumber: number;
      }
    | { readonly kind: 'strategy'; readonly strategyId: string }
    | { readonly kind: 'lineage'; readonly strategyId: string }
    | {
        readonly kind: 'paperDeployment';
        readonly deploymentId: string;
        readonly strategyId: string;
        readonly symbol: string;
      };
}
export type AgentActivityEvent =
  | { readonly kind: 'request_received'; readonly turnId: string; readonly occurredAt: string }
  | {
      readonly kind: 'intent_classified';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly intent: string;
    }
  | {
      readonly kind: 'research_scope_resolved';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly categories: readonly string[];
    }
  | {
      readonly kind: 'context_resolved';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly contextKind: string;
    }
  | {
      readonly kind: 'tool_started';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
    }
  | {
      readonly kind: 'tool_completed';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
      readonly resultReference: string | null;
    }
  | {
      readonly kind: 'tool_failed';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly toolName: string;
      readonly safeReason: string;
    }
  | {
      readonly kind: 'evidence_requirement_satisfied';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly category: string;
    }
  | { readonly kind: 'synthesis_started'; readonly turnId: string; readonly occurredAt: string }
  | { readonly kind: 'turn_completed'; readonly turnId: string; readonly occurredAt: string }
  | { readonly kind: 'turn_partial'; readonly turnId: string; readonly occurredAt: string }
  | {
      readonly kind: 'turn_failed';
      readonly turnId: string;
      readonly occurredAt: string;
      readonly safeReason: string;
    };

const nullableJson = (value: unknown): JsonValue | null => {
  if (value === null) return null;
  if (!isJsonValue(value)) throw new Error('Expected nullable JSON metadata.');
  return value;
};
const parseRole = (value: string): ConversationMessageRole => {
  switch (value) {
    case 'user':
    case 'assistant':
    case 'system':
      return value;
    default:
      throw new Error('Unknown message role.');
  }
};
const parseToolStatus = (value: string): ToolCallStatus => {
  switch (value) {
    case 'requested':
    case 'running':
    case 'completed':
    case 'failed':
    case 'cancelled':
      return value;
    default:
      throw new Error('Unknown tool status.');
  }
};

export const decodeConversation = (value: unknown): ConversationResponse => {
  if (!isRecord(value)) throw new Error('Expected conversation.');
  return {
    id: readString(value, 'id'),
    title: readString(value, 'title'),
    activeExperimentReference: readNullableString(value, 'activeExperimentReference'),
    createdAt: readString(value, 'createdAt'),
    updatedAt: readString(value, 'updatedAt'),
    archivedAt: readNullableString(value, 'archivedAt'),
    latestMessageSequence: readNumber(value, 'latestMessageSequence'),
  };
};
export const decodeConversations = (value: unknown): readonly ConversationResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected conversation list.');
  return value.map(decodeConversation);
};
export const decodeMessage = (value: unknown): ConversationMessageResponse => {
  if (!isRecord(value)) throw new Error('Expected conversation message.');
  return {
    id: readString(value, 'id'),
    conversationId: readString(value, 'conversationId'),
    sequence: readNumber(value, 'sequence'),
    role: parseRole(readString(value, 'role')),
    content: readString(value, 'content'),
    metadata: nullableJson(value.metadata),
    createdAt: readString(value, 'createdAt'),
  };
};
export const decodeMessagePage = (value: unknown): ConversationMessagePageResponse => {
  if (!isRecord(value)) throw new Error('Expected message page.');
  return {
    messages: readArray(value, 'messages').map(decodeMessage),
    nextBeforeSequence:
      value.nextBeforeSequence === null ? null : readNumber(value, 'nextBeforeSequence'),
  };
};
const decodeToolCall = (value: unknown): AgentToolCallResponse => {
  if (!isRecord(value)) throw new Error('Expected tool call.');
  return {
    id: readString(value, 'id'),
    toolName: readString(value, 'toolName'),
    status: parseToolStatus(readString(value, 'status')),
    resultReference: readNullableString(value, 'resultReference'),
    errorCode: readNullableString(value, 'errorCode'),
    ...(typeof value.startedAt === 'string' ? { startedAt: value.startedAt } : {}),
    ...(value.completedAt === null || typeof value.completedAt === 'string'
      ? { completedAt: value.completedAt }
      : {}),
  };
};
export const decodeToolCalls = (value: unknown): readonly AgentToolCallResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected tool call list.');
  return value.map(decodeToolCall);
};
const activityKinds: readonly AgentActivityEvent['kind'][] = [
  'request_received',
  'intent_classified',
  'research_scope_resolved',
  'context_resolved',
  'tool_started',
  'tool_completed',
  'tool_failed',
  'evidence_requirement_satisfied',
  'synthesis_started',
  'turn_completed',
  'turn_partial',
  'turn_failed',
];
const activityKindSet: ReadonlySet<string> = new Set(activityKinds);
const isActivityKind = (value: string): value is AgentActivityEvent['kind'] =>
  activityKindSet.has(value);
export const decodeActivityEvents = (value: unknown): readonly AgentActivityEvent[] => {
  if (!Array.isArray(value)) throw new Error('Expected activity event list.');
  return value.flatMap((entry): readonly AgentActivityEvent[] => {
    if (!isRecord(entry) || typeof entry.kind !== 'string' || !isActivityKind(entry.kind))
      return [];
    if (typeof entry.turnId !== 'string' || typeof entry.occurredAt !== 'string') return [];
    const base = {
      kind: entry.kind,
      turnId: entry.turnId,
      occurredAt: entry.occurredAt,
    };
    if (entry.kind === 'intent_classified' && typeof entry.intent === 'string')
      return [{ ...base, kind: 'intent_classified', intent: entry.intent }];
    if (entry.kind === 'research_scope_resolved' && Array.isArray(entry.categories))
      return [
        {
          ...base,
          kind: 'research_scope_resolved',
          categories: entry.categories.filter((item): item is string => typeof item === 'string'),
        },
      ];
    if (entry.kind === 'context_resolved' && typeof entry.contextKind === 'string')
      return [{ ...base, kind: 'context_resolved', contextKind: entry.contextKind }];
    if (
      (entry.kind === 'tool_started' ||
        entry.kind === 'tool_completed' ||
        entry.kind === 'tool_failed') &&
      typeof entry.toolName === 'string'
    ) {
      if (entry.kind === 'tool_started')
        return [{ ...base, kind: 'tool_started', toolName: entry.toolName }];
      if (entry.kind === 'tool_completed')
        return [
          {
            ...base,
            kind: 'tool_completed',
            toolName: entry.toolName,
            resultReference:
              typeof entry.resultReference === 'string' ? entry.resultReference : null,
          },
        ];
      return [
        {
          ...base,
          kind: 'tool_failed',
          toolName: entry.toolName,
          safeReason: typeof entry.safeReason === 'string' ? entry.safeReason : 'Unavailable',
        },
      ];
    }
    if (entry.kind === 'evidence_requirement_satisfied' && typeof entry.category === 'string')
      return [{ ...base, kind: 'evidence_requirement_satisfied', category: entry.category }];
    if (entry.kind === 'turn_failed')
      return [
        {
          ...base,
          kind: 'turn_failed',
          safeReason: typeof entry.safeReason === 'string' ? entry.safeReason : 'Turn failed',
        },
      ];
    if (entry.kind === 'request_received')
      return [{ kind: 'request_received', turnId: entry.turnId, occurredAt: entry.occurredAt }];
    if (entry.kind === 'synthesis_started')
      return [{ kind: 'synthesis_started', turnId: entry.turnId, occurredAt: entry.occurredAt }];
    if (entry.kind === 'turn_completed')
      return [{ kind: 'turn_completed', turnId: entry.turnId, occurredAt: entry.occurredAt }];
    if (entry.kind === 'turn_partial')
      return [{ kind: 'turn_partial', turnId: entry.turnId, occurredAt: entry.occurredAt }];
    return [];
  });
};
const decodeTrace = (value: unknown): DecisionTraceResponse => {
  if (!isRecord(value)) throw new Error('Expected decision trace.');
  return {
    intent: readString(value, 'intent'),
    toolsUsed: readStringArray(value, 'toolsUsed'),
    evidenceReferences: readStringArray(value, 'evidenceReferences'),
    conclusion: readString(value, 'conclusion'),
  };
};
const parseEvidenceStatus = (value: unknown): AiEvidenceStatus | undefined => {
  switch (value) {
    case 'positive':
    case 'negative':
    case 'neutral':
    case 'warning':
    case 'informational':
      return value;
    default:
      return undefined;
  }
};
const decodeEvidenceItem = (value: unknown): AiReasoningEvidenceItem => {
  if (!isRecord(value)) throw new Error('Expected reasoning evidence.');
  const evidenceValue = value.value;
  if (
    evidenceValue !== null &&
    typeof evidenceValue !== 'string' &&
    typeof evidenceValue !== 'number' &&
    typeof evidenceValue !== 'boolean'
  ) {
    throw new Error('Expected a displayable evidence value.');
  }
  const status = parseEvidenceStatus(value.status);
  return {
    kind: readString(value, 'kind'),
    label: readString(value, 'label'),
    value: evidenceValue,
    ...(status === undefined ? {} : { status }),
    sourceReference: readString(value, 'sourceReference'),
  };
};
const optionalEvidence = (value: Record<string, unknown>): readonly AiReasoningEvidenceItem[] => {
  if (value.evidence === undefined) return [];
  return readArray(value, 'evidence').map(decodeEvidenceItem);
};
const optionalLimitations = (value: Record<string, unknown>): readonly string[] => {
  if (value.limitations === undefined) return [];
  return readStringArray(value, 'limitations');
};
export const decodeAgentTurn = (value: unknown): ChatAgentTurnResponse => {
  if (!isRecord(value)) throw new Error('Expected agent turn.');
  const status = readString(value, 'status');
  if (status !== 'completed' && status !== 'partial' && status !== 'failed')
    throw new Error('Unknown agent status.');
  const decisionTraceValue = isRecord(value.decisionTrace) ? value.decisionTrace : value;
  const decisionTrace = decodeTrace(decisionTraceValue);
  const evidence =
    optionalEvidence(value).length > 0
      ? optionalEvidence(value)
      : optionalEvidence(decisionTraceValue);
  return {
    status,
    assistantMessage: decodeMessage(value.assistantMessage),
    toolCalls: readArray(value, 'toolCalls').map(decodeToolCall),
    decisionTrace,
    reasoning: {
      ...decisionTrace,
      evidence,
      limitations:
        optionalLimitations(value).length > 0
          ? optionalLimitations(value)
          : optionalLimitations(decisionTraceValue),
    },
    failureCode: readNullableString(value, 'failureCode'),
  };
};
export const decodeArtifact = (value: unknown): ArtifactResponse => {
  if (!isRecord(value)) throw new Error('Expected artifact.');
  return {
    id: readString(value, 'id'),
    artifactGroupId: readString(value, 'artifactGroupId'),
    conversationId: readString(value, 'conversationId'),
    sourceMessageId: readString(value, 'sourceMessageId'),
    type: readString(value, 'type'),
    title: readString(value, 'title'),
    version: readNumber(value, 'version'),
    contentReference: readString(value, 'contentReference'),
    content: (() => {
      const content = value.content;
      if (!isJsonValue(content)) throw new Error('Invalid artifact content.');
      return content;
    })(),
    metadata: nullableJson(value.metadata),
    createdAt: readString(value, 'createdAt'),
  };
};
export const decodeArtifacts = (value: unknown): readonly ArtifactResponse[] => {
  if (!Array.isArray(value)) throw new Error('Expected artifact list.');
  return value.map(decodeArtifact);
};
export const toAiReasoning = (
  trace: DecisionTraceResponse,
  evidence: readonly AiReasoningEvidenceItem[] = [],
  limitations: readonly string[] = [],
): AiReasoningResponse => ({ ...trace, evidence, limitations });
