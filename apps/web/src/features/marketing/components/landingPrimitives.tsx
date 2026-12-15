// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Button, Typography, styled } from '@mui/material';
import { Link } from 'react-router-dom';
import { speciesColors } from '@/theme';

export const MarketingContainer = styled('div')(({ theme }) => ({
  marginInline: 'auto',
  maxWidth: 1520,
  paddingInline: theme.spacing(4),
  width: '100%',
  [theme.breakpoints.down('md')]: { paddingInline: theme.spacing(3) },
  [theme.breakpoints.down('sm')]: { paddingInline: theme.spacing(2) },
}));

export const SectionEyebrow = styled(Typography)(({ theme }) => ({
  color: theme.palette.secondary.main,
  fontSize: '0.7rem',
  fontWeight: 750,
  letterSpacing: '0.14em',
}));

export const SectionTitle = styled(Typography)(({ theme }) => ({
  color: speciesColors.inkStrong,
  fontSize: 'clamp(2rem, 4vw, 3.7rem)',
  fontWeight: 650,
  letterSpacing: '-0.065em',
  lineHeight: 0.98,
  [theme.breakpoints.down('sm')]: { letterSpacing: '-0.05em' },
}));

export const SectionCopy = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '1.05rem',
  lineHeight: 1.65,
  maxWidth: 620,
});

export const DemoButton = styled(Button)(({ theme }) => ({
  textDecoration: 'none',
  transition: 'background-color 180ms ease, transform 180ms ease',
  '&:visited': { color: speciesColors.canvas, textDecoration: 'none' },
  '&:focus-visible': { outline: `2px solid ${theme.palette.secondary.main}`, outlineOffset: 3 },
  '&.MuiButton-contained': {
    backgroundColor: speciesColors.inkStrong,
    borderRadius: theme.shape.borderRadius / 2,
    color: speciesColors.canvas,
    minHeight: 44,
    paddingInline: 20,
    '&:hover': {
      backgroundColor: speciesColors.ink,
      boxShadow: 'none',
      transform: 'translateY(-1px)',
    },
  },
}));

export const DemoLink = DemoButton.withComponent(Link);
