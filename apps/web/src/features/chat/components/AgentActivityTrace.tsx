// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import { Stack, Typography } from '@mui/material';
import { keyframes, styled } from '@mui/material/styles';
import type { FC } from 'react';
import type { AgentActivityEvent, AgentToolCallResponse } from '../api';

interface AgentActivityTraceProps {
  readonly isRunning: boolean;
  readonly toolCalls: readonly AgentToolCallResponse[];
  readonly activityEvents?: readonly AgentActivityEvent[];
}

const TraceDetails = styled('details')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(1),

  '&[open]': {
    paddingBottom: theme.spacing(1.2),
  },
}));

const TraceSummary = styled('summary')(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  cursor: 'pointer',
  display: 'flex',
  fontSize: '0.7rem',
  gap: theme.spacing(0.8),
  listStyle: 'none',
  minHeight: 28,

  '&::-webkit-details-marker': {
    display: 'none',
  },

  '&:hover': {
    color: theme.palette.text.primary,
  },

  '&:focus-visible': {
    outline: `2px solid ${theme.palette.secondary.main}`,
    outlineOffset: 3,
  },
}));

const TraceBody = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.55),
  paddingTop: theme.spacing(1),
}));

const TraceRow = styled(Stack, {
  shouldForwardProp: (property) => property !== 'isActive',
})<{ readonly isActive: boolean }>(({ theme, isActive }) => ({
  alignItems: 'center',
  backgroundColor: isActive ? 'rgba(215,168,70,0.045)' : 'transparent',
  borderLeft: isActive
    ? `2px solid ${theme.palette.secondary.main}`
    : '2px solid transparent',
  borderRadius: 4,
  color: isActive ? theme.palette.text.primary : theme.palette.text.secondary,
  gap: theme.spacing(0.8),
  minHeight: 28,
  minWidth: 0,
  padding: theme.spacing(0.45, 0.7),
}));

const TraceText = styled(Typography)({
  fontSize: '0.68rem',
  lineHeight: 1.45,
});

const activityPulse = keyframes({
  '0%, 100%': {
    opacity: 0.35,
    transform: 'scale(0.82)',
  },

  '50%': {
    opacity: 1,
    transform: 'scale(1)',
  },
});

const ActiveIndicator = styled('span')(({ theme }) => ({
  animation: `${activityPulse} 1.35s ease-in-out infinite`,
  backgroundColor: theme.palette.secondary.main,
  borderRadius: '50%',
  display: 'inline-block',
  flexShrink: 0,
  height: 7,
  width: 7,
}));

const CompletedIcon = styled(CheckCircleRoundedIcon)({
  color: '#65B893',
  flexShrink: 0,
});

const FailedIcon = styled(ErrorRoundedIcon)({
  color: '#D36B64',
  flexShrink: 0,
});

