import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FC } from 'react';
import { speciesTheme } from '@/theme';
import { AiCopilotProvider } from '../AiCopilotContext';
import { useAiCopilot } from '../aiCopilotState';
import { AiCopilot } from './AiCopilot';

const timestamp = '2026-08-21T10:00:00.000Z';

interface BackendState {
  hasConversation: boolean;
  hasTurn: boolean;
  turnRequests: number;
  messages: readonly Record<string, unknown>[];
}

const state: BackendState = {
  hasConversation: false,
  hasTurn: false,
  turnRequests: 0,
  messages: [],
};

const conversation = {
  id: 'conversation-1',
  title: 'New Research Chat',
  activeExperimentReference: null,
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: null,
  latestMessageSequence: 0,
};

const assistantMessage = {
  id: 'assistant-1',
  conversationId: 'conversation-1',
  sequence: 2,
  role: 'assistant',
  content: 'SPECIES can interpret deterministic research evidence.',
  metadata: null,
  createdAt: timestamp,
};

const successfulTurn = {
  status: 'completed',
  assistantMessage,
  toolCalls: [
    {
      id: 'tool-1',
      toolName: 'getStrategyEvidence',
      status: 'completed',
      resultReference: 'strategy:strategy-real',
      errorCode: null,
    },
  ],
  decisionTrace: {
    intent: 'research_chat',
    toolsUsed: ['getStrategyEvidence'],
    evidenceReferences: ['strategy:strategy-real'],
    conclusion: 'Deterministic evidence is available.',
  },
  evidence: [
    {
      kind: 'fitness',
      label: 'Fitness',
      value: '0.864',
      status: 'positive',
      sourceReference: 'strategy:strategy-real',
    },
  ],
  failureCode: null,
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const bodyMessage = (init: RequestInit | undefined): string => {
  if (typeof init?.body !== 'string') return '';
  const parsed = JSON.parse(init.body) as unknown;
  if (typeof parsed !== 'object' || parsed === null || !('message' in parsed)) return '';
  return typeof parsed.message === 'string' ? parsed.message : '';
};

const bodyContext = (
  init: RequestInit | undefined,
): { readonly kind: 'experiment'; readonly experimentId: string } | undefined => {
  if (typeof init?.body !== 'string') return undefined;
  const parsed: unknown = JSON.parse(init.body);
  if (typeof parsed !== 'object' || parsed === null || !('context' in parsed)) return undefined;
  const context: unknown = parsed.context;
  if (typeof context !== 'object' || context === null) return undefined;
  if (
    !('kind' in context) ||
    context.kind !== 'experiment' ||
    !('experimentId' in context) ||
    typeof context.experimentId !== 'string'
  ) {
    return undefined;
  }
  return { kind: 'experiment', experimentId: context.experimentId };
};

const installFetch = (turnResponse?: Promise<Response>): ReturnType<typeof vi.fn> => {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.includes('/turns') && method === 'POST') {
        state.turnRequests += 1;
        if (turnResponse !== undefined) return turnResponse;
        const sentMessage = bodyMessage(init);
        state.messages = [
          {
            id: 'user-1',
            conversationId: 'conversation-1',
            sequence: 1,
            role: 'user',
            content: sentMessage,
            metadata: null,
            createdAt: timestamp,
          },
          assistantMessage,
        ];
        state.hasTurn = true;
        return jsonResponse(successfulTurn, 201);
      }
      if (url.endsWith('/chat/conversations') && method === 'POST') {
        state.hasConversation = true;
        return jsonResponse(conversation, 201);
      }
      if (url.includes('/messages')) {
        return jsonResponse({ messages: state.messages, nextBeforeSequence: null });
      }
      if (url.includes('/tool-calls')) return jsonResponse([]);
      if (url.includes('/turns/') && url.includes('/activity')) return jsonResponse([]);
      if (url.includes('/artifacts')) return jsonResponse([]);
      if (url.includes('/chat/conversations?')) {
        return jsonResponse(state.hasConversation ? [conversation] : []);
      }
      if (url.endsWith('/chat/conversations/conversation-1')) return jsonResponse(conversation);
      throw new Error(`Unexpected request: ${method} ${url}`);
    },
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const OpenButton: FC = () => {
  const { openCopilot } = useAiCopilot();
  return <button onClick={openCopilot}>Open AI</button>;
};

