import { Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { AppCard } from '@/components/AppCard';
import { AppButton } from '@/components/AppButton';
import type { FC } from 'react';

interface ErrorStateProps {
  readonly title: string;
  readonly description: string;
  readonly onRetry?: () => void;
}

const ErrorCard = styled(AppCard)(({ theme }) => ({
  borderColor: theme.palette.error.main,
  padding: theme.spacing(3),
  [theme.breakpoints.up('md')]: { padding: theme.spacing(4) },
}));

export const ErrorState: FC<ErrorStateProps> = ({ title, description, onRetry }) => (
  <ErrorCard
    component="section"
    role="alert"
  >
    <Stack spacing={0.75}>
      <Typography variant="h2">{title}</Typography>
      <Typography color="text.secondary">{description}</Typography>
      {onRetry === undefined ? null : (
        <div>
          <AppButton
            variant="outlined"
            onClick={onRetry}
          >
            Try again
          </AppButton>
        </div>
      )}
    </Stack>
  </ErrorCard>
);

export const DataErrorState = ErrorState;
