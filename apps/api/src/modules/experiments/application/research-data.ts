// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { MarketBar } from "../../strategies/domain/indicators";

export const MINIMUM_RESEARCH_BARS = 100;

export class ResearchDataUnavailableError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "ResearchDataUnavailableError";
  }
}

export class InvalidHistoricalDataError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidHistoricalDataError";
  }
}

export class InsufficientHistoricalDataError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InsufficientHistoricalDataError";
  }
}

const isValidBar = (bar: MarketBar): boolean =>
  Number.isFinite(bar.timestamp.getTime()) &&
  [bar.open, bar.high, bar.low, bar.close, bar.volume].every(Number.isFinite) &&
  bar.open > 0 &&
  bar.high > 0 &&
  bar.low > 0 &&
  bar.close > 0 &&
  bar.volume >= 0 &&
  bar.high >= Math.max(bar.open, bar.close, bar.low) &&
  bar.low <= Math.min(bar.open, bar.close, bar.high);

export const canonicalizeResearchBars = (
  bars: readonly MarketBar[],
): readonly MarketBar[] => {
  const ordered = [...bars].sort(
    (left, right) => left.timestamp.getTime() - right.timestamp.getTime(),
  );
  for (const bar of ordered)
    if (!isValidBar(bar))
      throw new InvalidHistoricalDataError(
        "Historical market data is invalid.",
      );
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const current = ordered[index];
    if (previous === undefined || current === undefined) continue;
    if (previous.timestamp.getTime() === current.timestamp.getTime())
      throw new InvalidHistoricalDataError(
        "Historical market data contains duplicate timestamps.",
      );
  }
  if (ordered.length < MINIMUM_RESEARCH_BARS)
    throw new InsufficientHistoricalDataError(
      `Historical research requires at least ${MINIMUM_RESEARCH_BARS} bars.`,
    );
  return ordered;
};
