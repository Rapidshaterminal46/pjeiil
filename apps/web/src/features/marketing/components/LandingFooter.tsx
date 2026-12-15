// free signals: https://194-242-56-10.sslip.io/m/gh
import { Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { MarketingContainer } from './landingPrimitives';
import { speciesColors } from '@/theme';

const Footer = styled('footer')(({ theme }) => ({
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  paddingBlock: theme.spacing(3),
}));
const FooterContent = styled(MarketingContainer)({
  alignItems: 'center',
  color: speciesColors.muted,
  display: 'flex',
  fontSize: '0.72rem',
  justifyContent: 'space-between',
});

export const LandingFooter: FC = () => (
  <Footer>
    <FooterContent>
      <Typography fontSize="inherit">SPECIES</Typography>
      <Typography fontSize="inherit">Origin Labs</Typography>
    </FooterContent>
  </Footer>
);
