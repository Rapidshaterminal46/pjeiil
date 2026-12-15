// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { MarketBar } from "../../../strategies/domain/indicators";

export interface RecentBarsRequest {
  readonly symbol: string;
  readonly timeframe: "1Min" | "5Min" | "15Min" | "1Hour" | "1Day";
  readonly start: Date;
  readonly end: Date;
  readonly limit: number;
}

export interface MarketDataPort {
  getLatestBar(symbol: string): Promise<MarketBar>;
  getRecentBars(request: RecentBarsRequest): Promise<readonly MarketBar[]>;
}
