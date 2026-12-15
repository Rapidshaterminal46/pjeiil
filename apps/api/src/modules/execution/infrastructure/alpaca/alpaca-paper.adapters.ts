// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { z } from "zod";
import type { AlpacaEnvironment } from "../../../../config/environment";
import { ALPACA_PAPER_TRADING_BASE_URL } from "../../../../config/environment";
import type { MarketBar } from "../../../strategies/domain/indicators";
import type { ApprovedOrderIntent } from "../../../risk/domain/risk-guard";
import { calculateOrderIntentFingerprint } from "../../../risk/domain/order-intent";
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
  BrokerOrderReceiptStatus,
  PaperBrokerActivity,
  PaperBrokerFill,
  PaperBrokerOrder,
  PaperBrokerPort,
  PaperBrokerStatus,
} from "../../domain/paper-broker";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../../domain/decision-order";
import { AlpacaIntegrationError } from "./alpaca-errors";
import type {
  AlpacaHttpTransport,
  AlpacaTransportResponse,
} from "./alpaca-http.transport";

const decimalString = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed);
  });
const parseDecimal = (value: string, field: string): number => {
  const result = decimalString.safeParse(value);
  if (!result.success)
    throw new AlpacaIntegrationError(
      "alpaca_malformed_response",
      `Alpaca returned an invalid ${field}.`,
    );
  return Number(result.data);
};

const accountSchema = z
  .object({
    status: z.string().min(1),
    equity: decimalString,
    last_equity: decimalString,
    buying_power: decimalString,
  })
  .passthrough();
const positionSchema = z
  .object({
    symbol: z.string().regex(/^[A-Z]{1,10}$/),
    asset_class: z.string(),
    side: z.string(),
    qty: decimalString,
    market_value: decimalString,
    avg_entry_price: decimalString,
    current_price: decimalString.optional(),
    unrealized_pl: decimalString.optional(),
    unrealized_plpc: decimalString.optional(),
  })
  .passthrough();
const assetSchema = z
  .object({
    symbol: z.string().regex(/^[A-Z]{1,10}$/),
    class: z.string(),
    status: z.string(),
    tradable: z.boolean(),
  })
  .passthrough();
const orderSchema = z
  .object({
    id: z.string().min(1),
    client_order_id: z.string().min(1).max(128),
    status: z.string().min(1),
    submitted_at: z.string().datetime({ offset: true }),
    symbol: z.string(),
    asset_class: z.string(),
  })
  .passthrough();
