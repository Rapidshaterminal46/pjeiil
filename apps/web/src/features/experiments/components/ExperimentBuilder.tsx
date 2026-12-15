// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import {
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Slider,
  Stack,
  TextField,
  Typography,
  Box,
  styled,
} from '@mui/material';
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { yupResolver } from '@hookform/resolvers/yup';
import dayjs, { type Dayjs } from 'dayjs';
import type { FC } from 'react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import type {
  ExperimentFormValues,
  FitnessPreset,
  MarketSymbol,
  OptionStructure,
  ResearchRiskPreset,
} from '../interfaces';
import { evaluationBudget, evaluationMonths } from '../utils';
import { createInitialPopulation } from '../utils';
import { useCreateExperiment } from '../api';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { routePaths } from '@/router';
import type { ResearchTimeframe } from '../api/contracts';

const symbols: readonly { readonly id: MarketSymbol; readonly detail: string }[] = [
  { id: 'SPY', detail: 'S&P 500 ETF' },
  { id: 'QQQ', detail: 'Nasdaq 100 ETF' },
  { id: 'IWM', detail: 'Russell 2000 ETF' },
  { id: 'AAPL', detail: 'Apple' },
  { id: 'NVDA', detail: 'NVIDIA' },
];
const families = [
  { id: 'MOMENTUM', title: 'Momentum', detail: 'Persistent directional movement.' },
  {
    id: 'MEAN_REVERSION',
    title: 'Mean Reversion',
    detail: 'Stretched movement returning toward baseline.',
  },
  { id: 'BREAKOUT', title: 'Breakout', detail: 'Price leaving a recent range.' },
  { id: 'VOLATILITY', title: 'Volatility Expansion', detail: 'Changing volatility conditions.' },
] as const;
const structures = [
  { id: 'LONG_CALL', title: 'Long Call', detail: 'Defined-risk bullish option.' },
  { id: 'LONG_PUT', title: 'Long Put', detail: 'Defined-risk bearish option.' },
  { id: 'BULL_CALL_SPREAD', title: 'Bull Call Spread', detail: 'Defined-risk bullish structure.' },
  { id: 'BEAR_PUT_SPREAD', title: 'Bear Put Spread', detail: 'Defined-risk bearish structure.' },
] as const;
const schema: yup.ObjectSchema<ExperimentFormValues> = yup
  .object({
    name: yup
      .string()
      .min(4, 'Use at least 4 characters.')
      .max(80, 'Use 80 characters or fewer.')
      .required('Enter a name for this experiment.'),
    symbols: yup
      .array(
        yup
          .mixed<MarketSymbol>()
          .oneOf(symbols.map((symbol) => symbol.id))
          .required(),
      )
      .min(1, 'Select at least one market.')
      .max(5)
      .required(),
    evaluationStart: yup.string().required('Select a start date.'),
    evaluationEnd: yup
      .string()
      .required('Select an end date.')
      .test('after-start', 'End date must be after the start date.', function validateEnd(value) {
        return !value || !this.parent.evaluationStart || value > this.parent.evaluationStart;
      }),
    timeframe: yup
      .mixed<ResearchTimeframe>()
      .oneOf(['1Min', '5Min', '15Min', '1Hour', '1Day'])
      .required(),
    populationSize: yup.number().min(8).max(64).required(),
    generationCount: yup.number().min(2).max(30).required(),
    seed: yup.number().integer().min(1).max(999999).required(),
    strategyFamilies: yup
      .array(
        yup
          .mixed<ExperimentFormValues['strategyFamilies'][number]>()
          .oneOf(['BREAKOUT', 'MEAN_REVERSION', 'MOMENTUM', 'VOLATILITY'])
          .required(),
      )
      .min(1, 'Select at least one strategy family.')
      .required(),
    optionStructures: yup
      .array(
        yup
          .mixed<OptionStructure>()
          .oneOf(['LONG_CALL', 'LONG_PUT', 'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD'])
          .required(),
      )
      .min(1, 'Select at least one options structure.')
      .required(),
    riskPreset: yup
      .mixed<ResearchRiskPreset>()
      .oneOf(['CONSERVATIVE', 'BALANCED', 'EXPERIMENTAL'])
      .required(),
    fitnessPreset: yup
      .mixed<FitnessPreset>()
      .oneOf(['BALANCED', 'CAPITAL_PRESERVATION', 'PERFORMANCE_SEEKING'])
      .required(),
    initialCapital: yup.number().min(1).required(),
    transactionCostBps: yup.number().min(0).required(),
    slippageBps: yup.number().min(0).required(),
  })
  .required();
