import { Stack } from '@mui/material';
import { EmptyState, PageHeader } from '@/components';
import type { FC } from 'react';

interface NotImplementedPageProps {
  readonly title: string;
  readonly description: string;
}

export const NotImplementedPage: FC<NotImplementedPageProps> = ({ title, description }) => (
  <Stack spacing={5}>
    <PageHeader
      eyebrow="SPECIES research workspace"
      title={title}
      description={description}
    />
    <EmptyState
      title="Coming into focus"
      description="This research surface is prepared in the navigation, but its product workflow is intentionally outside FE-001."
    />
  </Stack>
);
