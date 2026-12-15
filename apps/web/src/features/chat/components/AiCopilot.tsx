// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ThumbUpAltOutlinedIcon from '@mui/icons-material/ThumbUpAltOutlined';
import ThumbDownAltOutlinedIcon from '@mui/icons-material/ThumbDownAltOutlined';
import {
  Box,
  Button,
  CircularProgress,
  Drawer,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { styled } from '@mui/material/styles';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { ChangeEvent, FC, KeyboardEvent } from 'react';
import { isRecord } from '@/api/validation';
import { formatTimestamp } from '@/utils/formatters';
import { AiReasoningPanel, useAiCopilot } from '@/features/chat';
import {
  useArtifacts,
  useConversations,
  useConversationMessages,
  useCreateConversation,
  useSendAgentTurn,
  useToolCalls,
  useTurnActivity,
} from '../api';
import type { ConversationMessageResponse, SendAgentTurnRequest } from '../api';
import { getAiContextKindLabel, getAiContextLabel, getSuggestedPrompts } from '../aiContext';
import { ArtifactPanel } from './ArtifactPanel';
import { AgentActivityTrace } from './AgentActivityTrace';
import { GeneratedMarkdown } from './GeneratedMarkdown';

const recentMessageLimit = 30;

const CopilotDrawer = styled(Drawer)(({ theme }) => ({
  '& .MuiDrawer-paper': {
    background:
      'linear-gradient(rgba(111,182,201,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(111,182,201,0.025) 1px, transparent 1px), #0D1015',
    backgroundSize: '24px 24px',
    borderLeft: `1px solid ${theme.palette.divider}`,
    boxShadow: '-24px 0 70px rgba(0,0,0,0.38)',
    maxWidth: '100vw',
    width: 420,
    [theme.breakpoints.down('sm')]: { width: '100vw' },
  },
}));
const CopilotFrame = styled(Stack)({ height: '100%', minHeight: 0 });
const CopilotHeader = styled(Stack)(({ theme }) => ({
  backgroundColor: 'rgba(13,16,21,0.92)',
  borderBottom: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(2),
}));
const BrandIcon = styled(Box)({
  alignItems: 'center',
  backgroundColor: 'rgba(215,168,70,0.1)',
  border: '1px solid rgba(215,168,70,0.26)',
  borderRadius: 8,
  color: '#D7A846',
  display: 'flex',
  height: 34,
  justifyContent: 'center',
  width: 34,
});
const CopilotTitle = styled(Typography)({ fontSize: '0.88rem', fontWeight: 750 });
const CopilotSubtitle = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.65rem',
}));
const Availability = styled(Stack, {
  shouldForwardProp: (property) => property !== 'state',
})<{ readonly state: 'ready' | 'thinking' | 'unavailable' }>(({ state }) => ({
  alignItems: 'center',
  color: state === 'unavailable' ? '#D36B64' : state === 'thinking' ? '#D7A846' : '#65B893',
  gap: 5,
}));
const AvailabilityDot = styled('span', {
  shouldForwardProp: (property) => property !== 'state',
})<{ readonly state: 'ready' | 'thinking' | 'unavailable' }>(({ state }) => ({
  animation: state === 'thinking' ? 'species-ai-pulse 1.5s ease-in-out infinite' : 'none',
  backgroundColor: 'currentColor',
  borderRadius: '50%',
  height: 6,
  width: 6,
}));
const AvailabilityText = styled(Typography)({ fontSize: '0.62rem', fontWeight: 700 });
const ContextBar = styled(Stack)(({ theme }) => ({
  backgroundColor: 'rgba(111,182,201,0.055)',
  borderBottom: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.2, 2),
}));
const ContextLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.58rem',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
}));
const ContextValue = styled(Typography)({ fontSize: '0.72rem', fontWeight: 650 });
const ConversationRail = styled(Box)(({ theme }) => ({
  borderBottom: `1px solid ${theme.palette.divider}`,
  maxHeight: 154,
  overflowY: 'auto',
  padding: theme.spacing(1.25, 2),
}));
const RailHeading = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  marginBottom: theme.spacing(0.8),
}));
const ConversationButton = styled(Button, {
  shouldForwardProp: (property) => property !== 'isSelected',
})<{ readonly isSelected: boolean }>(({ theme, isSelected }) => ({
  backgroundColor: isSelected ? 'rgba(215,168,70,0.075)' : 'transparent',
  border: `1px solid ${isSelected ? 'rgba(215,168,70,0.25)' : 'transparent'}`,
  color: theme.palette.text.primary,
  display: 'block',
  justifyContent: 'flex-start',
  minWidth: 0,
  padding: theme.spacing(0.7, 0.9),
  textAlign: 'left',
  width: '100%',
}));
const ConversationTitle = styled(Typography)({
  fontSize: '0.71rem',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
const ConversationTime = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.58rem',
}));
const ConversationViewport = styled(Box)(({ theme }) => ({
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  padding: theme.spacing(1.5, 2, 2),
}));
const LoadEarlierButton = styled(Button)({ fontSize: '0.68rem' });
const NewActivityButton = styled(Button)({
  alignSelf: 'center',
  backgroundColor: '#151A22',
  border: '1px solid rgba(215,168,70,0.38)',
  color: '#F3F0E8',
  fontSize: '0.65rem',
  position: 'sticky',
  top: 0,
  zIndex: 1,
});
const EmptyConversation = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  minHeight: 180,
  padding: theme.spacing(3, 1),
  textAlign: 'center',
}));
const MessageStack = styled(Stack)(({ theme }) => ({ gap: theme.spacing(1.2) }));
const MessageBlock = styled(Box, {
  shouldForwardProp: (property) => property !== 'role',
})<{ readonly role: 'user' | 'assistant' }>(({ theme, role }) => ({
  backgroundColor: role === 'user' ? 'rgba(111,182,201,0.07)' : 'rgba(255,255,255,0.025)',
  border: `1px solid ${role === 'user' ? 'rgba(111,182,201,0.17)' : theme.palette.divider}`,
  borderRadius: role === 'user' ? '10px 10px 3px 10px' : '3px 10px 10px 10px',
  marginLeft: role === 'user' ? theme.spacing(3) : 0,
  padding: theme.spacing(1.25),
  userSelect: 'text',
}));
const MessageFeedback = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  borderTop: `1px solid ${theme.palette.divider}`,
  gap: theme.spacing(0.25),
  marginTop: theme.spacing(1),
  paddingTop: theme.spacing(0.65),
}));

