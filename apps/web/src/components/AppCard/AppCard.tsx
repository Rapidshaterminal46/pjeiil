// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Paper } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { PaperProps } from '@mui/material';

export const AppCard = styled(Paper)<PaperProps>(({ theme }) => ({
  backgroundColor: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius,
  boxShadow: '0 18px 48px rgba(0, 0, 0, 0.16)',
}));
