import type { MarketBar } from "../../../strategies/domain/indicators";
import type { ResearchTimeframe } from "../../domain/experiment";

export interface ResearchHistoricalBarsRequest {
  readonly symbol: string;
  readonly timeframe: ResearchTimeframe;
  readonly start: Date;
  readonly end: Date;
  readonly limit: number;
}

export interface ResearchMarketDataPort {
  getHistoricalBars(
    request: ResearchHistoricalBarsRequest,
  ): Promise<readonly MarketBar[]>;
}
