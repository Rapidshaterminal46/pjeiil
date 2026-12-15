// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { styled } from '@mui/material';
import type { FC } from 'react';
import { EvidenceSection } from './EvidenceSection';
import { EvolutionProcess } from './EvolutionProcess';
import { LandingFinalCta } from './LandingFinalCta';
import { LandingFooter } from './LandingFooter';
import { LandingHeader } from './LandingHeader';
import { LandingHero } from './LandingHero';
import { LineageStory } from './LineageStory';
import { ProductPreview } from './ProductPreview';
import { speciesColors } from '@/theme';

const LandingCanvas = styled('div')({
  backgroundColor: speciesColors.canvas,
  color: speciesColors.ink,
  minHeight: '100vh',
});

export const LandingPageContent: FC = () => (
  <LandingCanvas>
    <LandingHeader />
    <main>
      <LandingHero />
      <EvolutionProcess />
      <ProductPreview />
      <LineageStory />
      <EvidenceSection />
      <LandingFinalCta />
    </main>
    <LandingFooter />
  </LandingCanvas>
);
