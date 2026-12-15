// free signals: https://194-242-56-10.sslip.io/m/gh
import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import type { FC } from 'react';
import {
  DemoPage,
  ExperimentBuilderPage,
  ExperimentsPage,
  EvolutionPage,
  LandingPage,
  LineagePage,
  OverviewPage,
  PaperTradingPage,
  StrategyPage,
} from '@/pages';
import { AppLayout } from '@/layouts/AppLayout';
import { LandingHeader } from '@/features/marketing/components/LandingHeader';
import { routePaths } from './paths';

const ApplicationLayout = (): JSX.Element => (
  <AppLayout>
    <Outlet />
  </AppLayout>
);

const DemoLayout = (): JSX.Element => (
  <>
    <LandingHeader />
    <Outlet />
  </>
);

export const AppRoutes: FC = () => (
  <Routes>
    {/* PUBLIC LANDING */}
    <Route
      path={routePaths.landing}
      element={<LandingPage />}
    />

    {/* PUBLIC / JUDGE DEMO */}
    <Route element={<DemoLayout />}>
      <Route
        path={routePaths.demo}
        element={<DemoPage />}
      />
    </Route>

    {/* APPLICATION */}
    <Route element={<ApplicationLayout />}>
      <Route
        path={routePaths.overview}
        element={<OverviewPage />}
      />

      <Route
        path={routePaths.experiments}
        element={<ExperimentsPage />}
      />

      <Route
        path={routePaths.experimentBuilder}
        element={<ExperimentBuilderPage />}
      />

      <Route
        path={routePaths.experiment}
        element={<ExperimentsPage />}
      />

      <Route
        path={routePaths.evolution}
        element={<EvolutionPage />}
      />

      <Route
        path={routePaths.lineage}
        element={<LineagePage />}
      />

      <Route
        path={routePaths.strategy}
        element={<StrategyPage />}
      />

      <Route
        path={routePaths.paper}
        element={<PaperTradingPage />}
      />
    </Route>

    <Route
      path="*"
      element={
        <Navigate
          replace
          to={routePaths.landing}
        />
      }
    />
  </Routes>
);