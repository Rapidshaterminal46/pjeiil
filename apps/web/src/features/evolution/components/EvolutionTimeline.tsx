// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Box, Stack, Typography } from '@mui/material';
import { styled } from '@mui/material/styles';
import type { FC } from 'react';
import type { EvolutionEvent } from '../interfaces';

interface EvolutionTimelineProps {
  readonly events: readonly EvolutionEvent[];
}

const Timeline = styled('section')(({ theme }) => ({
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(2.5),
}));
const EventRow = styled(Box)<{ readonly emphasis: EvolutionEvent['emphasis'] }>(
  ({ emphasis, theme }) => ({
    animation: 'species-enter 420ms ease-out both',
    borderLeft: `2px solid ${emphasis === 'champion' ? theme.palette.secondary.main : emphasis === 'mutation' ? theme.palette.success.main : emphasis === 'birth' ? '#6FB6C9' : '#596474'}`,
    display: 'grid',
    gap: theme.spacing(1.5),
    gridTemplateColumns: '54px minmax(0, 1fr)',
    padding: theme.spacing(1.2, 0, 1.2, 2),
    position: 'relative',
    '&::before': {
      backgroundColor:
        emphasis === 'champion'
          ? theme.palette.secondary.main
          : emphasis === 'mutation'
            ? theme.palette.success.main
            : emphasis === 'birth'
              ? '#6FB6C9'
              : '#596474',
      borderRadius: '50%',
      content: '""',
      height: 8,
      left: -5,
      position: 'absolute',
      top: 22,
      width: 8,
    },
    '&:nth-of-type(3)': { animationDelay: '80ms' },
    '&:nth-of-type(4)': { animationDelay: '160ms' },
    '&:nth-of-type(5)': { animationDelay: '240ms' },
  }),
);
const Events = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(1.5) }));
const Timestamp = styled(Typography)(({ theme }) => ({
  fontFeatureSettings: '"tnum" 1',
  paddingTop: theme.spacing(0.25),
}));
const EventTitle = styled(Typography)({ fontWeight: 650 });

export const EvolutionTimeline: FC<EvolutionTimelineProps> = ({ events }) => (
  <Timeline aria-labelledby="timeline-title">
    <Typography
      color="secondary.main"
      variant="overline"
    >
      RECENT EVOLUTION
    </Typography>
    <Typography
      id="timeline-title"
      variant="h2"
    >
      What changed in generation 06
    </Typography>
    <Events>
      {events.map((event) => (
        <EventRow
          key={event.id}
          emphasis={event.emphasis}
        >
          <Timestamp
            color="text.secondary"
            variant="caption"
          >
            {event.timestamp}
          </Timestamp>
          <Box>
            <EventTitle variant="body2">{event.title}</EventTitle>
            <Typography
              color="text.secondary"
              variant="caption"
            >
              {event.detail}
            </Typography>
          </Box>
        </EventRow>
      ))}
    </Events>
  </Timeline>
);
