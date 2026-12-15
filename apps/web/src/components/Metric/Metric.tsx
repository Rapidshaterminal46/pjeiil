// free signals: https://194-242-56-10.sslip.io/m/gh
import { Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';

interface MetricProps {
  readonly label: string;
  readonly value: string;
  readonly detail?: string;
  readonly tone?: 'default' | 'positive' | 'champion';
  readonly compact?: boolean;
}

const MetricValue = styled(Typography, {
  shouldForwardProp: (property) => property !== 'tone' && property !== 'compact',
})<Pick<MetricProps, 'tone' | 'compact'>>(({ theme, tone = 'default', compact = false }) => ({
  color:
    tone === 'positive'
      ? theme.palette.success.main
      : tone === 'champion'
        ? theme.palette.secondary.main
        : theme.palette.text.primary,

  fontFeatureSettings: '"tnum" 1, "ss01" 1',

  fontSize: compact ? '1.35rem' : 'clamp(1.5rem, 3vw, 2.25rem)',

  fontWeight: 650,
  letterSpacing: compact ? '-0.025em' : '-0.055em',
  lineHeight: 1.05,
  whiteSpace: 'nowrap',
}));

export const Metric: FC<MetricProps> = ({ label, value, detail, tone, compact = false }) => {
  const metricTone = tone ?? 'default';

  return (
    <Stack spacing={0.65}>
      <MetricValue
        tone={metricTone}
        compact={compact}
      >
        {value}
      </MetricValue>

      <Typography
        variant="overline"
        color="text.secondary"
      >
        {label}
      </Typography>

      {detail === undefined ? null : (
        <Typography
          variant="body2"
          color="text.secondary"
        >
          {detail}
        </Typography>
      )}
    </Stack>
  );
};
