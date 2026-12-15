// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { Typography, styled, Box } from '@mui/material';
import type { FC } from 'react';
import {
  MarketingContainer,
  SectionEyebrow,
  SectionTitle,
} from './landingPrimitives';
import { speciesColors } from '@/theme';

const Section = styled('section')(({ theme }) => ({
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  overflow: 'hidden',
  paddingBlock: theme.spacing(14),
  [theme.breakpoints.down('md')]: {
    paddingBlock: theme.spacing(9),
  },
}));

const SectionHeader = styled('div')(({ theme }) => ({
  alignItems: 'end',
  display: 'grid',
  gap: theme.spacing(5),
  gridTemplateColumns: 'minmax(0, 1fr) minmax(320px, 0.7fr)',
  marginBottom: theme.spacing(9),

  [theme.breakpoints.down('md')]: {
    alignItems: 'start',
    gridTemplateColumns: '1fr',
    marginBottom: theme.spacing(7),
  },
}));

const ProcessRail = styled('ol')(({ theme }) => ({
  display: 'grid',
  gap: 0,
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  listStyle: 'none',
  margin: 0,
  padding: 0,
  position: 'relative',

  '&::before': {
    backgroundColor: speciesColors.gold,
    content: '""',
    height: 1,
    left: 6,
    opacity: 0.68,
    position: 'absolute',
    right: 'calc(20% - 6px)',
    top: 31,
  },

  [theme.breakpoints.down('md')]: {
    gap: 0,
    gridTemplateColumns: '1fr',
    paddingLeft: theme.spacing(4),

    '&::before': {
      bottom: 20,
      height: 'auto',
      left: 6,
      right: 'auto',
      top: 8,
      width: 1,
    },
  },
}));

const ProcessStep = styled('li')(({ theme }) => ({
  minWidth: 0,
  paddingRight: theme.spacing(3),
  paddingTop: theme.spacing(7.5),
  position: 'relative',

  '&:last-of-type': {
    paddingRight: 0,
  },

  '&:hover .process-dot': {
    backgroundColor: speciesColors.gold,
  },

  '&:hover .process-title': {
    color: speciesColors.inkStrong,
  },

  [theme.breakpoints.down('md')]: {
    minHeight: 145,
    padding: theme.spacing(0, 0, 5, 3.5),
  },
}));

const Dot = styled('span')(({ theme }) => ({
  backgroundColor: speciesColors.canvas,
  border: `1px solid ${speciesColors.gold}`,
  borderRadius: '50%',
  height: 13,
  left: 0,
  position: 'absolute',
  top: 25,
  transition: 'background-color 180ms ease, box-shadow 180ms ease',
  width: 13,
  zIndex: 2,

  [theme.breakpoints.down('md')]: {
    left: -30,
    top: 4,
  },
}));

const StepMeta = styled('div')(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(1),
  marginBottom: theme.spacing(1.5),
}));

const StepNumber = styled(Typography)({
  color: speciesColors.gold,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.63rem',
  fontWeight: 700,
  letterSpacing: '0.14em',
});

const StepDivider = styled('span')({
  backgroundColor: speciesColors.border,
  height: 1,
  width: 18,
});

const StepLabel = styled(Typography)({
  color: speciesColors.textMuted,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.57rem',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
});

const StepTitle = styled(Typography)({
  color: speciesColors.ink,
  fontSize: 'clamp(1.25rem, 1.6vw, 1.65rem)',
  fontWeight: 650,
  letterSpacing: '-0.045em',
  lineHeight: 1.05,
  marginBottom: 12,
  transition: 'color 180ms ease',
});

const StepCopy = styled(Typography)({
  color: speciesColors.muted,
  fontSize: '0.84rem',
  lineHeight: 1.62,
  maxWidth: 210,
});

const processSteps = [
  {
    number: '01',
    label: 'Population',
    title: 'Generate',
    copy: 'Create a diverse population of strategy genomes.',
  },
  {
    number: '02',
    label: 'Evidence',
    title: 'Evaluate',
    copy: 'Test every candidate against measurable market evidence.',
  },
  {
    number: '03',
    label: 'Pressure',
    title: 'Select',
    copy: 'Remove weak candidates and preserve stronger survivors.',
  },
  {
    number: '04',
    label: 'Inheritance',
    title: 'Evolve',
    copy: 'Create descendants through crossover and bounded mutation.',
  },
  {
    number: '05',
    label: 'Proof',
    title: 'Verify',
    copy: 'Trace the champion through lineage, fitness and paper execution.',
  },
] as const;

export const EvolutionProcess: FC = () => (
  <Section id="how-it-works">
    <MarketingContainer>
      <SectionHeader>
        <Box>
          <SectionEyebrow>HOW SPECIES WORKS</SectionEyebrow>
          <SectionTitle>From population to champion</SectionTitle>
        </Box>
      </SectionHeader>

      <ProcessRail>
        {processSteps.map(({ number, label, title, copy }) => (
          <ProcessStep key={number}>
            <Dot className="process-dot" />

            <StepMeta>
              <StepNumber>{number}</StepNumber>
              <StepDivider />
              <StepLabel>{label}</StepLabel>
            </StepMeta>

            <StepTitle className="process-title">{title}</StepTitle>
            <StepCopy>{copy}</StepCopy>
          </ProcessStep>
        ))}
      </ProcessRail>
    </MarketingContainer>
  </Section>
);