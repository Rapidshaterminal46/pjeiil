export interface NumericRange {
  readonly minimum: number;
  readonly maximum: number;
}
export const strategyGeneBounds = {
  rsiPeriod: { minimum: 5, maximum: 50 },
  rsiMinimum: { minimum: 20, maximum: 70 },
  rsiMaximum: { minimum: 30, maximum: 90 },
  emaFast: { minimum: 3, maximum: 60 },
  emaSlow: { minimum: 20, maximum: 250 },
  momentumLookback: { minimum: 2, maximum: 120 },
  momentumReturnPct: { minimum: 0.1, maximum: 20 },
  breakoutLookback: { minimum: 2, maximum: 120 },
  volumeLookback: { minimum: 5, maximum: 100 },
  volumeMultiplier: { minimum: 0.5, maximum: 5 },
  atrPeriod: { minimum: 5, maximum: 50 },
  atrPct: { minimum: 0, maximum: 100 },
  targetDelta: { minimum: 0.1, maximum: 0.9 },
  minDte: { minimum: 1, maximum: 120 },
  maxDte: { minimum: 7, maximum: 365 },
  bidAskSpreadPct: { minimum: 0.5, maximum: 30 },
  maxCapitalPct: { minimum: 0.1, maximum: 10 },
  maxLossPct: { minimum: 0.1, maximum: 10 },
  stopLossPct: { minimum: 1, maximum: 80 },
  takeProfitPct: { minimum: 1, maximum: 300 },
  maxOpenPositions: { minimum: 1, maximum: 20 },
  maxHoldingDays: { minimum: 1, maximum: 90 },
  exitDte: { minimum: 0, maximum: 60 },
  atrTrailingStopMultiplier: { minimum: 0.1, maximum: 10 },
  ivRank: { minimum: 0, maximum: 100 },
} satisfies Record<string, NumericRange>;
