import { Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { AppCard } from '@/components/AppCard';
import type { FC } from 'react';

interface EmptyStateProps {
  readonly title: string;
  readonly description: string;
}

const EmptyCard = styled(AppCard)(({ theme }) => ({
  padding: theme.spacing(3),
  textAlign: 'center',
  [theme.breakpoints.up('md')]: { padding: theme.spacing(5) },
}));
const Description = styled(Typography)({ maxWidth: 460 });

export const EmptyState: FC<EmptyStateProps> = ({ title, description }) => (
  <EmptyCard component="section">
    <Stack
      spacing={1}
      alignItems="center"
    >
      <Typography variant="h2">{title}</Typography>
      <Description color="text.secondary">{description}</Description>
    </Stack>
  </EmptyCard>
);
