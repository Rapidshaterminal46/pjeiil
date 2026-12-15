import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import type { AiReasoningResponse } from '../api';
import { AiEvidenceItem } from '@/features/chat';
import { EvidenceSourceLink } from './EvidenceSourceLink';

interface AiReasoningPanelProps {
  readonly reasoning?: AiReasoningResponse | undefined;
  readonly presentation?: 'embedded' | 'panel';
}

const EvidenceDetails = styled('details')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(1),

  '&[open]': {
    paddingBottom: theme.spacing(1.4),
  },
}));

const EvidenceSummary = styled('summary')(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  cursor: 'pointer',
  display: 'flex',
  fontSize: '0.7rem',
  gap: theme.spacing(0.7),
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

const ExpandIcon = styled(ExpandMoreRoundedIcon)({
  fontSize: 17,
  transition: 'transform 160ms ease',

  'details[open] &': {
    transform: 'rotate(180deg)',
  },
});

const EvidenceBody = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(1.6),
  paddingTop: theme.spacing(1),
}));

const SectionLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.59rem',
  fontWeight: 700,
  letterSpacing: '0.11em',
  marginBottom: theme.spacing(0.7),
  textTransform: 'uppercase',
}));

const EvidenceGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(0.8),
  gridTemplateColumns: '1fr',
}));

const CompactList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.45),
}));

const ToolList = styled(Stack)(({ theme }) => ({
  gap: theme.spacing(0.5),
}));

const ToolName = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
  fontSize: '0.66rem',
}));

const EmptyEvidence = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.72rem',
  lineHeight: 1.5,
}));

export const AiReasoningPanel: FC<AiReasoningPanelProps> = ({
                                                              reasoning,
                                                            }) => {
  if (reasoning === undefined) {
    return null;
  }

  const evidenceCount = reasoning.evidence.length;

  return (
    <EvidenceDetails aria-label="Evidence and sources">
      <EvidenceSummary>
        <ExpandIcon />

        {evidenceCount > 0
          ? `Evidence & sources · ${evidenceCount}`
          : 'Evidence & sources'}
      </EvidenceSummary>

      <EvidenceBody>
        <div>
          <SectionLabel>Deterministic evidence</SectionLabel>

          {reasoning.evidence.length === 0 ? (
            <EmptyEvidence>
              No quantitative evidence values were duplicated into this response.
            </EmptyEvidence>
          ) : (
            <EvidenceGrid>
              {reasoning.evidence.map((evidence) => (
                <AiEvidenceItem
                  key={`${evidence.kind}:${evidence.label}:${evidence.sourceReference}`}
                  evidence={evidence}
                />
              ))}
            </EvidenceGrid>
          )}
        </div>

        {reasoning.evidenceReferences.length > 0 ? (
          <div>
            <SectionLabel>Sources</SectionLabel>

            <CompactList>
              {reasoning.evidenceReferences.map((reference) => (
                <EvidenceSourceLink
                  key={reference}
                  sourceReference={reference}
                />
              ))}
            </CompactList>
          </div>
        ) : null}

        {reasoning.toolsUsed.length > 0 ? (
          <div>
            <SectionLabel>Research tools</SectionLabel>

            <ToolList>
              {reasoning.toolsUsed.map((toolName) => (
                <ToolName key={toolName}>
                  {toolName.replaceAll('_', ' ')}
                </ToolName>
              ))}
            </ToolList>
          </div>
        ) : null}

        {reasoning.limitations.length > 0 ? (
          <div>
            <SectionLabel>Limitations</SectionLabel>

            <CompactList>
              {reasoning.limitations.map((limitation) => (
                <EmptyEvidence key={limitation}>
                  • {limitation}
                </EmptyEvidence>
              ))}
            </CompactList>
          </div>
        ) : null}
      </EvidenceBody>
    </EvidenceDetails>
  );
};