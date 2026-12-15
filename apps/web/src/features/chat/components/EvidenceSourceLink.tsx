// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { getStrategyPath } from '@/router/paths';

interface EvidenceSourceLinkProps {
  readonly sourceReference: string;
}

const SourceLink = styled(RouterLink)(({ theme }) => ({
  alignItems: 'center',
  color: theme.palette.text.secondary,
  display: 'inline-flex',
  fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
  fontSize: '0.68rem',
  gap: theme.spacing(0.5),
  overflowWrap: 'anywhere',
  textDecorationColor: 'rgba(111, 182, 201, 0.5)',
}));
const SourceText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
  fontSize: '0.68rem',
  overflowWrap: 'anywhere',
}));
const sourceLabel = (sourceReference: string): string => {
  const [kind] = sourceReference.split(':');
  switch (kind) {
    case 'experiment':
      return 'Experiment evidence';
    case 'strategy':
      return 'Strategy evidence';
    case 'validation':
      return 'Validation evidence';
    case 'regime':
      return 'Regime evidence';
    default:
      return 'Persisted evidence';
  }
};

const strategyIdFrom = (sourceReference: string): string | null => {
  const match = /^strategy:([^:]+)$/.exec(sourceReference);
  return match?.[1] ?? null;
};

export const EvidenceSourceLink: FC<EvidenceSourceLinkProps> = ({ sourceReference }) => {
  const strategyId = strategyIdFrom(sourceReference);
  if (strategyId === null)
    return <SourceText title={sourceReference}>{sourceLabel(sourceReference)}</SourceText>;
  return (
    <SourceLink
      aria-label={`Open evidence source ${sourceReference}`}
      to={getStrategyPath(strategyId)}
    >
      <span title={sourceReference}>{sourceLabel(sourceReference)}</span>
      <OpenInNewRoundedIcon fontSize="inherit" />
    </SourceLink>
  );
};
