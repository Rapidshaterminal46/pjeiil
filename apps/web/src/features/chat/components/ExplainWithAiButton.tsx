import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import { Button } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import { useAiCopilot } from '@/features/chat';
import type { ResearchAiContext } from '../aiContext';

interface ExplainWithAiButtonProps {
  readonly context: ResearchAiContext;
  readonly label?: string;
}

const ExplainButton = styled(Button)(({ theme }) => ({
  borderColor: 'rgba(111, 182, 201, 0.34)',
  color: theme.palette.text.primary,
  fontSize: '0.75rem',
  '&:hover': {
    backgroundColor: 'rgba(111, 182, 201, 0.08)',
    borderColor: 'rgba(111, 182, 201, 0.58)',
  },
}));

export const ExplainWithAiButton: FC<ExplainWithAiButtonProps> = ({
  context,
  label = 'Explain with AI',
}) => {
  const { openWithContext } = useAiCopilot();
  return (
    <ExplainButton
      aria-label={`${label}: ${context.kind}`}
      onClick={() => openWithContext(context)}
      size="small"
      startIcon={<AutoAwesomeRoundedIcon fontSize="small" />}
      variant="outlined"
    >
      {label}
    </ExplainButton>
  );
};
