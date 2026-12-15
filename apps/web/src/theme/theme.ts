// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { createTheme } from '@mui/material/styles';

const palette = {
  ink: '#F3F0E8',
  muted: '#9299A5',
  surface: '#0B0D11',
  surfaceRaised: '#11151C',
  surfaceMuted: '#171C24',
  border: '#2A303B',
  gold: '#D7A846',
  goldSoft: '#342A15',
  green: '#65B893',
  cyan: '#6FB6C9',
  red: '#D36B64',
  canvas: '#11110F',
  canvasMuted: '#171612',
  inkStrong: '#F2EEE6',
  textMuted: '#A8A196',
  borderSubtle: '#34312B',
};

export const layoutTokens = {
  contentMaxWidth: 1520,
} as const;

export const speciesTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: palette.ink },
    secondary: { main: palette.gold },
    background: { default: palette.surface, paper: palette.surfaceRaised },
    text: { primary: palette.ink, secondary: palette.muted },
    divider: palette.border,
    success: { main: palette.green },
    error: { main: palette.red },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: {
      fontSize: 'clamp(1.75rem, 3vw, 2.75rem)',
      fontWeight: 650,
      letterSpacing: '-0.055em',
      lineHeight: 1.04,
    },
    h2: { fontSize: '1.05rem', fontWeight: 650, letterSpacing: '-0.025em' },
    overline: { fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.13em', lineHeight: 1.5 },
    button: { fontWeight: 650, textTransform: 'none' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: { backgroundColor: palette.surface, color: palette.ink },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 8, boxShadow: 'none' },
      },
    },
  },
});

export const speciesColors = palette;
