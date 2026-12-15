// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { FC, ReactNode } from 'react';

interface QueryTestProviderProps {
  readonly children: ReactNode;
}

export const createQueryTestProvider = (): FC<QueryTestProviderProps> => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const QueryTestProvider: FC<QueryTestProviderProps> = ({ children }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return QueryTestProvider;
};

export const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