const ContextOpenButton: FC = () => {
  const { openWithContext } = useAiCopilot();
  return (
    <button
      onClick={() =>
        openWithContext({
          origin: 'real-research',
          kind: 'experiment',
          experimentId: 'experiment-real',
          label: 'BE-009 smoke',
        })
      }
    >
      Open contextual AI
    </button>
  );
};

const renderCopilot = (): void => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ThemeProvider theme={speciesTheme}>
          <AiCopilotProvider>
            <main>Research workspace remains usable</main>
            <OpenButton />
            <ContextOpenButton />
            <AiCopilot />
          </AiCopilotProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
};

describe('global AI Copilot', () => {
  beforeEach(() => {
    state.hasConversation = false;
    state.hasTurn = false;
    state.turnRequests = 0;
    state.messages = [];
  });
  afterEach(() => vi.unstubAllGlobals());

  it('opens without creating a conversation or running the agent automatically', async () => {
    const fetchMock = installFetch();
    renderCopilot();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    expect(await screen.findByText('Quant Research Copilot')).toBeInTheDocument();
    expect(state.turnRequests).toBe(0);
    expect(screen.getByText('Research workspace remains usable')).toBeInTheDocument();
  });

  it('creates and selects an empty research conversation through the API', async () => {
    installFetch();
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    fireEvent.click(await screen.findByRole('button', { name: 'New research chat' }));
    expect(await screen.findByText('What should we investigate?')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Message SPECIES AI' })).toBeEnabled();
    expect(state.turnRequests).toBe(0);
  });

  it('restores a persisted working turn after the copilot is remounted', async () => {
    state.hasConversation = true;
    state.messages = [
      {
        id: 'user-working',
        conversationId: 'conversation-1',
        sequence: 1,
        role: 'user',
        content: 'Analyze the latest research.',
        metadata: { agentTurnId: 'turn-working', agentStatus: 'working' },
        createdAt: timestamp,
      },
    ];
    installFetch();
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    expect(await screen.findByText(/Researching/)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Message SPECIES AI' })).toBeDisabled();
  });

  it('sends one keyboard turn and renders persisted messages, tools, and safe evidence', async () => {
    state.hasConversation = true;
    installFetch();
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'What can SPECIES help me analyze?' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false });
    expect(
      await screen.findByText('SPECIES can interpret deterministic research evidence.'),
    ).toBeInTheDocument();
    expect(screen.getByText('0.864')).toBeInTheDocument();
    expect(screen.getByText(/Evidence gathered/)).toBeInTheDocument();
    expect(state.turnRequests).toBe(1);
  });

  it('renders safe Markdown without interpreting raw HTML', async () => {
    state.hasConversation = true;
    installFetch(
      Promise.resolve(
        jsonResponse(
          {
            ...successfulTurn,
            assistantMessage: {
              ...assistantMessage,
              content:
                'The result is **validation_failed**. <b>unsafe</b> (evidence: 80cf90cd-1c34-4f1c-9a4f-19f7e3d8d2ab)',
            },
          },
          201,
        ),
      ),
    );
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'Explain the result.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message to SPECIES AI' }));
    expect(await screen.findByText('validation_failed')).toBeInTheDocument();
    expect(screen.getByText(/unsafe/)).toHaveTextContent('<b>unsafe</b>');
    expect(screen.queryByText(/80cf90cd/)).not.toBeInTheDocument();
  });

  it('sends experiment context as typed metadata without adding it to the user message', async () => {
    state.hasConversation = true;
    const fetchMock = installFetch();
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open contextual AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, {
      target: { value: 'What is the current state of my SPECIES research?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message to SPECIES AI' }));
    await screen.findByText('SPECIES can interpret deterministic research evidence.');
    const turnRequest = fetchMock.mock.calls.find(
      ([input, init]) => String(input).includes('/turns') && init?.method === 'POST',
    );
    expect(turnRequest).toBeDefined();
    expect(bodyMessage(turnRequest?.[1])).toBe('What is the current state of my SPECIES research?');
    expect(bodyContext(turnRequest?.[1])).toEqual({
      kind: 'experiment',
      experimentId: 'experiment-real',
    });
    expect(bodyMessage(turnRequest?.[1])).not.toContain('Research context reference:');
  });

  it('shows a credible generic long-wait state without fake tools or a fake answer', async () => {
    state.hasConversation = true;
    const pendingTurn = new Promise<Response>(() => undefined);
    installFetch(pendingTurn);
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'Analyze this research.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message to SPECIES AI' }));
    expect(await screen.findByText('Analyzing research context…')).toBeInTheDocument();
    expect(screen.queryByText(/Evidence gathered/)).not.toBeInTheDocument();
    expect(
      screen.queryByText('SPECIES can interpret deterministic research evidence.'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Research workspace remains usable')).toBeInTheDocument();
    await waitFor(() => expect(state.turnRequests).toBe(1));
  });

  it('loads cursor-paginated earlier messages and deduplicates message IDs', async () => {
    state.hasConversation = true;
    const recentAssistant = {
      ...assistantMessage,
      id: 'assistant-recent',
      sequence: 4,
      content: 'Recent assistant evidence',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL): Promise<Response> => {
        const url = String(input);
        if (url.includes('/chat/conversations?')) return jsonResponse([conversation]);
        if (url.includes('/artifacts')) return jsonResponse([]);
        if (url.includes('/messages')) {
          const isEarlierPage = new URL(url).searchParams.has('beforeSequence');
          return isEarlierPage
            ? jsonResponse({
                messages: [
                  {
                    id: 'user-old',
                    conversationId: 'conversation-1',
                    sequence: 1,
                    role: 'user',
                    content: 'Earlier research question',
                    metadata: null,
                    createdAt: timestamp,
                  },
                  recentAssistant,
                ],
                nextBeforeSequence: null,
              })
            : jsonResponse({ messages: [recentAssistant], nextBeforeSequence: 3 });
        }
        throw new Error(`Unexpected request: ${url}`);
      }),
    );
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    expect(await screen.findByText('Recent assistant evidence')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load earlier messages' }));
    expect(await screen.findByText('Earlier research question')).toBeInTheDocument();
    expect(screen.getAllByText('Recent assistant evidence')).toHaveLength(1);
  });

  it('does not send on Shift+Enter or an empty Enter keypress', async () => {
    state.hasConversation = true;
    installFetch();
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'Line one' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: true });
    expect(state.turnRequests).toBe(0);
    fireEvent.change(composer, { target: { value: '   ' } });
    fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false });
    expect(state.turnRequests).toBe(0);
  });

  it('isolates provider unavailability from the research workspace', async () => {
    state.hasConversation = true;
    installFetch(
      Promise.resolve(
        jsonResponse(
          {
            ...successfulTurn,
            status: 'failed',
            assistantMessage: {
              ...assistantMessage,
              content: 'The intelligence provider is unavailable.',
            },
            toolCalls: [],
            failureCode: 'provider_unavailable',
          },
          201,
        ),
      ),
    );
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'Analyze current evidence.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message to SPECIES AI' }));
    expect(await screen.findByText('AI temporarily unavailable')).toBeInTheDocument();
    expect(screen.getByText('Research workspace remains usable')).toBeInTheDocument();
  });

  it('keeps provider status ready when one research analysis fails', async () => {
    state.hasConversation = true;
    installFetch(
      Promise.resolve(
        jsonResponse(
          {
            ...successfulTurn,
            status: 'failed',
            assistantMessage: {
              ...assistantMessage,
              content: 'The research analysis did not produce a usable response.',
            },
            toolCalls: [
              {
                id: 'tool-failed',
                toolName: 'getExperiment',
                status: 'failed',
                resultReference: null,
                errorCode: 'tool_execution_failed',
              },
            ],
            failureCode: 'malformed_provider_output',
          },
          201,
        ),
      ),
    );
    renderCopilot();
    fireEvent.click(screen.getByRole('button', { name: 'Open AI' }));
    const composer = await screen.findByRole('textbox', { name: 'Message SPECIES AI' });
    fireEvent.change(composer, { target: { value: 'Inspect current research.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message to SPECIES AI' }));
    expect(await screen.findByText('Research analysis failed')).toBeInTheDocument();
    expect(screen.getByText('Ready')).toBeInTheDocument();
    expect(screen.queryByText('AI temporarily unavailable')).not.toBeInTheDocument();
  });
});
