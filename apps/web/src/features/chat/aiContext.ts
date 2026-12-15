// free signals: https://194-242-56-10.sslip.io/m/gh
export interface NoAiContext {
  readonly kind: 'none';
}

interface RealResearchContext {
  readonly origin: 'real-research';
}

export interface ExperimentAiContext extends RealResearchContext {
  readonly kind: 'experiment';
  readonly experimentId: string;
  readonly label: string;
}

export interface RunAiContext extends RealResearchContext {
  readonly kind: 'run';
  readonly experimentId: string;
  readonly runId: string;
  readonly label: string;
}

export interface GenerationAiContext extends RealResearchContext {
  readonly kind: 'generation';
  readonly experimentId: string;
  readonly runId: string;
  readonly generationNumber: number;
}

export interface StrategyAiContext extends RealResearchContext {
  readonly kind: 'strategy';
  readonly strategyId: string;
  readonly strategyReference: string;
  readonly generationNumber?: number;
}

export interface LineageAiContext extends RealResearchContext {
  readonly kind: 'lineage';
  readonly strategyId: string;
  readonly strategyReference: string;
}

export interface PaperDeploymentAiContext extends RealResearchContext {
  readonly kind: 'paperDeployment';
  readonly deploymentId: string;
  readonly symbol: string;
  readonly strategyId: string;
}

export type ResearchAiContext =
  | ExperimentAiContext
  | RunAiContext
  | GenerationAiContext
  | StrategyAiContext
  | LineageAiContext
  | PaperDeploymentAiContext;

export type AiContext = NoAiContext | ResearchAiContext;

export const emptyAiContext: NoAiContext = { kind: 'none' };

export const getAiContextReference = (context: AiContext): string | null => {
  switch (context.kind) {
    case 'experiment':
      return `experiment:${context.experimentId}`;
    case 'run':
      return `run:${context.runId}`;
    case 'generation':
      return `generation:${context.runId}:${context.generationNumber}`;
    case 'strategy':
    case 'lineage':
      return `strategy:${context.strategyId}`;
    case 'paperDeployment':
      return `paperDeployment:${context.deploymentId}`;
    case 'none':
      return null;
  }
};

export const getAiContextLabel = (context: AiContext): string => {
  switch (context.kind) {
    case 'experiment':
    case 'run':
      return context.label;
    case 'generation':
      return `Generation ${context.generationNumber}`;
    case 'strategy':
      return context.strategyReference;
    case 'lineage':
      return `${context.strategyReference} lineage`;
    case 'paperDeployment':
      return `${context.symbol} · ${context.strategyId}`;
    case 'none':
      return 'No active research context';
  }
};

export const getAiContextKindLabel = (context: AiContext): string => {
  switch (context.kind) {
    case 'paperDeployment':
      return 'Paper deployment';
    case 'none':
      return 'Context';
    default:
      return context.kind[0]?.toUpperCase() + context.kind.slice(1);
  }
};

export const getSuggestedPrompts = (context: AiContext): readonly string[] => {
  switch (context.kind) {
    case 'strategy':
      return [
        'Why did this strategy survive?',
        'Explain its fitness.',
        'What are its main weaknesses?',
        'How did validation affect qualification?',
      ];
    case 'generation':
      return [
        'Why did this generation improve?',
        'Which strategies were eliminated and why?',
        'What separated the elite from survivors?',
        'What changed from the previous generation?',
      ];
    case 'lineage':
      return [
        'Where did this strategy come from?',
        'Which parent contributed the strongest traits?',
        'What mutation changed this strategy?',
      ];
    case 'experiment':
    case 'run':
      return [
        'Explain the latest research outcome.',
        'What deterministic evidence matters most?',
        'What are the current limitations?',
      ];
    case 'paperDeployment':
      return [
        'Explain the current paper status.',
        'What research evidence supports this deployment?',
      ];
    case 'none':
      return [
        'What can SPECIES help me analyze?',
        'Explain how deterministic evidence differs from AI analysis.',
      ];
  }
};
