// free signals: https://194-242-56-10.sslip.io/m/gh
import { routePaths } from '@/router';
import { Box, Button, Stack, Typography, styled } from '@mui/material';
import type { FC } from 'react';
import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { MarketingContainer } from '@/features/marketing/components/landingPrimitives';

interface DemoChapter {
  readonly label: string;
  readonly title: string;
  readonly statement: string;
  readonly detail: string;
}

const chapters: readonly DemoChapter[] = [
  {
    label: 'Problem',
    title: 'Which strategy should survive?',
    statement:
      'SPECIES evolves strategy populations instead of asking an agent what to trade now.',
    detail: 'A research experiment begins with 24 structured candidates.',
  },
  {
    label: 'Population',
    title: '24 candidate strategies',
    statement: 'Momentum · Mean Reversion · Breakout · Volatility',
    detail: 'Every candidate carries a bounded, human-readable strategy genome.',
  },
  {
    label: 'Selection',
    title: 'Evidence decides who survives',
    statement: '24 evaluated → 8 survivors → 16 eliminated',
    detail:
      'Fitness combines return, drawdown control, consistency, robustness and expectancy.',
  },
  {
    label: 'Evolution',
    title: 'Inheritance plus bounded mutation',
    statement: 'S-048 × S-053 → S-061',
    detail: 'Defined-risk structure is inherited; max capital mutates 5% → 3%.',
  },
  {
    label: 'Champion',
    title: 'S-061 becomes champion',
    statement: 'Fitness 0.864 · Backtest return +18.2% · Max drawdown −6.4%',
    detail: 'Generation 06 champion of EXP-041, Volatility-adaptive index spreads.',
  },
  {
    label: 'RiskGuard',
    title: 'No strategy bypasses RiskGuard',
    statement: 'Champion → Decision → RiskGuard Approved → Alpaca Paper',
    detail: 'Estimated max loss $420 remains within the $750 deployment bound.',
  },
  {
    label: 'Paper',
    title: 'Evidence continues in simulated execution',
    statement: 'ALPACA PAPER · SIMULATED FUNDS',
    detail:
      'Paper equity, orders, positions and execution traces are frontend fixtures until backend integration.',
  },
];

const DemoShell = styled(MarketingContainer)(({ theme }) => ({
  paddingBlock: theme.spacing(3, 5),

  [theme.breakpoints.down('md')]: {
    paddingBlock: theme.spacing(2.5, 4),
  },

  [theme.breakpoints.down('sm')]: {
    paddingBlock: theme.spacing(2, 3),
  },
}));

const Frame = styled(Box)(({ theme }) => ({
  background:
    'linear-gradient(135deg, rgba(215,168,70,0.06), transparent 45%)',
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius * 1.5,
  display: 'grid',
  gridTemplateRows: 'auto 1fr auto',
  minHeight: 'calc(100vh - 68px - 70px)',
  padding: theme.spacing(3, 4),
  width: '100%',

  [theme.breakpoints.down('md')]: {
    minHeight: 'calc(100vh - 68px - 48px)',
    padding: theme.spacing(2.5, 3),
  },

  [theme.breakpoints.down('sm')]: {
    minHeight: 'calc(100vh - 60px - 32px)',
    padding: theme.spacing(2),
  },
}));

const TopBar = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    gap: theme.spacing(2),
  },
}));

const Visual = styled(Box)(({ theme }) => ({
  alignItems: 'center',
  borderBlock: `1px solid ${theme.palette.divider}`,
  display: 'flex',
  justifyContent: 'center',
  marginBlock: theme.spacing(3),
  minHeight: 270,
  textAlign: 'center',

  [theme.breakpoints.down('sm')]: {
    marginBlock: theme.spacing(2),
    minHeight: 240,
  },
}));

const ChapterTitle = styled(Typography)({
  maxWidth: 820,
});

const ChapterStatement = styled(Typography)({
  maxWidth: 780,
});

const ChapterDetail = styled(Typography)({
  maxWidth: 620,
});

const PopulationGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(6, 14px)',
  marginTop: theme.spacing(2),
}));

const Candidate = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'isSurvivor',
})<{
  readonly isSurvivor: boolean;
}>(({ isSurvivor, theme }) => ({
  backgroundColor: isSurvivor
    ? theme.palette.success.main
    : theme.palette.error.main,
  borderRadius: '50%',
  height: 14,
  width: 14,
}));

