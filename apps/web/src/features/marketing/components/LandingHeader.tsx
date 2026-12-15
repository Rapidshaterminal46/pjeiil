// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { Button, Drawer, Typography, styled } from '@mui/material';
import { useState } from 'react';
import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { routePaths } from '@/router/paths';
import { MarketingContainer } from './landingPrimitives';
import { speciesColors } from '@/theme';

const Header = styled('header')({
  backgroundColor: 'rgba(17, 17, 15, 0.94)',
  borderBottom: `1px solid ${speciesColors.borderSubtle}`,
  position: 'sticky',
  top: 0,
  zIndex: 20,
});

const HeaderContent = styled(MarketingContainer)(({ theme }) => ({
  alignItems: 'center',
  display: 'grid',
  gridTemplateColumns: '1fr auto 1fr',
  minHeight: 68,

  [theme.breakpoints.down('md')]: {
    display: 'flex',
    justifyContent: 'space-between',
  },

  [theme.breakpoints.down('sm')]: {
    minHeight: 60,
  },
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

const Navigation = styled('nav')(({ theme }) => ({
  alignItems: 'center',
  display: 'flex',
  gap: theme.spacing(3),
  justifySelf: 'center',

  [theme.breakpoints.down('md')]: {
    display: 'none',
  },
}));

const NavigationLink = styled('a')({
  color: speciesColors.textMuted,
  fontSize: '0.78rem',
  fontWeight: 700,
  textDecoration: 'none',
  transition: 'color 160ms ease',

  '&:hover': {
    color: speciesColors.inkStrong,
  },

  '&:focus-visible': {
    outline: `2px solid ${speciesColors.gold}`,
    outlineOffset: 4,
  },
});

const DesktopDemoButton = styled(Link)(({ theme }) => ({
  alignItems: 'center',
  backgroundColor: speciesColors.gold,
  border: `1px solid ${speciesColors.gold}`,
  borderRadius: theme.shape.borderRadius,
  color: speciesColors.canvas,
  display: 'inline-flex',
  fontSize: '0.76rem',
  fontWeight: 750,
  justifyContent: 'center',
  justifySelf: 'end',
  minHeight: 38,
  minWidth: 86,
  padding: theme.spacing(0.8, 2),
  textDecoration: 'none',
  transition:
    'background-color 160ms ease, border-color 160ms ease, color 160ms ease',

  '&:hover': {
    backgroundColor: speciesColors.inkStrong,
    borderColor: speciesColors.inkStrong,
    color: speciesColors.canvas,
  },

  '&:focus-visible': {
    outline: `2px solid ${speciesColors.gold}`,
    outlineOffset: 3,
  },

  [theme.breakpoints.down('md')]: {
    display: 'none',
  },
}));

const MobileButton = styled(Button)(({ theme }) => ({
  color: speciesColors.inkStrong,
  display: 'none',
  minWidth: 40,

  [theme.breakpoints.down('md')]: {
    display: 'inline-flex',
  },
}));

const MobileDrawer = styled(Drawer)({
  '& .MuiDrawer-paper': {
    backgroundColor: speciesColors.canvas,
    minWidth: 260,
  },
});

const MobileNavigation = styled('nav')(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(2),
  padding: theme.spacing(3),
}));

const MobileDemoButton = styled(Link)(({ theme }) => ({
  alignItems: 'center',
  backgroundColor: speciesColors.gold,
  border: `1px solid ${speciesColors.gold}`,
  borderRadius: theme.shape.borderRadius,
  color: speciesColors.canvas,
  display: 'inline-flex',
  fontSize: '0.8rem',
  fontWeight: 750,
  justifyContent: 'center',
  minHeight: 42,
  padding: theme.spacing(1, 2),
  textDecoration: 'none',

  '&:hover': {
    backgroundColor: speciesColors.inkStrong,
    borderColor: speciesColors.inkStrong,
    color: speciesColors.canvas,
  },
}));

const navigationLinks = [
  {
    label: 'Product',
    target: '#product',
  },
  {
    label: 'How It Works',
    target: '#how-it-works',
  },
  {
    label: 'Evolution',
    target: '#lineage',
  },
] as const;

export const LandingHeader: FC = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const handleOpenMenu = (): void => {
    setIsMenuOpen(true);
  };

  const handleCloseMenu = (): void => {
    setIsMenuOpen(false);
  };

  return (
    <Header>
      <HeaderContent>
        <Brand
          to={routePaths.landing}
          aria-label="SPECIES home"
        >
          <BrandName>SPECIES</BrandName>
          <BrandByline>by Origin Labs</BrandByline>
        </Brand>

        <Navigation aria-label="Landing navigation">
          {navigationLinks.map((item) => (
            <NavigationLink
              key={item.label}
              href={item.target}
            >
              {item.label}
            </NavigationLink>
          ))}
        </Navigation>

        <DesktopDemoButton to={routePaths.demo}>
          Demo
        </DesktopDemoButton>

        <MobileButton
          aria-label="Open navigation"
          onClick={handleOpenMenu}
        >
          <MenuRoundedIcon />
        </MobileButton>
      </HeaderContent>

      <MobileDrawer
        anchor="right"
        open={isMenuOpen}
        onClose={handleCloseMenu}
      >
        <MobileNavigation aria-label="Mobile landing navigation">
          {navigationLinks.map((item) => (
            <NavigationLink
              key={item.label}
              href={item.target}
              onClick={handleCloseMenu}
            >
              {item.label}
            </NavigationLink>
          ))}

          <MobileDemoButton
            to={routePaths.demo}
            onClick={handleCloseMenu}
          >
            Demo
          </MobileDemoButton>
        </MobileNavigation>
      </MobileDrawer>
    </Header>
  );
};