const Surface = styled(Box)(({ theme }) => ({
  background: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.shape.borderRadius * 1.5,
  padding: theme.spacing(3),
}));
const BuilderRoot = styled(Stack)({
  width: '100%',
});
const BuilderGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(3),
  gridTemplateColumns: 'minmax(0, 1.85fr) minmax(280px, 1fr)',
  width: '100%',
  [theme.breakpoints.down('lg')]: {
    gridTemplateColumns: '1fr',
  },
}));
const Token = styled(Button, { shouldForwardProp: (prop) => prop !== 'isSelected' })<{
  readonly isSelected: boolean;
}>(({ theme, isSelected }) => ({
  alignItems: 'flex-start',
  border: `1px solid ${isSelected ? theme.palette.secondary.main : theme.palette.divider}`,
  background: isSelected ? '#342A15' : 'transparent',
  color: theme.palette.text.primary,
  justifyContent: 'flex-start',
  minWidth: 0,
  padding: theme.spacing(1.25),
  textAlign: 'left',
}));
const BlueprintStack = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(2) }));
const MarketGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(1),
  gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
  marginTop: theme.spacing(1),
}));
const BorderedSection = styled(Box)(({ theme }) => ({
  borderBlock: `1px solid ${theme.palette.divider}`,
  paddingBlock: theme.spacing(2),
}));
const SpacedRow = styled(Stack)(({ theme }) => ({ marginTop: theme.spacing(1) }));
const SpacedText = styled(Typography)(({ theme }) => ({ marginTop: theme.spacing(1.5) }));
const PopulationDots = styled(Box)(({ theme }) => ({
  display: 'grid',
  gap: theme.spacing(0.7),
  gridTemplateColumns: 'repeat(8, 10px)',
  marginTop: theme.spacing(1),
}));
const PopulationDot = styled(Box)(({ theme }) => ({
  backgroundColor: theme.palette.secondary.main,
  borderRadius: '50%',
  height: 10,
  width: 10,
}));
const PopulationCaption = styled(Typography)(({ theme }) => ({ marginTop: theme.spacing(1) }));
const SeedField = styled(TextField)(({ theme }) => ({
  maxWidth: 170,

  '& .MuiOutlinedInput-root': {
    backgroundColor: 'transparent',
    borderRadius: 8,

    '& .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.divider,
    },

    '&:hover .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.secondary.main,
    },

    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.secondary.main,
      borderWidth: 1,
    },
  },

  '& .MuiInputLabel-root.Mui-focused': {
    color: theme.palette.secondary.main,
  },
}));
const TimeframeField = styled(TextField)(({ theme }) => ({
  marginTop: theme.spacing(1.5),
  maxWidth: 220,
}));
const ExperimentNameField = styled(TextField)(({ theme }) => ({
  '& .MuiOutlinedInput-root': {
    backgroundColor: 'transparent',
    borderRadius: 10,

    '& .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.divider,
    },

    '&:hover .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.secondary.main,
    },

    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
      borderColor: theme.palette.secondary.main,
      borderWidth: 1,
    },
  },

  '& .MuiInputLabel-root.Mui-focused': {
    color: theme.palette.secondary.main,
  },

  '& .MuiInputBase-input::placeholder': {
    color: theme.palette.text.secondary,
    opacity: 0.65,
  },

  '& input:-webkit-autofill': {
    WebkitTextFillColor: theme.palette.text.primary,
    WebkitBoxShadow: '0 0 0 1000px transparent inset',
    transition: 'background-color 9999s ease-out',
  },
}));
const BuilderForm = styled('form')({
  display: 'flex',
  flexDirection: 'column',
  height: '100%',
});
const FooterActions = styled(Stack)(({ theme }) => ({
  marginTop: 'auto',
  paddingTop: theme.spacing(3),
}));
const Steps = ['Market', 'Evolution', 'Strategy DNA', 'Risk & Evaluation', 'Review'] as const;
const defaultValues: ExperimentFormValues = {
  name: '',
  symbols: ['SPY'],
  evaluationStart: '2020-01-01',
  evaluationEnd: '2026-07-01',
  timeframe: '1Day',
  populationSize: 64,
  generationCount: 30,
  seed: 2,
  strategyFamilies: [
    'MOMENTUM',
    'BREAKOUT',
    'VOLATILITY',
    'MEAN_REVERSION',
  ],
  optionStructures: [
    'BULL_CALL_SPREAD',
    'BEAR_PUT_SPREAD',
  ],
  riskPreset: 'BALANCED',
  fitnessPreset: 'BALANCED',
  initialCapital: 100000,
  transactionCostBps: 5,
  slippageBps: 2,
};
const toggle = <T extends string>(current: T[], item: T): T[] =>
  current.includes(item) ? current.filter((value) => value !== item) : [...current, item];
