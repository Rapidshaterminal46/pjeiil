// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
export interface MarketBar {
  readonly timestamp: Date;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume: number;
}
const isValidBar = (bar: MarketBar): boolean =>
  [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite) &&
  bar.high >= bar.low &&
  bar.high >= bar.open &&
  bar.high >= bar.close &&
  bar.low <= bar.open &&
  bar.low <= bar.close &&
  bar.volume >= 0;
const validPeriod = (period: number): boolean =>
  Number.isInteger(period) && period > 0;
const recent = (
  bars: readonly MarketBar[],
  period: number,
): readonly MarketBar[] | undefined =>
  validPeriod(period) && bars.length >= period && bars.every(isValidBar)
    ? bars.slice(-period)
    : undefined;
export const simpleMovingAverage = (
  values: readonly number[],
  period: number,
): number | undefined => {
  if (
    !validPeriod(period) ||
    values.length < period ||
    !values.every(Number.isFinite)
  )
    return undefined;
  const sample = values.slice(-period);
  return sample.reduce((sum, value) => sum + value, 0) / period;
};
export const exponentialMovingAverage = (
  values: readonly number[],
  period: number,
): number | undefined => {
  if (
    !validPeriod(period) ||
    values.length < period ||
    !values.every(Number.isFinite)
  )
    return undefined;
  const alpha = 2 / (period + 1);
  let result =
    values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  for (const value of values.slice(period))
    result = alpha * value + (1 - alpha) * result;
  return Number.isFinite(result) ? result : undefined;
};
export const relativeStrengthIndex = (
  values: readonly number[],
  period: number,
): number | undefined => {
  if (
    !validPeriod(period) ||
    values.length < period + 1 ||
    !values.every(Number.isFinite)
  )
    return undefined;
  const changes = values
    .slice(-(period + 1))
    .map((value, index, sample) =>
      index === 0 ? 0 : value - (sample[index - 1] ?? value),
    )
    .slice(1);
  const gains = changes.map((change) => Math.max(change, 0));
  const losses = changes.map((change) => Math.max(-change, 0));
  const averageGain = gains.reduce((sum, value) => sum + value, 0) / period;
  const averageLoss = losses.reduce((sum, value) => sum + value, 0) / period;
  if (averageLoss === 0) return averageGain === 0 ? 50 : 100;
  const result = 100 - 100 / (1 + averageGain / averageLoss);
  return Number.isFinite(result) ? result : undefined;
};
export const averageTrueRange = (
  bars: readonly MarketBar[],
  period: number,
): number | undefined => {
  const sample = recent(bars, period + 1);
  if (sample === undefined) return undefined;
  const ranges = sample.slice(1).map((bar, index) => {
    const previousClose = sample[index]?.close;
    if (previousClose === undefined) return Number.NaN;
    return Math.max(
      bar.high - bar.low,
      Math.abs(bar.high - previousClose),
      Math.abs(bar.low - previousClose),
    );
  });
  const result = ranges.reduce((sum, value) => sum + value, 0) / period;
  return Number.isFinite(result) ? result : undefined;
};
export const percentageReturn = (
  bars: readonly MarketBar[],
  lookback: number,
): number | undefined => {
  if (
    !validPeriod(lookback) ||
    bars.length < lookback + 1 ||
    !bars.every(isValidBar)
  )
    return undefined;
  const start = bars.at(-(lookback + 1));
  const end = bars.at(-1);
  if (start === undefined || end === undefined || start.close === 0)
    return undefined;
  const result = end.close / start.close - 1;
  return Number.isFinite(result) ? result : undefined;
};
export const rollingHighestHigh = (
  bars: readonly MarketBar[],
  period: number,
): number | undefined => {
  const sample = recent(bars, period);
  return sample === undefined
    ? undefined
    : Math.max(...sample.map((bar) => bar.high));
};
export const rollingLowestLow = (
  bars: readonly MarketBar[],
  period: number,
): number | undefined => {
  const sample = recent(bars, period);
  return sample === undefined
    ? undefined
    : Math.min(...sample.map((bar) => bar.low));
};
export const averageVolume = (
  bars: readonly MarketBar[],
  period: number,
): number | undefined => {
  const sample = recent(bars, period);
  return sample === undefined
    ? undefined
    : sample.reduce((sum, bar) => sum + bar.volume, 0) / period;
};