const InheritanceDiagram = styled(Typography)({
  fontFamily: 'monospace',
  fontSize: '1.3rem',
});

const BottomBar = styled(Stack)(({ theme }) => ({
  justifyContent: 'space-between',

  [theme.breakpoints.down('sm')]: {
    alignItems: 'stretch',
  },
}));

const ChapterNavigation = styled(Stack)(({ theme }) => ({
  flexWrap: 'wrap',
  rowGap: theme.spacing(1),
}));

export const JudgeDemo: FC = () => {
  const [chapterIndex, setChapterIndex] = useState(0);
  const navigate = useNavigate();

  const chapter = chapters[chapterIndex] ?? {
    label: 'Problem',
    title: 'Which strategy should survive?',
    statement: 'SPECIES evolves strategy populations.',
    detail: 'Fixture prototype.',
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        setChapterIndex((current) =>
          Math.min(current + 1, chapters.length - 1),
        );
      }

      if (event.key === 'ArrowLeft') {
        setChapterIndex((current) => Math.max(current - 1, 0));
      }

      if (event.key === 'Escape') {
        navigate(routePaths.landing);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [navigate]);

  return (
    <DemoShell>
      <Frame>
        <TopBar
          direction={{ xs: 'column', sm: 'row' }}
        >
          <Box>
            <Typography
              color="secondary.main"
              variant="overline"
            >
              SPECIES · JUDGE DEMO · FIXTURE PROTOTYPE
            </Typography>

            <Typography variant="h2">
              {String(chapterIndex + 1).padStart(2, '0')} /{' '}
              {String(chapters.length).padStart(2, '0')} · {chapter.label}
            </Typography>
          </Box>

          <Button
            component={RouterLink}
            to={routePaths.landing}
          >
            Exit demo
          </Button>
        </TopBar>

        <Visual>
          <Stack
            spacing={2}
            alignItems="center"
          >
            <Typography
              color="secondary.main"
              variant="overline"
            >
              {chapter.label}
            </Typography>

            <ChapterTitle variant="h1">
              {chapter.title}
            </ChapterTitle>

            <ChapterStatement variant="h5">
              {chapter.statement}
            </ChapterStatement>

            <ChapterDetail color="text.secondary">
              {chapter.detail}
            </ChapterDetail>

            {chapterIndex === 1 && (
              <PopulationGrid>
                {Array.from({ length: 24 }, (_, index) => (
                  <Candidate
                    key={index}
                    isSurvivor={index < 8}
                  />
                ))}
              </PopulationGrid>
            )}

            {chapterIndex === 3 && (
              <InheritanceDiagram color="secondary.main">
                S-048 ──┐
                <br />
                S-053 ──┘── S-061 ★
              </InheritanceDiagram>
            )}

            {chapterIndex === 6 && (
              <Typography
                color="secondary.main"
                variant="h4"
              >
                Paper equity +$1,842 · SPY position open · PO-2048 filled
              </Typography>
            )}
          </Stack>
        </Visual>

        <BottomBar
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
        >
          <ChapterNavigation
            direction="row"
            spacing={1}
          >
            {chapters.map((item, index) => (
              <Button
                key={item.label}
                size="small"
                color={
                  index === chapterIndex
                    ? 'secondary'
                    : 'primary'
                }
                onClick={() => setChapterIndex(index)}
              >
                {String(index + 1).padStart(2, '0')}
              </Button>
            ))}
          </ChapterNavigation>

          <Stack
            direction="row"
            spacing={1}
          >
            <Button
              disabled={chapterIndex === 0}
              onClick={() =>
                setChapterIndex((current) => current - 1)
              }
            >
              Previous
            </Button>

            {chapterIndex < chapters.length - 1 ? (
              <Button
                color="secondary"
                variant="contained"
                onClick={() =>
                  setChapterIndex((current) => current + 1)
                }
              >
                Next
              </Button>
            ) : (
              <Button
                component={RouterLink}
                color="secondary"
                variant="contained"
                to={routePaths.evolution}
              >
                Explore Evolution Lab
              </Button>
            )}
          </Stack>
        </BottomBar>
      </Frame>
    </DemoShell>
  );
};