const toDate = (value: string): Dayjs => dayjs(value || '2000-01-01');
const error = (message: string | undefined) =>
  message ? (
    <Typography
      color="error.main"
      variant="caption"
    >
      {message}
    </Typography>
  ) : null;

export const ExperimentBuilder: FC = () => {
  const createExperiment = useCreateExperiment();
  const navigate = useNavigate();
  const [stage, setStage] = useState(0);
  const {
    control,
    register,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ExperimentFormValues>({
    defaultValues,
    resolver: yupResolver(schema),
    mode: 'onBlur',
  });
  const values = watch();
  const months = evaluationMonths(values.evaluationStart, values.evaluationEnd);
  const survivors = Math.round(values.populationSize / 3);
  const descendants = values.populationSize - survivors;
  const fieldsByStage: readonly (readonly (keyof ExperimentFormValues)[])[] = [
    ['name', 'symbols', 'evaluationStart', 'evaluationEnd', 'timeframe'],
    ['populationSize', 'generationCount', 'seed'],
    ['strategyFamilies', 'optionStructures'],
    ['riskPreset', 'fitnessPreset', 'initialCapital', 'transactionCostBps', 'slippageBps'],
    [],
  ];
  const handleContinue = async (): Promise<void> => {
    if (await trigger(fieldsByStage[stage] ?? [])) setStage((current) => Math.min(current + 1, 4));
  };
  const handleCreate = (formValues: ExperimentFormValues): void => {
    createExperiment.mutate(
      {
        name: formValues.name.trim(),
        symbol: formValues.symbols[0] ?? 'SPY',
        populationSize: formValues.populationSize,
        generationCount: formValues.generationCount,
        seed: formValues.seed,
        initialCapital: formValues.initialCapital,
        transactionCostBps: formValues.transactionCostBps,
        slippageBps: formValues.slippageBps,
        timeframe: formValues.timeframe,
        historicalStart: `${formValues.evaluationStart}T00:00:00.000Z`,
        historicalEnd: `${formValues.evaluationEnd}T00:00:00.000Z`,
        initialPopulation: createInitialPopulation(formValues),
      },
      { onSuccess: (experiment) => navigate(`/experiments/${experiment.id}`) },
    );
  };
  const blueprint = (
    <Surface>
      <Typography
        color="secondary.main"
        variant="overline"
      >
        EXPERIMENT BLUEPRINT
      </Typography>
      <Typography variant="h2">Configured research path</Typography>
      <BlueprintStack spacing={1.25}>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            MARKET
          </Typography>
          <Typography>{values.symbols.join(' · ') || 'Select markets'}</Typography>
        </Box>
        <Typography color="secondary.main">↓</Typography>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            WINDOW
          </Typography>
          <Typography>
            {toDate(values.evaluationStart)?.format('MMM YYYY')} →{' '}
            {toDate(values.evaluationEnd)?.format('MMM YYYY')}
          </Typography>
        </Box>
        <Typography color="secondary.main">↓</Typography>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            EVOLUTION
          </Typography>
          <Typography>
            {values.populationSize} strategies · {values.generationCount} generations
          </Typography>
        </Box>
        <Typography color="secondary.main">↓</Typography>
        <Box>
          <Typography
            color="text.secondary"
            variant="caption"
          >
            SEARCH SCOPE
          </Typography>
          <Typography fontWeight={700}>
            {evaluationBudget(values.populationSize || 0, values.generationCount || 0)} candidate
            evaluations
          </Typography>
        </Box>
        <Typography color="secondary.main">↓</Typography>
        <Typography>Selection → Champion</Typography>
        <Typography
          color="text.secondary"
          variant="body2"
        >
          Local configuration preview only. No evolution or trading begins here.
        </Typography>
      </BlueprintStack>
    </Surface>
  );
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <BuilderRoot spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          spacing={2}
        >
          <Box>
            <Typography
              color="secondary.main"
              variant="overline"
            >
              NEW EXPERIMENT · DRAFT CONFIGURATION
            </Typography>
            <Typography variant="h1">Design an evolutionary research environment.</Typography>
            <Typography color="text.secondary">
              Configure the market, strategy population and evaluation constraints.
            </Typography>
          </Box>
          <Button
            component={RouterLink}
            to={routePaths.experiments}
          >
            Back to Experiments
          </Button>
        </Stack>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1}
        >
          {Steps.map((label, index) => (
            <Button
              key={label}
              onClick={() => index <= stage && setStage(index)}
              disabled={index > stage}
              variant={index === stage ? 'outlined' : 'text'}
            >
              {String(index + 1).padStart(2, '0')} {label}
              {index < stage ? ' ✓' : ''}
            </Button>
          ))}
        </Stack>
        <BuilderGrid>
          <Surface>
            <BuilderForm onSubmit={handleSubmit(handleCreate)}>
              {stage === 0 && (
                <Stack spacing={2.5}>
                  <Typography variant="h2">Choose the research universe</Typography>
                  <ExperimentNameField
                    autoComplete="off"
                    label="Experiment name"
                    placeholder="e.g. SPY Momentum Evolution"
                    {...register('name')}
                    error={Boolean(errors.name)}
                    helperText={errors.name?.message}
                  />
                  <Controller
                    control={control}
                    name="symbols"
                    render={({ field }) => (
                      <Box>
                        <Typography
                          color="text.secondary"
                          variant="overline"
                        >
                          MARKETS
                        </Typography>
                        <MarketGrid>
                          {symbols.map((symbol) => (
                            <Token
                              key={symbol.id}
                              isSelected={field.value.includes(symbol.id)}
                              onClick={() => field.onChange(toggle(field.value, symbol.id))}
                            >
                              <Box>
                                <Typography fontWeight={700}>{symbol.id}</Typography>
                                <Typography
                                  color="text.secondary"
                                  variant="caption"
                                >
                                  {symbol.detail}
                                </Typography>
                              </Box>
                            </Token>
                          ))}
                        </MarketGrid>
                        {error(errors.symbols?.message)}
                      </Box>
                    )}
                  />
                  <BorderedSection>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      EVALUATION WINDOW
                    </Typography>
                    <SpacedRow
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={1.5}
                      alignItems={{ sm: 'center' }}
                    >
                      <Controller
                        control={control}
                        name="evaluationStart"
                        render={({ field }) => (
                          <DatePicker
                            label="Start"
                            value={toDate(field.value)}
                            maxDate={toDate(values.evaluationEnd) ?? undefined}
                            onChange={(date) => field.onChange(date?.format('YYYY-MM-DD') ?? '')}
                            format="DD MMM YYYY"
                            slotProps={{
                              textField: {
                                error: Boolean(errors.evaluationStart),
                                helperText: errors.evaluationStart?.message,
                                fullWidth: true,
                              },
                            }}
                          />
                        )}
                      />
                      <Typography color="secondary.main">→</Typography>
                      <Controller
                        control={control}
                        name="evaluationEnd"
                        render={({ field }) => (
                          <DatePicker
                            label="End"
                            value={toDate(field.value)}
                            minDate={toDate(values.evaluationStart) ?? undefined}
                            onChange={(date) => field.onChange(date?.format('YYYY-MM-DD') ?? '')}
                            format="DD MMM YYYY"
                            slotProps={{
                              textField: {
                                error: Boolean(errors.evaluationEnd),
                                helperText: errors.evaluationEnd?.message,
                                fullWidth: true,
                              },
                            }}
                          />
                        )}
                      />
                    </SpacedRow>
                    <SpacedText
                      color="text.secondary"
                      variant="body2"
                    >
                      Historical research · {toDate(values.evaluationStart)?.format('MMM YYYY')} →{' '}
                      {toDate(values.evaluationEnd)?.format('MMM YYYY')} · {months} months
                    </SpacedText>
                    <Controller
                      control={control}
                      name="timeframe"
                      render={({ field }) => (
                        <TimeframeField
                          select
                          label="Bar timeframe"
                          value={field.value ?? '1Day'}
                          onChange={field.onChange}
                          error={Boolean(errors.timeframe)}
                          helperText={
                            errors.timeframe?.message ?? 'Server-owned Alpaca historical data.'
                          }
                        >
                          {(['1Min', '5Min', '15Min', '1Hour', '1Day'] as const).map(
                            (timeframe: ResearchTimeframe) => (
                              <MenuItem
                                key={timeframe}
                                value={timeframe}
                              >
                                {timeframe}
                              </MenuItem>
                            ),
                          )}
                        </TimeframeField>
                      )}
                    />
                  </BorderedSection>
                  <Typography
                    color="text.secondary"
                    variant="body2"
                  >
                    Environment · Historical research / Backtest
                  </Typography>
                </Stack>
              )}
              {stage === 1 && (
                <Stack spacing={3}>
                  <Typography variant="h2">Define the evolutionary search</Typography>
                  <Box>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      POPULATION
                    </Typography>
                    <Typography>How many strategies compete in each generation?</Typography>
                    <Controller
                      control={control}
                      name="populationSize"
                      render={({ field }) => (
                        <Slider
                          value={field.value}
                          onChange={(_, value) => field.onChange(value)}
                          min={8}
                          max={64}
                          step={8}
                          marks={[
                            { value: 8, label: '8' },
                            { value: 24, label: '24' },
                            { value: 64, label: '64' },
                          ]}
                          valueLabelDisplay="on"
                        />
                      )}
                    />
                    <PopulationDots>
                      {Array.from({ length: Math.min(values.populationSize, 32) }, (_, index) => (
                        <PopulationDot key={index} />
                      ))}
                    </PopulationDots>
                    <PopulationCaption
                      color="text.secondary"
                      variant="body2"
                    >
                      {values.populationSize} candidate strategies
                    </PopulationCaption>
                  </Box>
                  <Box>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      GENERATIONS
                    </Typography>
                    <Typography>How many evolution cycles should run?</Typography>
                    <Controller
                      control={control}
                      name="generationCount"
                      render={({ field }) => (
                        <Slider
                          value={field.value}
                          onChange={(_, value) => field.onChange(value)}
                          min={2}
                          max={30}
                          step={1}
                          marks={[
                            { value: 2, label: '02' },
                            { value: 6, label: '06' },
                            { value: 12, label: '12' },
                            { value: 20, label: '20' },
                            { value: 30, label: '30' },
                          ]}
                          valueLabelDisplay="on"
                        />
                      )}
                    />
                    <Typography
                      color="text.secondary"
                      variant="body2"
                    >
                      G01 → G02 → G03 → … → G{values.generationCount}
                    </Typography>
                  </Box>
                  <BorderedSection>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      SEARCH SCOPE
                    </Typography>
                    <Typography variant="h4">
                      {values.populationSize} strategies × {values.generationCount} generations ={' '}
                      <Box
                        component="span"
                        color="secondary.main"
                      >
                        {evaluationBudget(values.populationSize, values.generationCount)}
                      </Box>{' '}
                      candidate evaluations
                    </Typography>
                  </BorderedSection>
                  <Box>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      REPRODUCIBILITY
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                    >
                      <SeedField
                        label="Seed"
                        size="small"
                        type="text"
                        inputMode="numeric"
                        {...register('seed', {
                          setValueAs: (value) => Number(value),
                        })}
                      />

                      <Button
                        type="button"
                        size="small"
                        onClick={() =>
                          setValue(
                            'seed',
                            Math.floor(Math.random() * 999999) + 1,
                            {
                              shouldDirty: true,
                              shouldValidate: true,
                            },
                          )
                        }
                      >
                        Generate random seed
                      </Button>
                    </Stack>
                    <Typography
                      color="text.secondary"
                      variant="body2"
                    >
                      Same seed, configuration, and dataset reproduce the deterministic research path.
                    </Typography>
                  </Box>
                  <Box>
                    <Typography
                      color="text.secondary"
                      variant="overline"
                    >
                      ILLUSTRATIVE GENERATION STRUCTURE
                    </Typography>
                    <Typography>
                      {values.populationSize} candidates ↓ ~{survivors} survivors + ~{descendants}{' '}
                      descendants ↓ {values.populationSize} next-generation strategies
                    </Typography>
                    <Typography
                      color="text.secondary"
                      variant="caption"
                    >
                      Projected from current configuration; not a guaranteed selection result.
                    </Typography>
                  </Box>
                </Stack>
              )}
              {stage === 2 && (
                <Stack spacing={2}>
                  <Typography variant="h2">Choose which strategy families may evolve</Typography>
                  <Controller
                    control={control}
                    name="strategyFamilies"
                    render={({ field }) => (
                      <Box>
                        {families.map((family) => (
                          <FormControlLabel
                            key={family.id}
                            label={`${family.title} — ${family.detail}`}
                            control={
                              <Checkbox
                                checked={field.value.includes(family.id)}
                                onChange={() => field.onChange(toggle(field.value, family.id))}
                              />
                            }
                          />
                        ))}
                        {error(errors.strategyFamilies?.message)}
                      </Box>
                    )}
                  />
                  <Typography variant="h2">Allowed options structures</Typography>
                  <Controller
                    control={control}
                    name="optionStructures"
                    render={({ field }) => (
                      <Box>
                        {structures.map((structure) => (
                          <FormControlLabel
                            key={structure.id}
                            label={`${structure.title} — ${structure.detail}`}
                            control={
                              <Checkbox
                                checked={field.value.includes(structure.id)}
                                onChange={() => field.onChange(toggle(field.value, structure.id))}
                              />
                            }
                          />
                        ))}
                        {error(errors.optionStructures?.message)}
                      </Box>
                    )}
                  />
                </Stack>
              )}
              {stage === 3 && (
                <Stack spacing={2}>
                  <Typography variant="h2">Set research constraints</Typography>
                  <Controller
                    control={control}
                    name="riskPreset"
                    render={({ field }) => (
                      <TextField
                        select
                        label="Research risk preset"
                        value={field.value ?? 'BALANCED'}
                        onChange={field.onChange}
                      >
                        <MenuItem value="CONSERVATIVE">
                          Conservative · smaller allocation, stricter drawdown
                        </MenuItem>
                        <MenuItem value="BALANCED">Balanced · moderate bounded research</MenuItem>
                        <MenuItem value="EXPERIMENTAL">
                          Experimental · wider research bounds
                        </MenuItem>
                      </TextField>
                    )}
                  />
                  <Controller
                    control={control}
                    name="fitnessPreset"
                    render={({ field }) => (
                      <TextField
                        select
                        label="Fitness priority"
                        value={field.value ?? 'BALANCED'}
                        onChange={field.onChange}
                      >
                        <MenuItem value="BALANCED">Balanced fitness</MenuItem>
                        <MenuItem value="CAPITAL_PRESERVATION">Capital Preservation</MenuItem>
                        <MenuItem value="PERFORMANCE_SEEKING">Performance Seeking</MenuItem>
                      </TextField>
                    )}
                  />
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                  >
                    <TextField
                      label="Initial capital"
                      type="number"
                      {...register('initialCapital', { valueAsNumber: true })}
                    />
                    <TextField
                      label="Transaction cost (bps)"
                      type="number"
                      {...register('transactionCostBps', { valueAsNumber: true })}
                    />
                    <TextField
                      label="Slippage (bps)"
                      type="number"
                      {...register('slippageBps', { valueAsNumber: true })}
                    />
                  </Stack>
                  <Typography color="text.secondary">
                    Limits · max capital 3% · max simulated loss 0.75% · max positions 3 · standard
                    liquidity
                  </Typography>
                  <Typography color="text.secondary">
                    Evaluation plan · multiple time slices · regime checks enabled · look-ahead
                    protection required
                  </Typography>
                </Stack>
              )}
              {stage === 4 && (
                <Stack spacing={2}>
                  <Typography variant="h2">Review experiment</Typography>
                  <Typography>{values.name}</Typography>
                  <Typography>Market · {values.symbols.join(' · ')}</Typography>
                  <Typography>
                    Evaluation · {values.evaluationStart} → {values.evaluationEnd}
                  </Typography>
                  <Typography>
                    Evolution · {values.populationSize} strategies · {values.generationCount}{' '}
                    generations · Seed {values.seed}
                  </Typography>
                  <Typography>Strategy DNA · {values.strategyFamilies.join(' · ')}</Typography>
                  <Typography>
                    Options ·{' '}
                    {values.optionStructures.map((item) => item.replaceAll('_', ' ')).join(' · ')}
                  </Typography>
                  <Typography>
                    Risk · {values.riskPreset} · Fitness · {values.fitnessPreset}
                  </Typography>
                </Stack>
              )}
              <FooterActions
                direction="row"
                justifyContent="space-between"
              >
                <Button
                  disabled={stage === 0}
                  onClick={() => setStage((current) => current - 1)}
                >
                  Back
                </Button>
                {stage < 4 ? (
                  <Button
                    color="secondary"
                    variant="contained"
                    onClick={handleContinue}
                  >
                    Continue
                  </Button>
                ) : (
                  <Button
                    color="secondary"
                    variant="contained"
                    type="submit"
                    disabled={createExperiment.isPending}
                  >
                    {createExperiment.isPending ? 'Creating experiment…' : 'Create experiment'}
                  </Button>
                )}
              </FooterActions>
            </BuilderForm>
          </Surface>
          {blueprint}
        </BuilderGrid>
      </BuilderRoot>
    </LocalizationProvider>
  );
};
