import { Box, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import type { AiReasoningEvidenceItem, AiEvidenceStatus } from '../api';
import { EvidenceSourceLink } from './EvidenceSourceLink';

interface AiEvidenceItemProps {
  readonly evidence: AiReasoningEvidenceItem;
}

const statusColor = (status: AiEvidenceStatus | undefined): string => {
  switch (status) {
    case 'positive':
      return '#65B893';
    case 'negative':
      return '#D36B64';
    case 'warning':
      return '#D7A846';
    case 'informational':
      return '#6FB6C9';
    case 'neutral':
    case undefined:
      return '#9299A5';
  }
};

const EvidenceCard = styled(Box, {
  shouldForwardProp: (property) => property !== 'evidenceStatus',
})<{ readonly evidenceStatus: AiEvidenceStatus | undefined }>(({ theme, evidenceStatus }) => ({
  backgroundColor: 'rgba(255,255,255,0.018)',
  border: `1px solid ${theme.palette.divider}`,
  borderLeft: `2px solid ${statusColor(evidenceStatus)}`,
  borderRadius: 8,
  minWidth: 0,
  padding: theme.spacing(1.4),
}));
const EvidenceKind = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.59rem',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
}));
const EvidenceValue = styled(Typography)({
  fontSize: '1.22rem',
  fontWeight: 680,
  letterSpacing: '-0.035em',
  lineHeight: 1.25,
  overflowWrap: 'anywhere',
});
const EvidenceLabel = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.72rem',
  marginBottom: theme.spacing(0.8),
}));

const formatEvidenceValue = (value: AiReasoningEvidenceItem['value']): string => {
  if (value === null) return 'Evidence unavailable';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
};

export const AiEvidenceItem: FC<AiEvidenceItemProps> = ({ evidence }) => (
  <EvidenceCard evidenceStatus={evidence.status}>
    <EvidenceKind>{evidence.kind.replaceAll('_', ' ')}</EvidenceKind>
    <EvidenceValue>{formatEvidenceValue(evidence.value)}</EvidenceValue>
    <EvidenceLabel>{evidence.label}</EvidenceLabel>
    <EvidenceSourceLink sourceReference={evidence.sourceReference} />
  </EvidenceCard>
);
