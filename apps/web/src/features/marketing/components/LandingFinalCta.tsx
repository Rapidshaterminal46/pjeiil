// free signals: https://194-242-56-10.sslip.io/m/gh
import { Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { MarketingContainer } from './landingPrimitives';
import { speciesColors } from '@/theme';

const Section = styled('section')(({ theme }) => ({
  paddingBlock: theme.spacing(14),
  textAlign: 'center',
  [theme.breakpoints.down('md')]: { paddingBlock: theme.spacing(9) },
}));
const Heading = styled(Typography)({
  color: speciesColors.ink,
  fontSize: 'clamp(2.5rem, 5vw, 5rem)',
  fontWeight: 650,
  letterSpacing: '-0.075em',
  lineHeight: 0.95,
});
const SecondLine = styled(Typography)({
  color: speciesColors.muted,
  fontSize: 'clamp(1.8rem, 3.6vw, 3.5rem)',
  fontWeight: 500,
  letterSpacing: '-0.06em',
  lineHeight: 1,
});

export const LandingFinalCta: FC = () => (
  <Section>
    <MarketingContainer>
      <Stack
        spacing={3}
        alignItems="center"
      >
        <Heading>Don&apos;t guess which strategy survives</Heading>
        <SecondLine>Let selection decide</SecondLine>
      </Stack>
    </MarketingContainer>
  </Section>
);
