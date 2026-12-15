// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC, ReactNode } from 'react';

interface PageHeaderProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}

const Header = styled('header')(({ theme }) => ({
  alignItems: 'flex-end',
  display: 'flex',
  flexWrap: 'wrap',
  gap: theme.spacing(3),
  justifyContent: 'space-between',
}));
const Description = styled(Typography)({ maxWidth: 620 });

export const PageHeader: FC<PageHeaderProps> = ({ eyebrow, title, description, action }) => (
  <Header>
    <Stack spacing={1}>
      <Typography
        variant="overline"
        color="secondary.main"
      >
        {eyebrow}
      </Typography>
      <Typography variant="h1">{title}</Typography>
      <Description color="text.secondary">{description}</Description>
    </Stack>
    {action}
  </Header>
);
