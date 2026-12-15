// free signals: https://194-242-56-10.sslip.io/m/gh
import { createContext, useContext } from 'react';
import type { AiContext, ResearchAiContext } from './aiContext';

export interface AiCopilotContextValue {
  readonly isCopilotOpen: boolean;
  readonly activeAiContext: AiContext;
  readonly openCopilot: () => void;
  readonly closeCopilot: () => void;
  readonly openWithContext: (context: ResearchAiContext) => void;
  readonly clearContext: () => void;
}

export const AiCopilotStateContext = createContext<AiCopilotContextValue | undefined>(undefined);

export const useAiCopilot = (): AiCopilotContextValue => {
  const context = useContext(AiCopilotStateContext);
  if (context === undefined) throw new Error('useAiCopilot requires AiCopilotProvider.');
  return context;
};
