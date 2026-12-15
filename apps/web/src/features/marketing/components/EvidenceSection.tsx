// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Typography, styled } from '@mui/material';
import type { FC } from 'react';
import {
  MarketingContainer,
  SectionCopy,
  SectionEyebrow,
  SectionTitle,
} from './landingPrimitives';
import { speciesColors } from '@/theme';

const pipelineSteps = [
  {
    title: 'Preparing research',
    copy: 'Resolve and fingerprint the historical dataset.',
  },
  {
    title: 'Evolution',
    copy: 'Evaluate, select, reproduce, and persist each generation.',
  },
  {
    title: 'Nested holdout selection',
    copy: 'Screen final candidates on research data never exposed to evolution.',
  },
  {
    title: 'Candidate validation',
    copy: 'Test the provisional champion on unseen validation data.',
  },
  {
    title: 'Walk-forward',
    copy: 'Run robustness folds inside the validation partition.',
  },
  {
    title: 'Sealed test',
    copy: 'Evaluate the untouched sealed test partition.',
  },
  {
    title: 'Regime robustness',
    copy: 'Test the candidate across persisted market regimes.',
  },
  {
    title: 'Qualification',
    copy: 'Apply the final research qualification gate.',
  },
] as const;

const Section = styled('section')(({ theme }) => ({
  backgroundColor: speciesColors.canvasMuted,
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  paddingBlock: theme.spacing(12),

  [theme.breakpoints.down('md')]: {
    paddingBlock: theme.spacing(8),
  },
}));

const Layout = styled(MarketingContainer)(({ theme }) => ({
  alignItems: 'start',
  display: 'grid',
  gap: theme.spacing(7),
  gridTemplateColumns: 'minmax(260px, 0.58fr) minmax(0, 1.42fr)',

  [theme.breakpoints.down('lg')]: {
    gap: theme.spacing(5),
    gridTemplateColumns: 'minmax(250px, 0.62fr) minmax(0, 1.38fr)',
  },

  [theme.breakpoints.down('md')]: {
    gap: theme.spacing(6),
    gridTemplateColumns: '1fr',
  },
}));

const Narrative = styled('div')({
  maxWidth: 420,
});

const PaperLabel = styled(Typography)({
  color: speciesColors.gold,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.64rem',
  fontWeight: 700,
  letterSpacing: '0.12em',
  marginTop: 24,
});

const PipelineArea = styled('div')({
  minWidth: 0,
  width: '100%',
});

const PipelineEyebrow = styled(Typography)({
  color: speciesColors.gold,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.63rem',
  fontWeight: 700,
  letterSpacing: '0.11em',
  marginBottom: 6,
});

const PipelineTitle = styled(Typography)(({ theme }) => ({
  color: speciesColors.inkStrong,
  fontSize: '1.35rem',
  fontWeight: 500,
  letterSpacing: '-0.035em',
  marginBottom: theme.spacing(3),
}));

const Pipeline = styled('ol')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2.8),
  listStyle: 'none',
  margin: 0,
  padding: 0,
}));

const PipelineStep = styled('li')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(3),
  gridTemplateColumns: '14px minmax(180px, 0.52fr) minmax(0, 1fr)',
  minWidth: 0,

  '&:hover .pipeline-dot': {
    backgroundColor: speciesColors.gold,
  },

  '&:hover .pipeline-step-title': {
    color: speciesColors.gold,
  },

  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: '14px minmax(165px, 0.48fr) minmax(0, 1fr)',
  },

  [theme.breakpoints.down('sm')]: {
    gap: theme.spacing(2),
    gridTemplateColumns: '14px minmax(0, 1fr)',
  },
}));

const Rail = styled('div')({
  position: 'relative',

  '&::after': {
    backgroundColor: speciesColors.borderSubtle,
    bottom: -24,
    content: '""',
    left: 5,
    position: 'absolute',
    top: 10,
    width: 1,
  },

  'li:last-of-type &::after': {
    display: 'none',
  },
});

const StepDot = styled('span')({
  backgroundColor: speciesColors.goldSoft,
  border: `1px solid ${speciesColors.gold}`,
  borderRadius: '50%',
  boxSizing: 'border-box',
  display: 'block',
  height: 11,
  marginTop: 4,
  transition: 'background-color 180ms ease',
  width: 11,
  position: 'relative',
  zIndex: 1,
});

const StepContent = styled('div')({
  minWidth: 0,
});

const StepTitle = styled(Typography)({
  color: speciesColors.inkStrong,
  fontSize: '0.9rem',
  fontWeight: 700,
  letterSpacing: '-0.025em',
  lineHeight: 1.2,
  transition: 'color 180ms ease',
});

const StepStatus = styled(Typography)({
  color: speciesColors.gold,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.58rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  marginTop: 3,
});

const StepCopy = styled(Typography)(({ theme }) => ({
  color: speciesColors.textMuted,
  fontSize: '0.76rem',
  lineHeight: 1.6,
  margin: 0,
  maxWidth: 520,
  paddingTop: 1,

  [theme.breakpoints.down('sm')]: {
    gridColumn: '2',
    marginTop: theme.spacing(-1),
    maxWidth: 'none',
  },
}));

const Boundary = styled('div')(({ theme }) => ({
  alignItems: 'center',
  borderTop: `1px solid ${speciesColors.borderSubtle}`,
  display: 'flex',
  gap: theme.spacing(1.5),
  marginLeft: 30,
  marginTop: theme.spacing(3),
  paddingTop: theme.spacing(2.25),
  width: 'calc(100% - 30px)',
}));

const BoundaryLabel = styled(Typography)({
  color: speciesColors.gold,
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: '0.62rem',
  fontWeight: 700,
  letterSpacing: '0.09em',
});

const BoundaryArrow = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '0.8rem',
});

export const EvidenceSection: FC = () => (
  <Section>
    <Layout>
      <Narrative>
        <SectionEyebrow>EVIDENCE / PAPER TRADING</SectionEyebrow>

        <SectionTitle>
          Research does not end at selection
        </SectionTitle>

        <SectionCopy>
          A champion must survive the complete research pipeline before it can
          cross the paper-trading boundary.
        </SectionCopy>

        <PaperLabel>
          PAPER TRADING / SIMULATED FUNDS
        </PaperLabel>
      </Narrative>

      <PipelineArea>
        <PipelineEyebrow>RESEARCH PIPELINE</PipelineEyebrow>

        <PipelineTitle>
          Research → Paper boundary
        </PipelineTitle>

        <Pipeline>
          {pipelineSteps.map((step) => (
            <PipelineStep key={step.title}>
              <Rail>
                <StepDot className="pipeline-dot" />
              </Rail>

              <StepContent>
                <StepTitle className="pipeline-step-title">
                  {step.title}
                </StepTitle>

                <StepStatus>COMPLETE</StepStatus>
              </StepContent>

              <StepCopy>{step.copy}</StepCopy>
            </PipelineStep>
          ))}
        </Pipeline>

        <Boundary>
          <BoundaryLabel>QUALIFIED CHAMPION</BoundaryLabel>
          <BoundaryArrow>→</BoundaryArrow>
          <BoundaryLabel>ALPACA PAPER</BoundaryLabel>
        </Boundary>
      </PipelineArea>
    </Layout>
  </Section>
);