const FeedbackButton = styled(IconButton, {
  shouldForwardProp: (property) => property !== 'isSelected',
})<{ readonly isSelected: boolean }>(({ theme, isSelected }) => ({
  color: isSelected ? theme.palette.secondary.main : theme.palette.text.secondary,
  height: 28,
  width: 28,

  '&:hover': {
    backgroundColor: 'rgba(215,168,70,0.08)',
    color: theme.palette.secondary.main,
  },

  '& .MuiSvgIcon-root': {
    fontSize: 16,
  },
}));
const MessageRole = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.56rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  marginBottom: theme.spacing(0.55),
  textTransform: 'uppercase',
}));
const MessageText = styled(Typography)({
  fontSize: '0.79rem',
  lineHeight: 1.62,
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap',
});
const CodeBlock = styled('pre')(({ theme }) => ({
  backgroundColor: theme.palette.background.default,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 6,
  fontSize: '0.7rem',
  overflowX: 'auto',
  padding: theme.spacing(1),
  whiteSpace: 'pre',
}));
const QuickPromptButton = styled(Button)(({ theme }) => ({
  border: `1px solid ${theme.palette.divider}`,
  color: theme.palette.text.secondary,
  justifyContent: 'flex-start',
  minHeight: 30,
  padding: theme.spacing(0.45, 0.8),
  textAlign: 'left',
  textTransform: 'none',
}));
const UnavailableState = styled(Box)(({ theme }) => ({
  backgroundColor: 'rgba(211,107,100,0.055)',
  border: '1px solid rgba(211,107,100,0.24)',
  borderRadius: 8,
  padding: theme.spacing(1.4),
}));
const TurnFailureState = styled(Box)(({ theme }) => ({
  backgroundColor: 'rgba(215,168,70,0.045)',
  border: '1px solid rgba(215,168,70,0.2)',
  borderRadius: 8,
  padding: theme.spacing(1.4),
}));
const PartialEvidenceState = styled(Box)(({ theme }) => ({
  backgroundColor: 'rgba(215,168,70,0.045)',
  border: '1px solid rgba(215,168,70,0.2)',
  borderRadius: 8,
  padding: theme.spacing(1.2, 1.4),
}));
const ComposerFrame = styled(Box)(({ theme }) => ({
  backgroundColor: '#0D1015',
  borderTop: `1px solid ${theme.palette.divider}`,
  padding: theme.spacing(1.5, 2, 2),
}));
const ComposerInput = styled(TextField)(({ theme }) => ({
  width: '100%',
  '& .MuiOutlinedInput-root': {
    alignItems: 'center',
    backgroundColor: '#151A22',
    borderRadius: 8,
    columnGap: theme.spacing(0.8),
    display: 'flex',
    paddingRight: theme.spacing(0.6),
    transition: 'border-color 160ms ease, background-color 160ms ease',
    '&.Mui-focused': {
      backgroundColor: '#181D26',
    },
  },
  '& .MuiInputBase-inputMultiline': {
    lineHeight: 1.5,
    maxHeight: 150,
    overflowY: 'auto',
    paddingBottom: theme.spacing(0.7),
    paddingTop: theme.spacing(0.7),
  },
  '& .MuiInputAdornment-root': {
    alignSelf: 'center',
    marginLeft: 0,
    marginRight: 0,
  },
}));
const SendButton = styled(IconButton)(({ theme }) => ({
  alignItems: 'center',
  backgroundColor: theme.palette.secondary.main,
  color: theme.palette.background.default,
  display: 'flex',
  flexShrink: 0,
  height: 40,
  justifyContent: 'center',
  margin: 0,
  padding: 0,
  width: 40,
  '&:hover': { backgroundColor: '#E2B85F' },
  '&.Mui-disabled': { backgroundColor: theme.palette.background.default },
  '& .MuiSvgIcon-root': { display: 'block', fontSize: 20 },
}));
const ComposerHint = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.58rem',
  marginTop: theme.spacing(0.65),
}));

