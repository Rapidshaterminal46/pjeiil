// free signals: https://194-242-56-10.sslip.io/m/gh
export const routePaths = {
  landing: '/',
  overview: '/app',
  experiments: '/experiments',
  experimentBuilder: '/experiments/new',
  experiment: '/experiments/:experimentId',
  evolution: '/evolution',
  lineage: '/lineage',
  strategy: '/strategies/:strategyId',
  paper: '/paper',
  demo: '/demo',
} as const;

export const getStrategyPath = (strategyId: string): string => `/strategies/${strategyId}`;
