import { useMemo, useState } from 'react';
import type { FC, ReactNode } from 'react';
import { emptyAiContext } from './aiContext';
import type { AiContext } from './aiContext';
import { AiCopilotStateContext } from './aiCopilotState';
import type { AiCopilotContextValue } from './aiCopilotState';

interface AiCopilotProviderProps {
  readonly children: ReactNode;
}

export const AiCopilotProvider: FC<AiCopilotProviderProps> = ({ children }) => {
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [activeAiContext, setActiveAiContext] = useState<AiContext>(emptyAiContext);
  const value = useMemo<AiCopilotContextValue>(
    () => ({
      isCopilotOpen,
      activeAiContext,
      openCopilot: () => setIsCopilotOpen(true),
      closeCopilot: () => setIsCopilotOpen(false),
      openWithContext: (context) => {
        setActiveAiContext(context);
        setIsCopilotOpen(true);
      },
      clearContext: () => setActiveAiContext(emptyAiContext),
    }),
    [activeAiContext, isCopilotOpen],
  );
  return <AiCopilotStateContext.Provider value={value}>{children}</AiCopilotStateContext.Provider>;
};
