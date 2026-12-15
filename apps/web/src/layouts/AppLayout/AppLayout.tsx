import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import AnalyticsRoundedIcon from '@mui/icons-material/AnalyticsRounded';
import AutoGraphRoundedIcon from '@mui/icons-material/AutoGraphRounded';
import BiotechRoundedIcon from '@mui/icons-material/BiotechRounded';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { Box, Button, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { FC, ReactNode } from 'react';
import {Link, NavLink} from 'react-router-dom';
import { routePaths } from '@/router/paths';
import { PageContainer } from '@/components/PageContainer';
import { useAiCopilot } from '@/features/chat/aiCopilotState';
import {speciesColors} from "@/theme";

const LazyAiCopilot = lazy(() =>
  import('@/features/chat/components/AiCopilot').then(({ AiCopilot }) => ({
    default: AiCopilot,
  })),
);

interface AppLayoutProps {
  readonly children: ReactNode;
}
interface NavigationItem {
  readonly label: string;
  readonly path: string;
  readonly icon: ReactNode;
}

const navigationItems: readonly NavigationItem[] = [
  { label: 'Overview', path: routePaths.overview, icon: <AutoGraphRoundedIcon fontSize="small" /> },
  {
    label: 'Experiments',
    path: routePaths.experiments,
    icon: <AnalyticsRoundedIcon fontSize="small" />,
  },
  { label: 'Evolution', path: routePaths.evolution, icon: <BiotechRoundedIcon fontSize="small" /> },
  { label: 'Lineage', path: routePaths.lineage, icon: <AccountTreeRoundedIcon fontSize="small" /> },
  { label: 'Paper', path: routePaths.paper, icon: <ScienceOutlinedIcon fontSize="small" /> },
];

const Shell = styled(Box)({
  background:
    'radial-gradient(circle at 75% 0%, rgba(215,168,70,0.055), transparent 26%), linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px), #0B0D11',
  backgroundSize: 'auto, 36px 36px, 36px 36px, auto',
  minHeight: '100vh',
});
const Header = styled(Box)(({ theme }) => ({
  backgroundColor: 'rgba(11,13,17,0.88)',
  borderBottom: `1px solid ${theme.palette.divider}`,
  backdropFilter: 'blur(12px)',
  position: 'sticky',
  top: 0,
  zIndex: 10,
}));
const Brand = styled(Link)({
  color: speciesColors.inkStrong,
  justifySelf: 'start',
  textDecoration: 'none',
});

const BrandName = styled(Typography)({
  fontSize: '1.06rem',
  fontWeight: 800,
  letterSpacing: '-0.07em',
  lineHeight: 1,
});

const BrandByline = styled(Typography)({
  color: speciesColors.textMuted,
  fontSize: '0.58rem',
  letterSpacing: '0.1em',
  marginTop: 4,
  textTransform: 'uppercase',
});
const NavigationLink = styled(NavLink)(({ theme }) => ({
  alignItems: 'center',
  borderBottom: '2px solid transparent',
  color: theme.palette.text.secondary,
  display: 'inline-flex',
  fontSize: '0.74rem',
  fontWeight: 700,
  gap: theme.spacing(0.65),
  minHeight: 54,
  paddingInline: theme.spacing(0.5),
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  '&.active': { borderColor: theme.palette.secondary.main, color: theme.palette.text.primary },
  '&:hover': { color: theme.palette.text.primary },
}));
const HeaderContainer = styled(PageContainer)(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(2),
  minHeight: 62,
  [theme.breakpoints.up('md')]: { gap: theme.spacing(4) },
}));
const Navigation = styled('nav')(({ theme }) => ({
  display: 'flex',
  flex: 1,
  gap: theme.spacing(1.25),
  overflowX: 'auto',
  [theme.breakpoints.up('md')]: { gap: theme.spacing(2.25) },
}));
const AiTrigger = styled(Button)(({ theme }) => ({
  borderColor: 'rgba(215,168,70,0.3)',
  color: theme.palette.text.primary,
  fontSize: '0.7rem',
  minWidth: 'auto',
  whiteSpace: 'nowrap',
  '&:hover': {
    backgroundColor: 'rgba(215,168,70,0.07)',
    borderColor: 'rgba(215,168,70,0.52)',
  },
  [theme.breakpoints.down('sm')]: {
    '& .MuiButton-startIcon': { margin: 0 },
    '& .ai-trigger-label': { display: 'none' },
  },
}));
const MainContainer = styled(PageContainer)(({ theme }) => ({
  paddingBlock: theme.spacing(3),
  [theme.breakpoints.up('md')]: { paddingBlock: theme.spacing(4) },
}));

export const AppLayout: FC<AppLayoutProps> = ({ children }) => {
  const { isCopilotOpen, openCopilot } = useAiCopilot();
  const [hasMountedCopilot, setHasMountedCopilot] = useState(false);
  useEffect(() => {
    if (isCopilotOpen) setHasMountedCopilot(true);
  }, [isCopilotOpen]);

  const handleOpenCopilot = (): void => {
    setHasMountedCopilot(true);
    openCopilot();
  };
  return (
    <Shell>
      <Header as="header">
        <HeaderContainer>
          <Brand
            to={routePaths.landing}
            aria-label="SPECIES home"
          >
            <BrandName>SPECIES</BrandName>
            <BrandByline>by Origin Labs</BrandByline>
          </Brand>
          <Navigation aria-label="Primary navigation">
            {navigationItems.map((item) => (
              <NavigationLink
                key={item.path}
                to={item.path}
              >
                {item.icon}
                {item.label}
              </NavigationLink>
            ))}
          </Navigation>
          <AiTrigger
            aria-label="Open SPECIES AI"
            onClick={handleOpenCopilot}
            startIcon={<AutoAwesomeRoundedIcon fontSize="small" />}
            variant="outlined"
          >
            <span className="ai-trigger-label">SPECIES AI</span>
          </AiTrigger>
        </HeaderContainer>
      </Header>
      <MainContainer as="main">{children}</MainContainer>
      {hasMountedCopilot ? (
        <Suspense fallback={null}>
          <LazyAiCopilot />
        </Suspense>
      ) : null}
    </Shell>
  );
};
