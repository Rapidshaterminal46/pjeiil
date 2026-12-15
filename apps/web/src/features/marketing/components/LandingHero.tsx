import { keyframes, Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import darwinPortrait from '@/assets/marketing/darwin-engraving.jpg';
import { MarketingContainer } from './landingPrimitives';
import { speciesColors } from '@/theme';

const revealUp = keyframes({
  from: { opacity: 0, transform: 'translateY(18px)' },
  to: { opacity: 1, transform: 'translateY(0)' },
});
const portraitEnter = keyframes({
  from: { opacity: 0, transform: 'translateX(18px) scale(1.02)' },
  to: { opacity: 0.72, transform: 'translateX(0) scale(1)' },
});
const Hero = styled('section')(({ theme }) => ({
  minHeight: 'calc(82vh - 68px)',
  paddingBlock: theme.spacing(6, 7),
  [theme.breakpoints.down('md')]: { paddingBlock: theme.spacing(7, 8) },
}));
const HeroGrid = styled(MarketingContainer)(({ theme }) => ({
  alignItems: 'center',
  display: 'grid',
  gap: theme.spacing(5),
  gridTemplateColumns: 'minmax(0, 1.15fr) minmax(360px, 0.85fr)',
  [theme.breakpoints.down('md')]: { gridTemplateColumns: '1fr', gap: theme.spacing(4) },
  '& .hero-copy > *': { animation: `${revealUp} 650ms ease-out both` },
  '& .hero-reveal-1': { animationDelay: '80ms' },
  '& .hero-reveal-2': { animationDelay: '170ms' },
  '& .hero-reveal-3': { animationDelay: '250ms' },
  '& .hero-reveal-4': { animationDelay: '340ms' },
  '& .hero-reveal-5': { animationDelay: '430ms' },
  '@media (prefers-reduced-motion: reduce)': { '& .hero-copy > *': { animation: 'none' } },
}));
const Headline = styled('h1')(({ theme }) => ({
  color: speciesColors.inkStrong,
  fontSize: 'clamp(3.8rem, 6.2vw, 7.25rem)',
  fontWeight: 650,
  letterSpacing: '-0.085em',
  lineHeight: 0.88,
  marginTop: theme.spacing(2),
}));
const SupportingCopy = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '1.14rem',
  lineHeight: 1.65,
  maxWidth: 585,
});

const PortraitField = styled('div')(({ theme }) => ({
  height: 500,
  minWidth: 0,
  overflow: 'hidden',
  position: 'relative',
  [theme.breakpoints.down('md')]: {
    height: 460,
    marginInline: 'auto',
    maxWidth: 620,
    width: '100%',
  },
  [theme.breakpoints.down('sm')]: { height: 370 },
}));
const Portrait = styled('img')(({ theme }) => ({
  animation: `${portraitEnter} 1.1s ease-out 520ms both`,
  filter: 'grayscale(1) contrast(1.35) sepia(0.28) brightness(0.72)',
  height: '112%',
  mixBlendMode: 'screen',
  objectFit: 'cover',
  objectPosition: '50% 12%',
  opacity: 0.72,
  position: 'absolute',
  right: '-3%',
  top: '-3%',
  width: '100%',
  [theme.breakpoints.down('sm')]: { objectPosition: '50% 8%', right: 0, width: '108%' },
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none',
    opacity: 0.72,
    transform: 'none',
  },
}));
const PortraitFade = styled('div')({
  background: `linear-gradient(90deg, ${speciesColors.canvas} 0%, transparent 22%, transparent 73%, ${speciesColors.canvas} 100%), linear-gradient(0deg, ${speciesColors.canvas} 0%, transparent 28%, transparent 72%, ${speciesColors.canvas} 100%)`,
  inset: 0,
  pointerEvents: 'none',
  position: 'absolute',
});

const DarwinQuote = styled('blockquote')(({ theme }) => ({
  backgroundColor: 'rgba(17, 17, 15, 0.86)',
  borderLeft: `1px solid ${theme.palette.secondary.main}`,
  bottom: theme.spacing(4),
  color: speciesColors.inkStrong,
  fontSize: '1.05rem',
  fontStyle: 'italic',
  lineHeight: 1.55,
  margin: 0,
  maxWidth: 370,
  padding: theme.spacing(1.25, 1.5),
  position: 'absolute',
  right: theme.spacing(2),
}));
const QuoteSource = styled('footer')({
  color: speciesColors.textMuted,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.56rem',
  fontStyle: 'normal',
  letterSpacing: '0.08em',
  marginTop: 8,
});

export const LandingHero: FC = () => (
  <Hero>
    <HeroGrid>
      <Stack
        className="hero-copy"
        spacing={3}
        alignItems="flex-start"
      >
        <Headline className="hero-reveal-3">
          Strategies evolve
          <br />
          Selection decides
        </Headline>
        <SupportingCopy className="hero-reveal-4">
          SPECIES generates populations of trading strategies, measures their fitness, selects
          survivors, and evolves stronger descendants — while preserving the evidence behind every
          decision.
        </SupportingCopy>
        <Stack
          className="hero-reveal-5"
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
        >
        </Stack>
      </Stack>
      <PortraitField aria-label="Charles Darwin portrait with selection annotations">
        <Portrait
          src={darwinPortrait}
          alt="Charles Darwin, historical engraving"
        />
        <PortraitFade />
        <DarwinQuote>
          “From so simple a beginning endless forms most beautiful and most wonderful have been, and
          are being, evolved”
          <QuoteSource>Charles Darwin · On the Origin of Species, 1859</QuoteSource>
        </DarwinQuote>
      </PortraitField>
    </HeroGrid>
  </Hero>
);
