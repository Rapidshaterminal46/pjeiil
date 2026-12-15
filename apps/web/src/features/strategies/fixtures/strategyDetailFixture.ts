// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { evolutionLabFixture } from '@/features/evolution/fixtures/evolutionLabFixture';
import type { EvolutionStrategy } from '@/features/evolution/interfaces';
import type { StrategyDetail } from '../interfaces';

const getCanonicalStrategy = (strategyId: string): EvolutionStrategy => {
  const strategy = evolutionLabFixture.strategies.find((candidate) => candidate.id === strategyId);
  if (!strategy) throw new Error(`Missing canonical fixture strategy: ${strategyId}`);
  return strategy;
};
const genome = [
  {
    title: 'THESIS',
    parameters: [
      { label: 'Family', value: 'Momentum' },
      { label: 'Direction', value: 'Bullish' },
    ],
  },
  {
    title: 'ENTRY',
    parameters: [
      { label: 'RSI minimum', value: '58' },
      { label: 'Fast / slow average', value: '20 / 50 days' },
      { label: 'Minimum volume', value: '1.2x average' },
    ],
  },
  {
    title: 'OPTIONS',
    parameters: [
      { label: 'Structure', value: 'Defined-risk iron condor' },
      { label: 'DTE', value: '21–35 days' },
      { label: 'Target long delta', value: '0.60' },
    ],
  },
  {
    title: 'RISK',
    parameters: [
      { label: 'Max capital allocation', value: '3%' },
      { label: 'Stop loss', value: '20%' },
      { label: 'Take profit', value: '35%' },
      { label: 'Max open positions', value: '2' },
    ],
  },
  {
    title: 'EXIT',
    parameters: [
      { label: 'Max holding period', value: '12 days' },
      { label: 'Exit DTE', value: '7 days' },
      { label: 'Close before expiry', value: 'Yes' },
    ],
  },
] as const;
const fitness = [
  { label: 'Return contribution', score: 0.88 },
  { label: 'Drawdown control', score: 0.91 },
  { label: 'Consistency', score: 0.82 },
  { label: 'Robustness', score: 0.87 },
  { label: 'Expectancy', score: 0.79 },
] as const;
const regimes = [
  { regime: 'Bull trend', returnPct: 14.2, assessment: 'Stable' },
  { regime: 'Sideways', returnPct: 4.1, assessment: 'Stable' },
  { regime: 'High volatility', returnPct: -1.2, assessment: 'Acceptable' },
] as const;
const trades = [
  {
    date: '2026-06-14',
    underlying: 'SPY',
    structure: 'Iron condor',
    resultPct: 3.4,
    exitReason: 'Target reached',
  },
  {
    date: '2026-06-08',
    underlying: 'QQQ',
    structure: 'Iron condor',
    resultPct: 2.1,
    exitReason: 'Time exit',
  },
  {
    date: '2026-05-29',
    underlying: 'IWM',
    structure: 'Iron condor',
    resultPct: -1.6,
    exitReason: 'Risk stop',
  },
  {
    date: '2026-05-21',
    underlying: 'SPY',
    structure: 'Iron condor',
    resultPct: 4.2,
    exitReason: 'Target reached',
  },
] as const;
const makeDetail = (
  strategyId: string,
  thesis: string,
  direction: string,
  regime: string,
  children: readonly string[],
  first: readonly string[],
  second: readonly string[],
  changes: StrategyDetail['mutations'],
): StrategyDetail => ({
  strategy: getCanonicalStrategy(strategyId),
  direction,
  preferredRegime: regime,
  universe: ['SPY', 'QQQ', 'IWM'],
  thesis,
  genome,
  winRate: strategyId === 'S-074' ? 0 : 64,
  profitFactor: strategyId === 'S-074' ? 0 : 1.74,
  tradeCount: strategyId === 'S-074' ? 0 : 38,
  regimeStability: strategyId === 'S-074' ? 'Not evaluated' : 'Stable across 3 regimes',
  fitnessComponents: fitness,
  regimes: strategyId === 'S-074' ? [] : regimes,
  inheritedFromFirstParent: first,
  inheritedFromSecondParent: second,
  mutations: changes,
  childIds: children,
  trades: strategyId === 'S-074' ? [] : trades,
});
const strategyDetails: readonly StrategyDetail[] = [
  makeDetail(
    'S-061',
    'Designed to participate in sustained bullish momentum while limiting downside through a defined-risk options structure.',
    'Bullish',
    'Bull trend / moderate volatility',
    ['S-074'],
    ['Momentum thesis', 'Defined-risk structure'],
    ['Volatility filter', 'Exit policy'],
    [
      { label: 'Max capital', before: '5%', after: '3%' },
      { label: 'DTE window', before: '14–21 days', after: '21–35 days' },
      { label: 'Target delta', before: '0.55', after: '0.60' },
    ],
  ),
  makeDetail(
    'S-048',
    'Captures confirmed range breaks with bounded options risk.',
    'Bullish',
    'Breakout / moderate volatility',
    ['S-061'],
    ['Momentum thesis'],
    [],
    [],
  ),
  makeDetail(
    'S-053',
    'Uses a volatility filter to keep defined-risk premium positions selective.',
    'Neutral',
    'Moderate volatility',
    ['S-061'],
    ['Volatility filter'],
    [],
    [],
  ),
  makeDetail(
    'S-067',
    'Uses a volatility gate to adapt a defined-risk credit spread to changing market conditions.',
    'Neutral',
    'Moderate to elevated volatility',
    ['S-074'],
    ['Volatility filter'],
    ['Efficient exit policy'],
    [{ label: 'DTE window', before: '14–21 days', after: '21–35 days' }],
  ),
  makeDetail(
    'S-074',
    'A new descendant combining momentum participation with a volatility gate.',
    'Bullish',
    'Pending Generation 07 evaluation',
    [],
    ['Momentum thesis', 'Defined-risk structure'],
    ['Volatility filter', 'Exit policy'],
    [{ label: 'Max capital', before: '3%', after: '3%' }],
  ),
];
export const findStrategyDetail = (strategyId: string): StrategyDetail | undefined =>
  strategyDetails.find((detail) => detail.strategy.id === strategyId);
