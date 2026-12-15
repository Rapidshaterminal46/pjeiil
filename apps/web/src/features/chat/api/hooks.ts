// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { chatKeys } from '@/query';
import {
  createConversation,
  getConversation,
  listArtifacts,
  listConversations,
  listMessages,
  listToolCalls,
  listTurnActivity,
  sendAgentTurn,
} from './chatApi';
import type { CreateConversationRequest, SendAgentTurnRequest } from './contracts';

export const useConversations = (includeArchived = false, isEnabled = true) =>
  useQuery({
    queryKey: [...chatKeys.conversations(), { includeArchived }],
    queryFn: ({ signal }) => listConversations(includeArchived, signal),
    enabled: isEnabled,
  });
export const useConversation = (conversationId: string | undefined) =>
  useQuery({
    queryKey: chatKeys.conversation(conversationId ?? ''),
    queryFn: ({ signal }) => getConversation(conversationId ?? '', signal),
    enabled: conversationId !== undefined,
  });
export const useConversationMessages = (conversationId: string | undefined, limit = 30) =>
  useInfiniteQuery({
    queryKey: chatKeys.messageHistory(conversationId ?? '', limit),
    queryFn: ({ signal, pageParam }) =>
      listMessages(conversationId ?? '', pageParam ?? undefined, limit, signal),
    enabled: conversationId !== undefined,
    initialPageParam: null as number | null,
    getNextPageParam: (lastPage) => lastPage.nextBeforeSequence,
  });
export const useArtifacts = (conversationId: string | undefined) =>
  useQuery({
    queryKey: chatKeys.artifacts(conversationId ?? ''),
    queryFn: ({ signal }) => listArtifacts(conversationId ?? '', signal),
    enabled: conversationId !== undefined,
  });
export const useToolCalls = (conversationId: string | undefined, enabled = true) =>
  useQuery({
    queryKey: [...chatKeys.conversation(conversationId ?? ''), 'tool-calls'],
    queryFn: ({ signal }) => listToolCalls(conversationId ?? '', signal),
    enabled: conversationId !== undefined && enabled,
    refetchInterval: enabled ? 750 : false,
  });
export const useTurnActivity = (
  conversationId: string | undefined,
  turnId: string | undefined,
  enabled = true,
) =>
  useQuery({
    queryKey: [...chatKeys.conversation(conversationId ?? ''), 'turn-activity', turnId ?? ''],
    queryFn: ({ signal }) => listTurnActivity(conversationId ?? '', turnId ?? '', signal),
    enabled: conversationId !== undefined && turnId !== undefined && enabled,
    refetchInterval: enabled ? 750 : false,
  });
export const useCreateConversation = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateConversationRequest) => createConversation(request),
    onSuccess: () => client.invalidateQueries({ queryKey: chatKeys.conversations() }),
  });
};
export const useSendAgentTurn = (conversationId: string) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: SendAgentTurnRequest) => sendAgentTurn(conversationId, request),
    onSuccess: () => {
      void Promise.all([
        client.invalidateQueries({ queryKey: chatKeys.conversation(conversationId) }),
        client.invalidateQueries({ queryKey: chatKeys.messages(conversationId) }),
        client.invalidateQueries({ queryKey: chatKeys.artifacts(conversationId) }),
      ]).catch(() => undefined);
    },
    onSettled: () => {
      void client
        .invalidateQueries({ queryKey: chatKeys.messages(conversationId) })
        .catch(() => undefined);
    },
  });
};
