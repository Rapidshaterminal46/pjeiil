// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Button } from '@mui/material';
import { styled } from '@mui/material/styles';

export const AppButton = styled(Button)(({ theme }) => ({
  minHeight: 40,
  paddingInline: theme.spacing(2),
  '&.MuiButton-contained': {
    backgroundColor: theme.palette.primary.main,
    '&:hover': { backgroundColor: '#323931', boxShadow: 'none' },
  },
}));