interface LocalUserMessage {
  readonly conversationId: string;
  readonly displayContent: string;
  readonly sentContent: string;
}
type MessageFeedbackValue = 'positive' | 'negative';

const messageParts = (content: string): readonly string[] => content.split('```');
const uuidPattern = /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/gi;
const sanitizeAssistantContent = (content: string): string => content.replace(uuidPattern, '');

interface MessageContentProps {
  readonly content: string;
  readonly isAssistant: boolean;
  readonly messageId?: string;
  readonly shouldReveal?: boolean;
  readonly onRevealComplete?: (messageId: string) => void;
}

const MessageContent: FC<MessageContentProps> = ({
                                                   content,
                                                   isAssistant,
                                                   messageId,
                                                   shouldReveal = false,
                                                   onRevealComplete,
                                                 }) => {
  const sanitizedContent = isAssistant
    ? sanitizeAssistantContent(content)
    : content;

  const [visibleContent, setVisibleContent] = useState(
    shouldReveal ? '' : sanitizedContent,
  );

  useEffect(() => {
    if (!shouldReveal) {
      setVisibleContent(sanitizedContent);
      return undefined;
    }

    const words = sanitizedContent.split(/(\s+)/);
    let visibleWordCount = 0;

    setVisibleContent('');

    const intervalId = window.setInterval(() => {
      visibleWordCount = Math.min(
        visibleWordCount + 4,
        words.length,
      );

      setVisibleContent(
        words.slice(0, visibleWordCount).join(''),
      );

      if (visibleWordCount >= words.length) {
        window.clearInterval(intervalId);

        if (messageId !== undefined) {
          onRevealComplete?.(messageId);
        }
      }
    }, 28);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    messageId,
    onRevealComplete,
    sanitizedContent,
    shouldReveal,
  ]);

  if (isAssistant) {
    return <GeneratedMarkdown content={visibleContent} />;
  }

  return (
    <>
      {messageParts(visibleContent).map((part, index) =>
        index % 2 === 0 ? (
          part.length === 0 ? null : (
            <MessageText key={`${index}:${part.slice(0, 12)}`}>
              {part}
            </MessageText>
          )
        ) : (
          <CodeBlock key={`${index}:${part.slice(0, 12)}`}>
            <code>{part.replace(/^\w+\n/, '')}</code>
          </CodeBlock>
        ),
      )}
    </>
  );
};

const activeExperimentReference = (
  context: ReturnType<typeof useAiCopilot>['activeAiContext'],
): string | undefined => {
  switch (context.kind) {
    case 'experiment':
    case 'run':
    case 'generation':
      return `experiment:${context.experimentId}`;
    default:
      return undefined;
  }
};

const turnContext = (
  context: ReturnType<typeof useAiCopilot>['activeAiContext'],
): SendAgentTurnRequest['context'] => {
  switch (context.kind) {
    case 'experiment':
      return { kind: 'experiment', experimentId: context.experimentId };
    case 'run':
      return { kind: 'run', experimentId: context.experimentId, runId: context.runId };
    case 'generation':
      return {
        kind: 'generation',
        experimentId: context.experimentId,
        runId: context.runId,
        generationNumber: context.generationNumber,
      };
    case 'strategy':
      return { kind: 'strategy', strategyId: context.strategyId };
    case 'lineage':
      return { kind: 'lineage', strategyId: context.strategyId };
    case 'paperDeployment':
      return {
        kind: 'paperDeployment',
        deploymentId: context.deploymentId,
        strategyId: context.strategyId,
        symbol: context.symbol,
      };
    default:
      return undefined;
  }
};

