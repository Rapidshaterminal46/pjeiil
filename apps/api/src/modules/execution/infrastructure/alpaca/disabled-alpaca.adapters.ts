// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { MarketBar } from "../../../strategies/domain/indicators";
import type { ApprovedOrderIntent } from "../../../risk/domain/risk-guard";
import type {
  MarketDataPort,
  RecentBarsRequest,
} from "../../application/ports/market-data.port";
import type {
  ResearchHistoricalBarsRequest,
  ResearchMarketDataPort,
} from "../../../experiments/application/ports/research-market-data.port";
import type {
  BrokerOrderReceipt,
  PaperBrokerPort,
  PaperBrokerStatus,
} from "../../domain/paper-broker";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../../domain/decision-order";
import type { AlpacaPaperReadPort } from "./alpaca-paper.adapters";
import { AlpacaIntegrationError } from "./alpaca-errors";

const disabled = (): AlpacaIntegrationError =>
  new AlpacaIntegrationError(
    "alpaca_disabled",
    "Alpaca paper integration is disabled.",
  );

export class DisabledAlpacaPaperAdapter
  implements
    PaperBrokerPort,
    AlpacaPaperReadPort,
    MarketDataPort,
    ResearchMarketDataPort
{
  public getBrokerStatus(): Promise<PaperBrokerStatus> {
    return Promise.resolve({
      provider: "alpaca_paper",
      enabled: false,
      connected: false,
      accountStatus: null,
      checkedAt: new Date(0),
    });
  }
  public getAccountSnapshot(): Promise<PaperAccountSnapshot> {
    return Promise.reject(disabled());
  }
  public getPositions(): Promise<readonly PositionSnapshot[]> {
    return Promise.reject(disabled());
  }
  public submitApprovedOrder(
    order: ApprovedOrderIntent,
  ): Promise<BrokerOrderReceipt> {
    void order;
    return Promise.reject(disabled());
  }
  public getOrderByClientOrderId(
    clientOrderId: string,
    orderIntentFingerprint: string,
  ): Promise<BrokerOrderReceipt | null> {
    void clientOrderId;
    void orderIntentFingerprint;
    return Promise.reject(disabled());
  }
  public getLatestBar(symbol: string): Promise<MarketBar> {
    void symbol;
    return Promise.reject(disabled());
  }
  public getRecentBars(
    request: RecentBarsRequest,
  ): Promise<readonly MarketBar[]> {
    void request;
    return Promise.reject(disabled());
  }
  public getHistoricalBars(
    request: ResearchHistoricalBarsRequest,
  ): Promise<readonly MarketBar[]> {
    void request;
    return Promise.reject(disabled());
  }
}
