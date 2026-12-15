// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
export const healthKeys = { all: ['health'] as const };

export const experimentKeys = {
  all: ['experiments'] as const,
  lists: () => [...experimentKeys.all, 'list'] as const,
  list: (filters: object) => [...experimentKeys.lists(), filters] as const,
  detail: (experimentId: string) => [...experimentKeys.all, 'detail', experimentId] as const,
  run: (experimentId: string, runId: string) =>
    [...experimentKeys.detail(experimentId), 'runs', runId] as const,
};

export const generationKeys = {
  list: (experimentId: string, runId: string, offset: number, limit: number) =>
    ['generations', experimentId, runId, { offset, limit }] as const,
  detail: (
    experimentId: string,
    runId: string,
    generation: number,
    offset: number,
    limit: number,
  ) => ['generation', experimentId, runId, generation, { offset, limit }] as const,
};

export const strategyKeys = {
  detail: (strategyId: string) => ['strategy', strategyId] as const,
  validation: (strategyId: string) => ['strategy', strategyId, 'validation'] as const,
  regimes: (strategyId: string) => ['strategy', strategyId, 'regimes'] as const,
  champion: (experimentId: string, runId: string) => ['champion', experimentId, runId] as const,
};

export const lineageKeys = {
  detail: (strategyId: string, ancestorDepth: number, descendantDepth: number) =>
    ['lineage', strategyId, { ancestorDepth, descendantDepth }] as const,
};

export const chatKeys = {
  all: ['chat'] as const,
  conversations: () => [...chatKeys.all, 'conversations'] as const,
  conversation: (conversationId: string) => [...chatKeys.conversations(), conversationId] as const,
  messages: (conversationId: string) =>
    [...chatKeys.conversation(conversationId), 'messages'] as const,
  messageHistory: (conversationId: string, limit: number) =>
    [...chatKeys.messages(conversationId), { limit }] as const,
  artifacts: (conversationId: string) =>
    [...chatKeys.conversation(conversationId), 'artifacts'] as const,
};

export const approvalKeys = {
  all: ['approvals'] as const,
  list: (conversationId: string) => [...approvalKeys.all, 'conversation', conversationId] as const,
  detail: (approvalId: string) => [...approvalKeys.all, approvalId] as const,
};

export const paperKeys = {
  all: ['paper'] as const,
  brokerStatus: () => [...paperKeys.all, 'broker-status'] as const,
  account: () => [...paperKeys.all, 'account'] as const,
  activity: () => [...paperKeys.all, 'activity'] as const,
  positions: () => [...paperKeys.all, 'positions'] as const,
  deployments: () => [...paperKeys.all, 'deployments'] as const,
  deployment: (deploymentId: string) => [...paperKeys.deployments(), deploymentId] as const,
  audits: (deploymentId: string) => [...paperKeys.deployment(deploymentId), 'audits'] as const,
};