export const AiCopilot: FC = () => {
  const { isCopilotOpen, activeAiContext, closeCopilot, clearContext } = useAiCopilot();

  const isSurfaceActive = isCopilotOpen;

  const conversations = useConversations(false, isSurfaceActive);
  const [selectedConversationId, setSelectedConversationId] = useState<string | undefined>();
  const [composerValue, setComposerValue] = useState('');
  const [localUserMessage, setLocalUserMessage] = useState<LocalUserMessage | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [turnStartedAt, setTurnStartedAt] = useState<number | null>(null);
  const [isUserScrolledAway, setIsUserScrolledAway] = useState(false);
  const [turnConversationId, setTurnConversationId] = useState<string | null>(null);
  const [turnId, setTurnId] = useState<string | null>(null);
  const [isConversationRailOpen, setIsConversationRailOpen] = useState(false);
  const [messageFeedback, setMessageFeedback] = useState<ReadonlyMap<string, MessageFeedbackValue>>(new Map());
  const [revealAssistantMessageId, setRevealAssistantMessageId] = useState<string | null>(null);
  const createConversation = useCreateConversation();
  const sendTurn = useSendAgentTurn(selectedConversationId ?? 'unselected');
  const messageHistory =
    useConversationMessages(selectedConversationId, recentMessageLimit);
  const { refetch: refetchMessages } = messageHistory;
  const artifacts = useArtifacts(selectedConversationId);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const userScrolledAway = useRef(false);
  const previousScrollHeight = useRef<number | null>(null);
  const previousPageCount = useRef(0);

  useEffect(() => {
    if (selectedConversationId !== undefined || conversations.data === undefined) return;
    setSelectedConversationId(conversations.data[0]?.id);
  }, [conversations.data, selectedConversationId]);

  useEffect(() => {
    if (isSurfaceActive) {
      composerRef.current?.focus();
    }
  }, [activeAiContext, isSurfaceActive]);

  useEffect(() => {
    if (!isSurfaceActive) {
      setRevealAssistantMessageId(null);
    }
  }, [isSurfaceActive]);

  const messages = useMemo(() => {
    const pages = messageHistory.data?.pages ?? [];
    const uniqueMessages = new Map<string, ConversationMessageResponse>();
    [...pages]
      .reverse()
      .flatMap((page) => page.messages)
      .forEach((message) => uniqueMessages.set(message.id, message));
    if (
      sendTurn.data !== undefined &&
      turnConversationId === selectedConversationId &&
      !uniqueMessages.has(sendTurn.data.assistantMessage.id)
    ) {
      uniqueMessages.set(sendTurn.data.assistantMessage.id, sendTurn.data.assistantMessage);
    }
    return [...uniqueMessages.values()].sort((left, right) => left.sequence - right.sequence);
  }, [messageHistory.data?.pages, selectedConversationId, sendTurn.data, turnConversationId]);

  const latestTurnAssistantMessageId =
    turnConversationId === selectedConversationId
      ? sendTurn.data?.assistantMessage.id
      : undefined;

  const persistedWorkingTurn = useMemo(() => {
    const candidate = [...messages].reverse().find((message) => {
      if (message.role !== 'user' || !isRecord(message.metadata)) return false;
      if (typeof message.metadata.agentTurnId !== 'string') return false;
      return !messages.some(
        (laterMessage) =>
          laterMessage.role === 'assistant' && laterMessage.sequence > message.sequence,
      );
    });
    if (candidate === undefined || !isRecord(candidate.metadata)) return null;
    const agentTurnId = candidate.metadata.agentTurnId;
    if (typeof agentTurnId !== 'string') return null;
    return {
      turnId: agentTurnId,
      message: candidate,
      startedAt: new Date(candidate.createdAt).getTime(),
    };
  }, [messages]);

  useEffect(() => {
    if (
      selectedConversationId === undefined ||
      persistedWorkingTurn === null ||
      sendTurn.isPending
    ) {
      return;
    }
    setTurnConversationId(selectedConversationId);
    setTurnId(persistedWorkingTurn.turnId);
    setSubmittedMessage((current) => current ?? persistedWorkingTurn.message.content);
    setTurnStartedAt((current) => current ?? persistedWorkingTurn.startedAt);
  }, [persistedWorkingTurn, selectedConversationId, sendTurn.isPending]);

  useEffect(() => {
    if (persistedWorkingTurn === null) return undefined;
    const intervalId = window.setInterval(() => {
      void refetchMessages();
    }, 1_000);
    return () => window.clearInterval(intervalId);
  }, [persistedWorkingTurn, refetchMessages]);

  const isActiveTurn =
    (sendTurn.isPending && turnConversationId === selectedConversationId) ||
    persistedWorkingTurn !== null;
  const liveToolCallsQuery = useToolCalls(selectedConversationId, isActiveTurn);
  const liveActivityQuery = useTurnActivity(
    selectedConversationId,
    turnId ?? persistedWorkingTurn?.turnId,
    isActiveTurn,
  );

  useEffect(() => {
    if (
      localUserMessage !== null &&
      messages.some(
        (message) =>
          message.role === 'user' &&
          message.conversationId === localUserMessage.conversationId &&
          message.content === localUserMessage.sentContent,
      )
    ) {
      setLocalUserMessage(null);
    }
  }, [localUserMessage, messages]);

  const pageCount = messageHistory.data?.pages.length ?? 0;
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (
      viewport !== null &&
      previousScrollHeight.current !== null &&
      pageCount > previousPageCount.current
    ) {
      viewport.scrollTop += viewport.scrollHeight - previousScrollHeight.current;
      previousScrollHeight.current = null;
    }
    previousPageCount.current = pageCount;
  }, [pageCount]);

  const handleLoadEarlier = (): void => {
    previousScrollHeight.current = viewportRef.current?.scrollHeight ?? null;
    void messageHistory.fetchNextPage();
  };

  const handleNewConversation = (): void => {
    const experimentReference = activeExperimentReference(activeAiContext);
    createConversation.mutate(
      {
        title: 'New Research Chat',
        ...(experimentReference === undefined
          ? {}
          : { activeExperimentReference: experimentReference }),
      },
      {
        onSuccess: (conversation) => {
          setSelectedConversationId(conversation.id);
          setComposerValue('');
          setLocalUserMessage(null);
          setSubmittedMessage(null);
          setTurnStartedAt(null);
          setRevealAssistantMessageId(null);
          sendTurn.reset();
        },
      },
    );
  };

  const handleSend = (): void => {
    const trimmedMessage = composerValue.trim();
    if (trimmedMessage.length === 0 || selectedConversationId === undefined || isActiveTurn) {
      return;
    }
    const sentContent = trimmedMessage;
    const context = turnContext(activeAiContext);
    setComposerValue('');
    setSubmittedMessage(sentContent);
    setTurnStartedAt(Date.now());
    userScrolledAway.current = false;
    setIsUserScrolledAway(false);
    setLocalUserMessage({
      conversationId: selectedConversationId,
      displayContent: trimmedMessage,
      sentContent,
    });
    setTurnConversationId(selectedConversationId);
    const nextTurnId = crypto.randomUUID();
    setTurnId(nextTurnId);
    setRevealAssistantMessageId(null);

    sendTurn.mutate(
      {
        message: sentContent,
        turnId: nextTurnId,
        ...(context === undefined ? {} : { context }),
      },
      {
        onSuccess: (result) => {
          if (result.status === 'failed') {
            setRevealAssistantMessageId(null);
            return;
          }

          setRevealAssistantMessageId(
            result.assistantMessage.id,
          );
        },
      },
    );
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    handleSend();
  };

  const handleComposerChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void =>
    setComposerValue(event.target.value);

  const handleConversationSelect = (conversationId: string): void => {
    setSelectedConversationId(conversationId);
    setLocalUserMessage(null);
    setSubmittedMessage(null);
    setTurnStartedAt(null);
    setTurnConversationId(null);
    setRevealAssistantMessageId(null);
    sendTurn.reset();
  };

  const submittedUserMessage =
    submittedMessage === null
      ? undefined
      : [...messages]
          .reverse()
          .find((message) => message.role === 'user' && message.content === submittedMessage);
  const hasPersistedAssistant =
    submittedUserMessage !== undefined &&
    messages.some(
      (message) => message.role === 'assistant' && message.sequence > submittedUserMessage.sequence,
    );
  const hasUnavailableState =
    !hasPersistedAssistant &&
    sendTurn.data?.status === 'failed' &&
    sendTurn.data.failureCode === 'provider_unavailable';
  const hasTurnFailure =
    !hasPersistedAssistant &&
    !isActiveTurn &&
    (sendTurn.isError || (sendTurn.data?.status === 'failed' && !hasUnavailableState));
  const hasPartialTurn = sendTurn.data?.status === 'partial';
  useEffect(() => {
    if (!sendTurn.isError || selectedConversationId === undefined || submittedMessage === null) {
      return undefined;
    }
    let isCurrent = true;
    void refetchMessages().then((refreshedQuery) => {
      if (!isCurrent) return;
      const refreshedMessages =
        refreshedQuery.data?.pages
          .flatMap((page) => page.messages)
          .sort((left, right) => left.sequence - right.sequence) ?? [];
      const submitted = [...refreshedMessages]
        .reverse()
        .find((message) => message.role === 'user' && message.content === submittedMessage);
      const hasAssistant =
        submitted !== undefined &&
        refreshedMessages.some(
          (message) => message.role === 'assistant' && message.sequence > submitted.sequence,
        );
      if (hasAssistant) sendTurn.reset();
    });
    return () => {
      isCurrent = false;
    };
  }, [refetchMessages, selectedConversationId, sendTurn, submittedMessage]);
  useEffect(() => {
    if (!hasPersistedAssistant || (!sendTurn.isError && sendTurn.data?.status !== 'failed')) {
      return;
    }
    sendTurn.reset();
  }, [hasPersistedAssistant, sendTurn]);
  const availabilityState = isActiveTurn
    ? 'thinking'
    : hasUnavailableState
      ? 'unavailable'
      : 'ready';
  const reasoning =
    !isActiveTurn && turnConversationId === selectedConversationId
      ? sendTurn.data?.reasoning
      : undefined;
  const toolCalls =
    !isActiveTurn && turnConversationId === selectedConversationId
      ? (sendTurn.data?.toolCalls ?? [])
      : [];
  const liveToolCalls = (liveToolCallsQuery.data ?? []).filter((toolCall) => {
    if (turnStartedAt === null || toolCall.startedAt === undefined) return false;
    return new Date(toolCall.startedAt).getTime() >= turnStartedAt - 2_000;
  });
  const activityToolCalls = isActiveTurn || toolCalls.length === 0 ? liveToolCalls : toolCalls;
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || userScrolledAway.current) return;
    viewport.scrollTop = viewport.scrollHeight;
  }, [activityToolCalls.length, isActiveTurn]);
  const handleViewportScroll = (): void => {
    const viewport = viewportRef.current;
    if (viewport === null) return;
    const nextValue = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 80;
    userScrolledAway.current = nextValue;
    setIsUserScrolledAway(nextValue);
  };
  const handleRevealComplete = useCallback(
    (messageId: string): void => {
      setRevealAssistantMessageId((current) =>
        current === messageId ? null : current,
      );
    },
    [],
  );
  const handleMessageFeedback = (
    messageId: string,
    feedback: MessageFeedbackValue,
  ): void => {
    setMessageFeedback((current) => {
      const next = new Map(current);

      if (next.get(messageId) === feedback) {
        next.delete(messageId);
      } else {
        next.set(messageId, feedback);
      }

      return next;
    });
  };
  const hasPartialEvidence =
    hasPartialTurn ||
    (reasoning !== undefined && toolCalls.some((toolCall) => toolCall.status === 'failed'));
  const suggestedPrompts = getSuggestedPrompts(activeAiContext);
  const visibleMessages = messages.filter(
    (message): message is ConversationMessageResponse & { readonly role: 'user' | 'assistant' } =>
      message.role === 'user' || message.role === 'assistant',
  );

  const conversationRail = (
    <ConversationRail aria-label="Recent research conversations">
      <RailHeading
        direction="row"
        justifyContent="space-between"
      >
        <Button
          aria-expanded={isConversationRailOpen}
          aria-label="Toggle recent conversations"
          onClick={() => setIsConversationRailOpen((current) => !current)}
          size="small"
          startIcon={<ExpandMoreRoundedIcon />}
        >
          <ContextLabel>Recent conversations</ContextLabel>
        </Button>
        <Button
          aria-label="New research chat"
          disabled={createConversation.isPending}
          onClick={handleNewConversation}
          size="small"
          startIcon={<AddRoundedIcon />}
        >
          New
        </Button>
      </RailHeading>
      {!isConversationRailOpen ? null : conversations.isPending ? (
        <CircularProgress
          aria-label="Loading conversations"
          size={18}
        />
      ) : conversations.data?.length === 0 ? (
        <ConversationTime>No saved research chats.</ConversationTime>
      ) : (
        <Stack spacing={0.35}>
          {conversations.data?.slice(0, 8).map((conversation) => (
            <ConversationButton
              isSelected={conversation.id === selectedConversationId}
              key={conversation.id}
              onClick={() => handleConversationSelect(conversation.id)}
            >
              <ConversationTitle>{conversation.title.trim() || 'Research chat'}</ConversationTitle>
              <ConversationTime>{formatTimestamp(conversation.updatedAt)}</ConversationTime>
            </ConversationButton>
          ))}
        </Stack>
      )}
    </ConversationRail>
  );

  const content = (
    <CopilotFrame>
      <CopilotHeader
        direction="row"
        alignItems="center"
        justifyContent="space-between"
      >
        <Stack
          direction="row"
          spacing={1.1}
          alignItems="center"
        >
          <BrandIcon>
            <AutoAwesomeRoundedIcon fontSize="small" />
          </BrandIcon>
          <div>
            <CopilotTitle>SPECIES AI</CopilotTitle>
            <CopilotSubtitle>Quant Research Copilot</CopilotSubtitle>
          </div>
        </Stack>
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
        >
          <Availability
            direction="row"
            state={availabilityState}
          >
            <AvailabilityDot state={availabilityState} />
            <AvailabilityText>
              {availabilityState === 'thinking'
                ? 'Thinking'
                : availabilityState === 'unavailable'
                  ? 'Unavailable'
                  : 'Ready'}
            </AvailabilityText>
          </Availability>
          <IconButton
            aria-label="Close SPECIES AI"
            onClick={closeCopilot}
            size="small"
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>
      </CopilotHeader>
      {activeAiContext.kind === 'none' ? null : (
        <ContextBar
          direction="row"
          alignItems="center"
          justifyContent="space-between"
        >
          <div>
            <ContextLabel>{getAiContextKindLabel(activeAiContext)}</ContextLabel>
            <ContextValue>{getAiContextLabel(activeAiContext)}</ContextValue>
          </div>
          <IconButton
            aria-label="Clear AI research context"
            onClick={clearContext}
            size="small"
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </ContextBar>
      )}
      {conversationRail}
      <ConversationViewport
        onScroll={handleViewportScroll}
        ref={viewportRef}
      >
        <Stack spacing={1.5}>
          {isActiveTurn && isUserScrolledAway ? (
            <NewActivityButton
              onClick={() => {
                userScrolledAway.current = false;
                setIsUserScrolledAway(false);
                const viewport = viewportRef.current;
                if (viewport !== null) viewport.scrollTop = viewport.scrollHeight;
              }}
              size="small"
            >
              ↓ New activity
            </NewActivityButton>
          ) : null}
          {messageHistory.hasNextPage ? (
            <LoadEarlierButton
              disabled={messageHistory.isFetchingNextPage}
              onClick={handleLoadEarlier}
              size="small"
            >
              {messageHistory.isFetchingNextPage ? 'Loading earlier…' : 'Load earlier messages'}
            </LoadEarlierButton>
          ) : null}
          {selectedConversationId === undefined ? (
            <EmptyConversation spacing={1.2}>
              <AutoAwesomeRoundedIcon />
              <Typography variant="h2">Open a research conversation</Typography>
              <ConversationTime>
                Create a New Research Chat. No model request is made until you send a question.
              </ConversationTime>
            </EmptyConversation>
          ) : visibleMessages.length === 0 && localUserMessage === null ? (
            <EmptyConversation spacing={1.2}>
              <AutoAwesomeRoundedIcon />
              <Typography variant="h2">What should we investigate?</Typography>
              <ConversationTime>
                Ask about the research, a strategy, validation, lineage, or paper evidence.
              </ConversationTime>
              <Stack
                spacing={0.7}
                width="100%"
              >
                {suggestedPrompts.slice(0, 2).map((prompt) => (
                  <QuickPromptButton
                    key={prompt}
                    onClick={() => {
                      setComposerValue(prompt);
                      composerRef.current?.focus();
                    }}
                    size="small"
                    variant="outlined"
                  >
                    {prompt}
                  </QuickPromptButton>
                ))}
              </Stack>
            </EmptyConversation>
          ) : (
            <MessageStack>
              {visibleMessages.map((message) => {
                const feedback = messageFeedback.get(message.id);

                return (
                  <MessageBlock
                    key={message.id}
                    role={message.role}
                  >
                    <MessageRole>
                      {message.role === 'assistant' ? 'SPECIES AI' : 'You'}
                    </MessageRole>

                    <MessageContent
                      content={message.content}
                      isAssistant={message.role === 'assistant'}
                      messageId={message.id}
                      shouldReveal={
                        message.role === 'assistant' &&
                        message.id === revealAssistantMessageId
                      }
                      onRevealComplete={handleRevealComplete}
                    />

                    {message.role === 'assistant' &&
                    message.id === latestTurnAssistantMessageId &&
                    reasoning !== undefined ? (
                      <AiReasoningPanel
                        reasoning={reasoning}
                        presentation="embedded"
                      />
                    ) : null}

                    {message.role === 'assistant' ? (
                      <MessageFeedback direction="row">
                        <FeedbackButton
                          aria-label="Helpful response"
                          isSelected={feedback === 'positive'}
                          onClick={() => handleMessageFeedback(message.id, 'positive')}
                          size="small"
                        >
                          <ThumbUpAltOutlinedIcon />
                        </FeedbackButton>

                        <FeedbackButton
                          aria-label="Not helpful response"
                          isSelected={feedback === 'negative'}
                          onClick={() => handleMessageFeedback(message.id, 'negative')}
                          size="small"
                        >
                          <ThumbDownAltOutlinedIcon />
                        </FeedbackButton>
                      </MessageFeedback>
                    ) : null}
                  </MessageBlock>
                );
              })}
              {localUserMessage !== null &&
              localUserMessage.conversationId === selectedConversationId ? (
                <MessageBlock role="user">
                  <MessageRole>You</MessageRole>
                  <MessageContent
                    content={localUserMessage.displayContent}
                    isAssistant={false}
                  />
                </MessageBlock>
              ) : null}
            </MessageStack>
          )}
          {hasUnavailableState ? (
            <UnavailableState role="alert">
              <Typography variant="body2">AI temporarily unavailable</Typography>
              <ConversationTime>
                Research data remains available. No research or broker state was changed by this
                failed request.
              </ConversationTime>
            </UnavailableState>
          ) : null}
          {hasTurnFailure ? (
            <TurnFailureState role="alert">
              <Typography variant="body2">Research analysis failed</Typography>
              <ConversationTime>
                No provider outage was reported. Your message is retained, and no research or broker
                state was changed.
              </ConversationTime>
            </TurnFailureState>
          ) : null}
          {hasPartialEvidence && !hasTurnFailure ? (
            <PartialEvidenceState role="status">
              <Typography variant="body2">PARTIAL EVIDENCE ANSWER</Typography>
              <ConversationTime>
                Deterministic research evidence loaded successfully. The answer is bounded by the
                evidence available to SPECIES AI.
              </ConversationTime>
            </PartialEvidenceState>
          ) : null}
          <AgentActivityTrace
            isRunning={isActiveTurn}
            toolCalls={activityToolCalls}
            activityEvents={liveActivityQuery.data ?? []}
          />
          {!isActiveTurn &&
          (hasPersistedAssistant || reasoning !== undefined) &&
          !hasTurnFailure ? (
            <Stack spacing={0.7}>
              <ContextLabel>Follow up</ContextLabel>
              {suggestedPrompts.slice(0, 2).map((prompt) => (
                <QuickPromptButton
                  key={`follow-up-${prompt}`}
                  onClick={() => {
                    setComposerValue(prompt);
                    composerRef.current?.focus();
                  }}
                  size="small"
                  variant="outlined"
                >
                  {prompt}
                </QuickPromptButton>
              ))}
            </Stack>
          ) : null}
          <ArtifactPanel artifacts={artifacts.data ?? []} />
        </Stack>
      </ConversationViewport>
      <ComposerFrame>
        <ComposerInput
          disabled={selectedConversationId === undefined || isActiveTurn}
          inputRef={composerRef}
          maxRows={6}
          minRows={1}
          multiline
          onChange={handleComposerChange}
          onKeyDown={handleComposerKeyDown}
          placeholder={
            selectedConversationId === undefined
              ? 'Create a research chat to begin'
              : 'Ask SPECIES about this research…'
          }
          slotProps={{
            htmlInput: { 'aria-label': 'Message SPECIES AI' },
            input: {
              endAdornment: (
                <SendButton
                  aria-label="Send message to SPECIES AI"
                  disabled={
                    composerValue.trim().length === 0 ||
                    selectedConversationId === undefined ||
                    isActiveTurn
                  }
                  onClick={handleSend}
                  size="small"
                >
                  <SendRoundedIcon fontSize="small" />
                </SendButton>
              ),
            },
          }}
          value={composerValue}
        />
        <ComposerHint>
          {isActiveTurn
            ? 'Research in progress…'
            : 'Persisted evidence only · Enter to send · Shift+Enter for a new line'}
        </ComposerHint>
      </ComposerFrame>
    </CopilotFrame>
  );

  return (
    <CopilotDrawer
      anchor="right"
      onClose={closeCopilot}
      open={isCopilotOpen}
    >
      {content}
    </CopilotDrawer>
  );
};
