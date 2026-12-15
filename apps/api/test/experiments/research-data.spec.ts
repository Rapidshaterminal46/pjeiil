// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import type { MarketBar } from "../../src/modules/strategies/domain/indicators";
import {
  canonicalizeResearchBars,
  InsufficientHistoricalDataError,
  InvalidHistoricalDataError,
} from "../../src/modules/experiments/application/research-data";

const bars = (count: number): MarketBar[] =>
  Array.from({ length: count }, (_, index) => ({
    timestamp: new Date(Date.UTC(2024, 0, index + 1)),
    open: 100 + index,
    high: 102 + index,
    low: 99 + index,
    close: 101 + index,
    volume: 1000 + index,
  }));

describe("server-owned research data canonicalization", () => {
  it("sorts bars chronologically before the deterministic pipeline", () => {
    const ordered = bars(100);
    const result = canonicalizeResearchBars([
      ordered[2]!,
      ordered[0]!,
      ...ordered.slice(1, 2),
      ...ordered.slice(3),
    ]);
    expect(result[0]?.timestamp).toEqual(ordered[0]?.timestamp);
    expect(result.at(-1)?.timestamp).toEqual(ordered.at(-1)?.timestamp);
  });

  it("rejects duplicate timestamps", () => {
    const ordered = bars(100);
    expect(() => canonicalizeResearchBars([...ordered, ordered[0]!])).toThrow(
      InvalidHistoricalDataError,
    );
  });

  it("rejects invalid OHLC values", () => {
    const ordered = bars(100);
    ordered[10] = { ...ordered[10]!, high: 1, low: 200 };
    expect(() => canonicalizeResearchBars(ordered)).toThrow(
      InvalidHistoricalDataError,
    );
  });

  it("rejects datasets below the research warmup requirement", () => {
    expect(() => canonicalizeResearchBars(bars(99))).toThrow(
      InsufficientHistoricalDataError,
    );
  });
});