const activityOrderSchema = orderSchema
  .extend({
    qty: decimalString,
    filled_qty: decimalString,
    filled_avg_price: decimalString.nullable().optional(),
    side: z.enum(["buy", "sell"]),
    type: z.string().min(1),
    time_in_force: z.string().min(1),
    filled_at: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .passthrough();

const fillActivitySchema = z
  .object({
    activity_type: z.literal("FILL"),
    id: z.string().min(1),
    order_id: z.string().min(1),
    symbol: z.string().regex(/^[A-Z]{1,10}$/),
    side: z.enum(["buy", "sell"]),
    qty: decimalString,
    cum_qty: decimalString,
    leaves_qty: decimalString,
    price: decimalString,
    transaction_time: z.string().datetime({ offset: true }),
  })
  .passthrough();
const barSchema = z.object({
  t: z.string().datetime({ offset: true }),
  o: z.number().finite().positive(),
  h: z.number().finite().positive(),
  l: z.number().finite().positive(),
  c: z.number().finite().positive(),
  v: z.number().finite().nonnegative(),
});
const latestBarSchema = z.object({ bar: barSchema, symbol: z.string() });
const barsPageSchema = z.object({
  bars: z.array(barSchema),
  symbol: z.string(),
  next_page_token: z.string().nullable().optional(),
});

const malformed = (subject: string): AlpacaIntegrationError =>
  new AlpacaIntegrationError(
    "alpaca_malformed_response",
    `Alpaca returned malformed ${subject}.`,
  );

export const mapAlpacaOrderStatus = (
  status: string,
): BrokerOrderReceiptStatus => {
  if (status === "filled") return "filled";
  if (status === "partially_filled") return "partially_filled";
  if (status === "canceled") return "cancelled";
  if (status === "rejected") return "rejected";
  if (status === "expired") return "expired";
  if (
    status === "accepted" ||
    status === "new" ||
    status === "pending_new" ||
    status === "accepted_for_bidding"
  )
    return "accepted";
  if (
    status === "pending_cancel" ||
    status === "pending_replace" ||
    status === "done_for_day" ||
    status === "replaced" ||
    status === "stopped" ||
    status === "suspended" ||
    status === "calculated"
  )
    return "pending";
  throw malformed("order status");
};

export const createAlpacaClientOrderId = (fingerprint: string): string => {
  if (!/^[a-f0-9]{64}$/.test(fingerprint))
    throw new AlpacaIntegrationError(
      "alpaca_invalid_request",
      "The SPECIES order fingerprint is invalid.",
    );
  return `species-${fingerprint.slice(0, 56)}`;
};

const mapPosition = (value: unknown): PositionSnapshot => {
  const parsed = positionSchema.safeParse(value);

  if (!parsed.success) {
    throw malformed("position evidence");
  }

  const quantity = parseDecimal(parsed.data.qty, "position quantity");

  const marketValue = parseDecimal(
    parsed.data.market_value,
    "position market value",
  );

  const averageEntryPrice = parseDecimal(
    parsed.data.avg_entry_price,
    "average entry price",
  );

  const currentPrice =
    parsed.data.current_price === undefined
      ? undefined
      : parseDecimal(parsed.data.current_price, "current price");

  const unrealizedPnl =
    parsed.data.unrealized_pl === undefined
      ? undefined
      : parseDecimal(parsed.data.unrealized_pl, "unrealized pnl");

  const unrealizedPnlPct =
    parsed.data.unrealized_plpc === undefined
      ? undefined
      : parseDecimal(parsed.data.unrealized_plpc, "unrealized pnl percentage");

  if (
    parsed.data.asset_class !== "us_equity" ||
    parsed.data.side !== "long" ||
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    marketValue < 0 ||
    averageEntryPrice <= 0 ||
    (currentPrice !== undefined && currentPrice <= 0)
  ) {
    throw new AlpacaIntegrationError(
      "alpaca_malformed_response",
      "SPECIES V1 supports long, integer-share US equity positions only.",
    );
  }

  return {
    symbol: parsed.data.symbol,
    quantity,
    marketValue,
    averageEntryPrice,
    ...(currentPrice === undefined ? {} : { currentPrice }),
    ...(unrealizedPnl === undefined ? {} : { unrealizedPnl }),
    ...(unrealizedPnlPct === undefined ? {} : { unrealizedPnlPct }),
  };
};

const mapBar = (value: z.infer<typeof barSchema>): MarketBar => {
  if (
    value.h < Math.max(value.o, value.c, value.l) ||
    value.l > Math.min(value.o, value.c, value.h)
  )
    throw malformed("market bar");
  return {
    timestamp: new Date(value.t),
    open: value.o,
    high: value.h,
    low: value.l,
    close: value.c,
    volume: value.v,
  };
};

const mapReceipt = (
  response: AlpacaTransportResponse,
  fingerprint: string,
): BrokerOrderReceipt => {
  const parsed = orderSchema.safeParse(response.body);
  if (!parsed.success || parsed.data.asset_class !== "us_equity")
    throw malformed("order response");
  return {
    brokerOrderId: parsed.data.id,
    broker: "alpaca_paper",
    clientOrderId: parsed.data.client_order_id,
    status: mapAlpacaOrderStatus(parsed.data.status),
    submittedAt: new Date(parsed.data.submitted_at),
    orderIntentFingerprint: fingerprint,
    requestId: response.requestId,
  };
};

const mapActivityOrder = (value: unknown): PaperBrokerOrder => {
  const parsed = activityOrderSchema.safeParse(value);

  if (!parsed.success || parsed.data.asset_class !== "us_equity") {
    throw malformed("paper activity order");
  }

  const quantity = parseDecimal(parsed.data.qty, "order quantity");

  const filledQuantity = parseDecimal(
    parsed.data.filled_qty,
    "filled quantity",
  );

  const averageFillPrice =
    parsed.data.filled_avg_price === undefined ||
    parsed.data.filled_avg_price === null
      ? null
      : parseDecimal(parsed.data.filled_avg_price, "average fill price");

  if (quantity <= 0 || filledQuantity < 0 || filledQuantity > quantity) {
    throw malformed("paper activity quantity");
  }

  return {
    brokerOrderId: parsed.data.id,
    clientOrderId: parsed.data.client_order_id,
    symbol: parsed.data.symbol,
    side: parsed.data.side,
    quantity,
    filledQuantity,
    orderType: parsed.data.type,
    timeInForce: parsed.data.time_in_force,
    status: mapAlpacaOrderStatus(parsed.data.status),
    submittedAt: new Date(parsed.data.submitted_at),
    filledAt:
      parsed.data.filled_at === undefined || parsed.data.filled_at === null
        ? null
        : new Date(parsed.data.filled_at),
    averageFillPrice,
  };
};

const mapFillActivity = (value: unknown): PaperBrokerFill => {
  const parsed = fillActivitySchema.safeParse(value);

  if (!parsed.success) {
    throw malformed("paper fill activity");
  }

  return {
    activityId: parsed.data.id,
    brokerOrderId: parsed.data.order_id,
    symbol: parsed.data.symbol,
    side: parsed.data.side,
    quantity: parseDecimal(parsed.data.qty, "fill quantity"),
    cumulativeQuantity: parseDecimal(
      parsed.data.cum_qty,
      "cumulative fill quantity",
    ),
    remainingQuantity: parseDecimal(
      parsed.data.leaves_qty,
      "remaining fill quantity",
    ),
    price: parseDecimal(parsed.data.price, "fill price"),
    transactionTime: new Date(parsed.data.transaction_time),
  };
};

export interface AlpacaPaperReadPort {
  getBrokerStatus(): Promise<PaperBrokerStatus>;

  getOrderByClientOrderId(
    clientOrderId: string,
    orderIntentFingerprint: string,
  ): Promise<BrokerOrderReceipt | null>;

  getActivity?(): Promise<PaperBrokerActivity>;
}

export class AlpacaPaperBrokerAdapter
  implements PaperBrokerPort, AlpacaPaperReadPort
{
  private readonly receipts = new Map<string, BrokerOrderReceipt>();

  public constructor(
    private readonly config: AlpacaEnvironment,
    private readonly transport: AlpacaHttpTransport,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private async accountResponse(): Promise<z.infer<typeof accountSchema>> {
    const response = await this.transport.request({
      base: "trading",
      path: "/v2/account",
      method: "GET",
    });
    const parsed = accountSchema.safeParse(response.body);
    if (!parsed.success) throw malformed("account evidence");
    return parsed.data;
  }

  public async getAccountSnapshot(): Promise<PaperAccountSnapshot> {
    const [account, positions] = await Promise.all([
      this.accountResponse(),
      this.getPositions(),
    ]);
    const equity = parseDecimal(account.equity, "account equity");
    const lastEquity = parseDecimal(account.last_equity, "last equity");
    const buyingPower = parseDecimal(account.buying_power, "buying power");
    if (equity <= 0 || lastEquity < 0 || buyingPower < 0)
      throw malformed("account financial evidence");
    return {
      accountMode: "paper",
      equity,
      buyingPower,
      currentDailyPnl: equity - lastEquity,
      totalExposure: positions.reduce(
        (total, position) => total + position.marketValue,
        0,
      ),
      openPositionCount: positions.length,
      timestamp: new Date(this.now()),
    };
  }

  public async getPositions(): Promise<readonly PositionSnapshot[]> {
    const response = await this.transport.request({
      base: "trading",
      path: "/v2/positions",
      method: "GET",
    });
    if (!Array.isArray(response.body)) throw malformed("positions response");
    return response.body.map(mapPosition);
  }

  public async getBrokerStatus(): Promise<PaperBrokerStatus> {
    const account = await this.accountResponse();
    return {
      provider: "alpaca_paper",
      enabled: true,
      connected: true,
      accountStatus: account.status,
      checkedAt: new Date(this.now()),
    };
  }

  public async getActivity(): Promise<PaperBrokerActivity> {
    const [ordersResponse, fillsResponse] = await Promise.all([
      this.transport.request({
        base: "trading",
        path: "/v2/orders?status=all&limit=100&direction=desc&nested=false",
        method: "GET",
      }),
      this.transport.request({
        base: "trading",
        path: "/v2/account/activities/FILL?direction=desc&page_size=100",
        method: "GET",
      }),
    ]);

    if (!Array.isArray(ordersResponse.body)) {
      throw malformed("paper order activity");
    }

    if (!Array.isArray(fillsResponse.body)) {
      throw malformed("paper fill activity");
    }

    const orders = ordersResponse.body.flatMap(
      (value): readonly PaperBrokerOrder[] => {
        const identity = orderSchema.safeParse(value);

        if (!identity.success) {
          return [];
        }

        if (
          identity.data.asset_class !== "us_equity" ||
          !identity.data.client_order_id.startsWith("species-")
        ) {
          return [];
        }

        return [mapActivityOrder(value)];
      },
    );

    const speciesOrderIds = new Set(orders.map((order) => order.brokerOrderId));

    const fills = fillsResponse.body.flatMap(
      (value): readonly PaperBrokerFill[] => {
        const parsed = fillActivitySchema.safeParse(value);

        if (!parsed.success) {
          return [];
        }

        if (!speciesOrderIds.has(parsed.data.order_id)) {
          return [];
        }

        return [mapFillActivity(value)];
      },
    );

    return {
      orders,
      fills,
      observedAt: new Date(this.now()),
    };
  }

  public async getOrderByClientOrderId(
    clientOrderId: string,
    orderIntentFingerprint: string,
  ): Promise<BrokerOrderReceipt | null> {
    try {
      const response = await this.transport.request({
        base: "trading",
        path: `/v2/orders:by_client_order_id?client_order_id=${encodeURIComponent(clientOrderId)}`,
        method: "GET",
      });
      const parsed = orderSchema.safeParse(response.body);
      if (!parsed.success) throw malformed("order response");
      return mapReceipt(response, orderIntentFingerprint);
    } catch (error: unknown) {
      if (error instanceof AlpacaIntegrationError && error.httpStatus === 404)
        return null;
      throw error;
    }
  }

  public async submitApprovedOrder(
    approved: ApprovedOrderIntent,
  ): Promise<BrokerOrderReceipt> {
    if (this.config.tradingBaseUrl !== ALPACA_PAPER_TRADING_BASE_URL)
      throw new AlpacaIntegrationError(
        "alpaca_forbidden",
        "Alpaca order submission is restricted to the canonical PAPER host.",
      );
    const fingerprint = approved.orderIntentFingerprint;
    const cached = this.receipts.get(fingerprint);
    if (cached !== undefined) return cached;
    const intent = approved.orderIntent;
    if (
      approved.kind !== "approved_order_intent" ||
      calculateOrderIntentFingerprint(intent) !== fingerprint ||
      intent.accountMode !== "paper" ||
      intent.timeInForce !== "day" ||
      !Number.isInteger(intent.quantity) ||
      intent.quantity <= 0 ||
      (intent.orderType === "limit" && intent.limitPrice === undefined)
    )
      throw new AlpacaIntegrationError(
        "alpaca_invalid_request",
        "Only a canonical paper ApprovedOrderIntent can be submitted.",
      );
    const clientOrderId = createAlpacaClientOrderId(fingerprint);
    const existingResponse = await this.findExistingOrder(clientOrderId);
    if (existingResponse !== null) {
      const existing = mapReceipt(existingResponse, fingerprint);
      this.receipts.set(fingerprint, existing);
      return existing;
    }
    const assetResponse = await this.transport.request({
      base: "trading",
      path: `/v2/assets/${encodeURIComponent(intent.symbol)}`,
      method: "GET",
    });
    const asset = assetSchema.safeParse(assetResponse.body);
    if (
      !asset.success ||
      asset.data.symbol !== intent.symbol ||
      asset.data.class !== "us_equity" ||
      asset.data.status !== "active" ||
      !asset.data.tradable
    )
      throw new AlpacaIntegrationError(
        "alpaca_invalid_request",
        "The target US equity is not active and tradable.",
      );
    const response = await this.transport.request({
      base: "trading",
      path: "/v2/orders",
      method: "POST",
      body: {
        symbol: intent.symbol,
        qty: String(intent.quantity),
        side: intent.side,
        type: intent.orderType,
        time_in_force: intent.timeInForce,
        client_order_id: clientOrderId,
        extended_hours: false,
        ...(intent.orderType === "limit"
          ? { limit_price: String(intent.limitPrice) }
          : {}),
      },
    });
    const receipt = mapReceipt(response, fingerprint);
    this.receipts.set(fingerprint, receipt);
    return receipt;
  }

  private async findExistingOrder(
    clientOrderId: string,
  ): Promise<AlpacaTransportResponse | null> {
    try {
      return await this.transport.request({
        base: "trading",
        path: `/v2/orders:by_client_order_id?client_order_id=${encodeURIComponent(clientOrderId)}`,
        method: "GET",
      });
    } catch (error: unknown) {
      if (error instanceof AlpacaIntegrationError && error.httpStatus === 404)
        return null;
      throw error;
    }
  }
}

export class AlpacaMarketDataAdapter
  implements MarketDataPort, ResearchMarketDataPort
{
  public constructor(
    private readonly config: AlpacaEnvironment,
    private readonly transport: AlpacaHttpTransport,
  ) {}

  public async getLatestBar(symbol: string): Promise<MarketBar> {
    const response = await this.transport.request({
      base: "data",
      path: `/v2/stocks/${encodeURIComponent(symbol)}/bars/latest?feed=${this.config.dataFeed}`,
      method: "GET",
    });
    const parsed = latestBarSchema.safeParse(response.body);
    if (!parsed.success || parsed.data.symbol !== symbol)
      throw new AlpacaIntegrationError(
        "alpaca_market_data_unavailable",
        "Alpaca latest market bar is unavailable.",
      );
    return mapBar(parsed.data.bar);
  }

  public async getRecentBars(
    request: RecentBarsRequest,
  ): Promise<readonly MarketBar[]> {
    if (
      !/^[A-Z]{1,10}$/.test(request.symbol) ||
      !Number.isInteger(request.limit) ||
      request.limit < 1 ||
      request.limit > 10_000 ||
      !Number.isFinite(request.start.getTime()) ||
      !Number.isFinite(request.end.getTime()) ||
      request.start.getTime() > request.end.getTime()
    )
      throw new AlpacaIntegrationError(
        "alpaca_invalid_request",
        "The bounded market-bars request is invalid.",
      );
    const bars: MarketBar[] = [];
    let pageToken: string | null = null;
    const maximumPages = 5;
    for (
      let page = 0;
      page < maximumPages && bars.length < request.limit;
      page += 1
    ) {
      const params = new URLSearchParams({
        timeframe: request.timeframe,
        start: request.start.toISOString(),
        end: request.end.toISOString(),
        limit: String(Math.min(10_000, request.limit - bars.length)),
        adjustment: "raw",
        feed: this.config.dataFeed,
        sort: "asc",
      });
      if (pageToken !== null) params.set("page_token", pageToken);
      const response = await this.transport.request({
        base: "data",
        path: `/v2/stocks/${encodeURIComponent(request.symbol)}/bars?${params.toString()}`,
        method: "GET",
      });
      const parsed = barsPageSchema.safeParse(response.body);
      if (!parsed.success || parsed.data.symbol !== request.symbol)
        throw new AlpacaIntegrationError(
          "alpaca_market_data_unavailable",
          "Alpaca historical market bars are unavailable.",
        );
      bars.push(...parsed.data.bars.map(mapBar));
      pageToken = parsed.data.next_page_token ?? null;
      if (pageToken === null) break;
    }
    for (let index = 1; index < bars.length; index += 1) {
      const previous = bars.at(index - 1);
      const current = bars.at(index);
      if (
        previous === undefined ||
        current === undefined ||
        previous.timestamp.getTime() >= current.timestamp.getTime()
      )
        throw malformed("chronological market bars");
    }
    return bars.slice(0, request.limit);
  }

  public getHistoricalBars(
    request: ResearchHistoricalBarsRequest,
  ): Promise<readonly MarketBar[]> {
    return this.getRecentBars(request);
  }
}
