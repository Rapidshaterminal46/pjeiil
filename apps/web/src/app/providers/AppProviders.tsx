// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { CssBaseline, ThemeProvider } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import type { FC, ReactNode } from 'react';
import { queryClient } from '@/query';
import { speciesTheme } from '@/theme';
import { AiCopilotProvider } from '@/features/chat/AiCopilotContext';

interface AppProvidersProps {
  readonly children: ReactNode;
}

export const AppProviders: FC<AppProvidersProps> = ({ children }) => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider theme={speciesTheme}>
      <CssBaseline />
      <AiCopilotProvider>{children}</AiCopilotProvider>
    </ThemeProvider>
  </QueryClientProvider>
);
