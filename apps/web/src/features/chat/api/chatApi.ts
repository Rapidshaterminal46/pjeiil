import { httpRequest } from '@/api';
import {
  decodeAgentTurn,
  decodeArtifact,
  decodeArtifacts,
  decodeActivityEvents,
  decodeConversation,
  decodeConversations,
  decodeMessagePage,
  decodeToolCalls,
} from './contracts';
import type {
  ArtifactResponse,
  ChatAgentTurnResponse,
  ConversationMessagePageResponse,
  ConversationResponse,
  CreateConversationRequest,
  SendAgentTurnRequest,
} from './contracts';
import type { AgentActivityEvent, AgentToolCallResponse } from './contracts';

export const createConversation = (
  request: CreateConversationRequest,
): Promise<ConversationResponse> =>
  httpRequest('chat/conversations', decodeConversation, { method: 'POST', body: request });
export const listConversations = (
  includeArchived = false,
  signal?: AbortSignal,
): Promise<readonly ConversationResponse[]> =>
  httpRequest(
    `chat/conversations?includeArchived=${includeArchived}`,
    decodeConversations,
    signal === undefined ? {} : { signal },
  );
export const getConversation = (
  conversationId: string,
  signal?: AbortSignal,
): Promise<ConversationResponse> =>
  httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}`,
    decodeConversation,
    signal === undefined ? {} : { signal },
  );
export const listMessages = (
  conversationId: string,
  beforeSequence: number | undefined,
  limit = 50,
  signal?: AbortSignal,
): Promise<ConversationMessagePageResponse> => {
  const search = new URLSearchParams({ limit: String(limit) });
  if (beforeSequence !== undefined) search.set('beforeSequence', String(beforeSequence));
  return httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}/messages?${search.toString()}`,
    decodeMessagePage,
    signal === undefined ? {} : { signal },
  );
};
export const sendAgentTurn = (
  conversationId: string,
  request: SendAgentTurnRequest,
): Promise<ChatAgentTurnResponse> =>
  httpRequest(`chat/conversations/${encodeURIComponent(conversationId)}/turns`, decodeAgentTurn, {
    method: 'POST',
    body: request,
    timeoutMs: null,
  });
export const listArtifacts = (
  conversationId: string,
  signal?: AbortSignal,
): Promise<readonly ArtifactResponse[]> =>
  httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}/artifacts`,
    decodeArtifacts,
    signal === undefined ? {} : { signal },
  );
export const listToolCalls = (
  conversationId: string,
  signal?: AbortSignal,
): Promise<readonly AgentToolCallResponse[]> =>
  httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}/tool-calls`,
    decodeToolCalls,
    signal === undefined ? {} : { signal },
  );
export const listTurnActivity = (
  conversationId: string,
  turnId: string,
  signal?: AbortSignal,
): Promise<readonly AgentActivityEvent[]> =>
  httpRequest(
    `chat/conversations/${encodeURIComponent(conversationId)}/turns/${encodeURIComponent(turnId)}/activity`,
    decodeActivityEvents,
    signal === undefined ? {} : { signal },
  );
export const getArtifact = (artifactId: string, signal?: AbortSignal): Promise<ArtifactResponse> =>
  httpRequest(
    `chat/artifacts/${encodeURIComponent(artifactId)}`,
    decodeArtifact,
    signal === undefined ? {} : { signal },
  );
