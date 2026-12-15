// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { createHash } from "node:crypto";
import type { MarketBar } from "../../strategies/domain/indicators";

export const calculateDatasetFingerprint = (
  symbol: string,
  timeframe: string,
  bars: readonly MarketBar[],
): string => {
  const hash = createHash("sha256");
  hash.update(`${symbol}|${timeframe}|${bars.length}\n`);
  for (const bar of bars) {
    hash.update(
      `${bar.timestamp.toISOString()}|${bar.open}|${bar.high}|${bar.low}|${bar.close}|${bar.volume}\n`,
    );
  }
  return hash.digest("hex");
};
