// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { styled } from '@mui/material/styles';
import { layoutTokens } from '@/theme';

export const PageContainer = styled('div')(({ theme }) => ({
  marginInline: 'auto',
  maxWidth: layoutTokens.contentMaxWidth,
  paddingInline: theme.spacing(4),
  width: '100%',
  [theme.breakpoints.down('md')]: { paddingInline: theme.spacing(3) },
  [theme.breakpoints.down('sm')]: { paddingInline: theme.spacing(2) },
}));
