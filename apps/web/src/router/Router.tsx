// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { BrowserRouter } from 'react-router-dom';
import type { FC } from 'react';
import { AppRoutes } from './routes';

export const AppRouter: FC = () => (
  <BrowserRouter>
    <AppRoutes />
  </BrowserRouter>
);
