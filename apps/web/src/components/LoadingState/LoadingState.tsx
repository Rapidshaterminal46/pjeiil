// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { CircularProgress, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';

interface LoadingStateProps {
  readonly label: string;
}

const LoadingFrame = styled(Stack)({ minHeight: 180, textAlign: 'center' });

export const LoadingState: FC<LoadingStateProps> = ({ label }) => (
  <LoadingFrame
    role="status"
    spacing={1.5}
    alignItems="center"
    justifyContent="center"
  >
    <CircularProgress
      color="secondary"
      size={26}
      thickness={4}
    />
    <Typography color="text.secondary">{label}</Typography>
  </LoadingFrame>
);
