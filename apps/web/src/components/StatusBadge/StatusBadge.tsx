// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';

export type StatusTone =
  | 'active'
  | 'complete'
  | 'neutral'
  | 'warning'
  | 'error'
  | 'info'
  | 'outlinedAmber'
  | 'outlinedSuccess';

interface StatusBadgeProps {
  readonly label: string;
  readonly tone: StatusTone;
}

const StyledBadge = styled(Typography, {
  shouldForwardProp: (property) => property !== 'tone',
})<{ readonly tone: StatusTone }>(({ theme, tone }) => ({
  alignItems: 'center',
  backgroundColor:
    tone === 'outlinedAmber' || tone === 'outlinedSuccess'
      ? 'transparent'
      : tone === 'active'
        ? '#E9F2EB'
        : tone === 'complete'
          ? '#EED9AE'
          : tone === 'warning'
            ? 'rgba(215,168,70,0.10)'
            : tone === 'error'
              ? 'rgba(211,107,100,0.10)'
              : tone === 'info'
                ? 'rgba(111,182,201,0.10)'
                : theme.palette.background.default,
  border: `1px solid ${
    tone === 'outlinedAmber'
      ? theme.palette.secondary.main
      : tone === 'outlinedSuccess'
        ? theme.palette.success.main
        : tone === 'active'
          ? '#C5DFCA'
          : tone === 'complete'
            ? '#D9B96F'
            : tone === 'warning'
              ? 'rgba(215,168,70,0.34)'
              : tone === 'error'
                ? 'rgba(211,107,100,0.34)'
                : tone === 'info'
                  ? 'rgba(111,182,201,0.34)'
                  : theme.palette.divider
  }`,
  borderRadius: 10,
  marginTop: 6,
  color:
    tone === 'outlinedAmber'
      ? theme.palette.secondary.main
      : tone === 'outlinedSuccess'
        ? theme.palette.success.main
        : tone === 'active'
          ? theme.palette.success.main
          : tone === 'complete'
            ? theme.palette.secondary.main
            : tone === 'warning'
              ? theme.palette.secondary.main
              : tone === 'error'
                ? theme.palette.error.main
                : tone === 'info'
                  ? '#6FB6C9'
                  : theme.palette.text.secondary,
  display: 'inline-flex',
  fontSize: '0.7rem',
  fontWeight: 700,
  letterSpacing: '0.09em',
  lineHeight: 1,
  padding: theme.spacing(0.7, 1),
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  '&:hover':
    tone === 'outlinedAmber'
      ? { backgroundColor: 'rgba(215,168,70,0.06)' }
      : tone === 'outlinedSuccess'
        ? { backgroundColor: 'rgba(111,182,201,0.04)' }
        : undefined,
}));

export const StatusBadge: FC<StatusBadgeProps> = ({ label, tone }) => (
  <StyledBadge tone={tone}>{label}</StyledBadge>
);
