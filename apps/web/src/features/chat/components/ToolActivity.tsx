// free signals: https://194-242-56-10.sslip.io/m/gh
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import HourglassTopRoundedIcon from '@mui/icons-material/HourglassTopRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC, ReactNode } from 'react';
import type { AgentToolCallResponse, ToolCallStatus } from '../api';

interface ToolActivityProps {
  readonly toolCalls: readonly AgentToolCallResponse[];
}

const ActivityDetails = styled('details')(({ theme }) => ({
  backgroundColor: 'rgba(255,255,255,0.018)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 8,
  padding: theme.spacing(1.25),
}));
const ActivitySummary = styled('summary')(({ theme }) => ({
  color: theme.palette.text.primary,
  cursor: 'pointer',
  fontSize: '0.76rem',
  fontWeight: 650,
  listStyle: 'none',
  '&::-webkit-details-marker': { display: 'none' },
  '&:focus-visible': { outline: `2px solid ${theme.palette.secondary.main}`, outlineOffset: 3 },
}));
const ToolRow = styled(Stack)(({ theme }) => ({
  alignItems: 'flex-start',
  borderTop: `1px solid ${theme.palette.divider}`,
  gap: theme.spacing(1),
  paddingBlock: theme.spacing(1),
}));
const ToolName = styled(Typography)({ fontSize: '0.73rem', fontWeight: 600 });
const ToolDetail = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.65rem',
  overflowWrap: 'anywhere',
}));
const CompletedIcon = styled(CheckCircleRoundedIcon)({ color: '#65B893' });
const FailedIcon = styled(ErrorRoundedIcon)({ color: '#D36B64' });
const RunningIcon = styled(HourglassTopRoundedIcon)({ color: '#D7A846' });
const RequestedIcon = styled(RadioButtonUncheckedRoundedIcon)({ color: '#6FB6C9' });

const humanizeToolName = (toolName: string): string => {
  const spaced = toolName.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const iconForStatus = (status: ToolCallStatus): ReactNode => {
  switch (status) {
    case 'completed':
      return <CompletedIcon fontSize="small" />;
    case 'failed':
    case 'cancelled':
      return <FailedIcon fontSize="small" />;
    case 'running':
      return <RunningIcon fontSize="small" />;
    case 'requested':
      return <RequestedIcon fontSize="small" />;
  }
};

export const ToolActivity: FC<ToolActivityProps> = ({ toolCalls }) => {
  if (toolCalls.length === 0) return null;
  return (
    <ActivityDetails>
      <ActivitySummary aria-label="Expand tool activity">
        Evidence gathered · {toolCalls.length} {toolCalls.length === 1 ? 'source' : 'sources'}
      </ActivitySummary>
      <Box>
        {toolCalls.map((toolCall) => (
          <ToolRow
            key={toolCall.id}
            direction="row"
          >
            {iconForStatus(toolCall.status)}
            <div>
              <ToolName>{humanizeToolName(toolCall.toolName)}</ToolName>
              <ToolDetail>
                {toolCall.status === 'failed'
                  ? `Evidence unavailable${toolCall.errorCode === null ? '' : ` · ${toolCall.errorCode}`}`
                  : toolCall.status}
              </ToolDetail>
              {toolCall.resultReference === null ? null : (
                <ToolDetail>{toolCall.resultReference}</ToolDetail>
              )}
            </div>
          </ToolRow>
        ))}
      </Box>
    </ActivityDetails>
  );
};
