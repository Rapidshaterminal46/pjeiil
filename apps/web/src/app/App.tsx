// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { AppProviders } from './providers/AppProviders';
import type { FC } from 'react';
import { AppRouter } from '@/router';

export const App: FC = () => (
  <AppProviders>
    <AppRouter />
  </AppProviders>
);