const humanizeToolName = (toolName: string): string =>
  toolName
    .replace(/^get/, 'Get ')
    .replace(/^compare/, 'Compare ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .trim();

const eventLabel = (event: AgentActivityEvent): string => {
  switch (event.kind) {
    case 'request_received':
      return 'Understanding request';

    case 'intent_classified':
      return `Intent identified · ${event.intent.replaceAll('_', ' ')}`;

    case 'research_scope_resolved':
      return 'Research scope identified';

    case 'context_resolved':
      return 'Research context resolved';

    case 'tool_started':
      return `Loading ${humanizeToolName(event.toolName)}`;

    case 'tool_completed':
      return `${humanizeToolName(event.toolName)} loaded`;

    case 'tool_failed':
      return `${humanizeToolName(event.toolName)} unavailable`;

    case 'evidence_requirement_satisfied':
      return `${event.category.replaceAll('_', ' ')} evidence loaded`;

    case 'synthesis_started':
      return 'Preparing evidence-bounded conclusion';

    case 'turn_completed':
      return 'Conclusion ready';

    case 'turn_partial':
      return 'Conclusion ready with partial evidence';

    case 'turn_failed':
      return event.safeReason;
  }
};

const isFailedEvent = (event: AgentActivityEvent): boolean =>
  event.kind === 'tool_failed' || event.kind === 'turn_failed';

const isResolvedToolStart = (
  events: readonly AgentActivityEvent[],
  event: AgentActivityEvent,
  index: number,
): boolean => {
  if (event.kind !== 'tool_started') {
    return false;
  }

  return events.slice(index + 1).some(
    (nextEvent) =>
      (nextEvent.kind === 'tool_completed' ||
        nextEvent.kind === 'tool_failed') &&
      nextEvent.toolName === event.toolName,
  );
};

const canBeActiveStage = (event: AgentActivityEvent): boolean =>
  event.kind === 'request_received' ||
  event.kind === 'intent_classified' ||
  event.kind === 'research_scope_resolved' ||
  event.kind === 'context_resolved' ||
  event.kind === 'tool_started' ||
  event.kind === 'synthesis_started';

export const AgentActivityTrace: FC<AgentActivityTraceProps> = ({
                                                                  isRunning,
                                                                  toolCalls,
                                                                  activityEvents = [],
                                                                }) => {
  if (!isRunning && toolCalls.length === 0 && activityEvents.length === 0) {
    return null;
  }

  const visibleEvents = activityEvents.filter(
    (event, index) => !isResolvedToolStart(activityEvents, event, index),
  );

  const activeEventIndex =
    isRunning &&
    visibleEvents.length > 0 &&
    canBeActiveStage(visibleEvents[visibleEvents.length - 1]!)
      ? visibleEvents.length - 1
      : -1;

  const stepCount =
    visibleEvents.length > 0
      ? visibleEvents.length
      : toolCalls.length;

  const summary = isRunning
    ? 'Reasoning · analyzing'
    : `Reasoning · ${stepCount} ${stepCount === 1 ? 'step' : 'steps'}`;

  const latestEvent = visibleEvents[visibleEvents.length - 1];

  const fallbackActivity =
    latestEvent?.kind === 'tool_failed'
      ? 'Continuing with available evidence'
      : latestEvent?.kind === 'tool_completed' ||
      latestEvent?.kind === 'evidence_requirement_satisfied'
        ? 'Evaluating loaded evidence'
        : 'Continuing analysis';

  return (
    <TraceDetails
      open={isRunning}
      aria-label="Reasoning"
    >
      <TraceSummary>
        {isRunning ? (
          <ActiveIndicator />
        ) : visibleEvents.some(isFailedEvent) ||
        toolCalls.some((toolCall) => toolCall.status === 'failed') ? (
          <FailedIcon fontSize="small" />
        ) : (
          <CompletedIcon fontSize="small" />
        )}

        {summary}
      </TraceSummary>

      <TraceBody>
        {visibleEvents.length > 0
          ? visibleEvents.map((event, index) => {
            const isActive = index === activeEventIndex;

            return (
              <TraceRow
                direction="row"
                isActive={isActive}
                key={`${event.occurredAt}-${event.kind}-${index}`}
              >
                {isActive ? (
                  <ActiveIndicator />
                ) : isFailedEvent(event) ? (
                  <FailedIcon fontSize="small" />
                ) : (
                  <CompletedIcon fontSize="small" />
                )}

                <TraceText>{eventLabel(event)}</TraceText>
              </TraceRow>
            );
          })
          : toolCalls.map((toolCall) => {
            const isActive =
              isRunning && toolCall.status !== 'completed' && toolCall.status !== 'failed';

            return (
              <TraceRow
                direction="row"
                isActive={isActive}
                key={toolCall.id}
              >
                {isActive ? (
                  <ActiveIndicator />
                ) : toolCall.status === 'failed' ? (
                  <FailedIcon fontSize="small" />
                ) : (
                  <CompletedIcon fontSize="small" />
                )}

                <TraceText>{humanizeToolName(toolCall.toolName)}</TraceText>
              </TraceRow>
            );
          })}

        {isRunning && activeEventIndex === -1 ? (
          <TraceRow
            direction="row"
            isActive
          >
            <ActiveIndicator />
            <TraceText>{fallbackActivity}</TraceText>
          </TraceRow>
        ) : null}

        {isRunning &&
        visibleEvents.length === 0 &&
        toolCalls.length === 0 ? (
          <TraceRow
            direction="row"
            isActive
          >
            <ActiveIndicator />
            <TraceText>Preparing research request</TraceText>
          </TraceRow>
        ) : null}
      </TraceBody>
    </TraceDetails>
  );
};