// free signals: https://194-242-56-10.sslip.io/m/gh
import { createEnvironment } from "../../src/config/environment";
import {
  calculateOrderIntentFingerprint,
  type OrderIntent,
} from "../../src/modules/risk/domain/order-intent";
import type { ApprovedOrderIntent } from "../../src/modules/risk/domain/risk-guard";
import {
  AlpacaMarketDataAdapter,
  AlpacaPaperBrokerAdapter,
  createAlpacaClientOrderId,
  mapAlpacaOrderStatus,
} from "../../src/modules/execution/infrastructure/alpaca/alpaca-paper.adapters";
import { AlpacaIntegrationError } from "../../src/modules/execution/infrastructure/alpaca/alpaca-errors";
import {
  FetchAlpacaHttpTransport,
  type AlpacaHttpTransport,
  type AlpacaTransportRequest,
  type AlpacaTransportResponse,
} from "../../src/modules/execution/infrastructure/alpaca/alpaca-http.transport";

const config = createEnvironment({
  NODE_ENV: "development",
  ALPACA_ENABLED: "true",
  ALPACA_PAPER_API_KEY: "paper-key-placeholder",
  ALPACA_PAPER_SECRET_KEY: "paper-secret-placeholder",
  ALPACA_TIMEOUT_MS: "50",
}).alpaca;

class ScriptedTransport implements AlpacaHttpTransport {
  public readonly requests: AlpacaTransportRequest[] = [];
  public constructor(
    private readonly script: Array<AlpacaTransportResponse | Error>,
  ) {}
  public request(
    input: AlpacaTransportRequest,
  ): Promise<AlpacaTransportResponse> {
    this.requests.push(input);
    const next = this.script.shift();
    if (next === undefined)
      return Promise.reject(new Error("Unexpected request."));
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  }
}

const response = (
  body: unknown,
  requestId: string | null = null,
): AlpacaTransportResponse => ({ status: 200, body, requestId });

const intent = (side: "buy" | "sell" = "buy"): OrderIntent => ({
  intentReference: "intent:test",
  strategyId: "S-061",
  genomeFingerprint: "1".repeat(64),
  symbol: "SPY",
  side,
  orderType: "market",
  quantity: 1,
  referencePrice: 500,
  timeInForce: "day",
  accountMode: "paper",
  createdAt: new Date("2026-08-21T14:30:00.000Z"),
  researchQualification: {
    reference: "qualification:q-1",
    status: "qualified_research_champion",
  },
  decisionReference: "decision:d-1",
});

const approved = (side: "buy" | "sell" = "buy"): ApprovedOrderIntent => {
  const orderIntent = intent(side);
  const fingerprint = calculateOrderIntentFingerprint(orderIntent);
  return {
    kind: "approved_order_intent",
    orderIntentFingerprint: fingerprint,
    orderIntent,
    riskDirection: side === "buy" ? "risk_increasing" : "risk_reducing",
    checks: [],
  };
};

const asset = {
  symbol: "SPY",
  class: "us_equity",
  status: "active",
  tradable: true,
};
const alpacaOrder = (order: ApprovedOrderIntent, status = "accepted") => ({
  id: "alpaca-order-1",
  client_order_id: createAlpacaClientOrderId(order.orderIntentFingerprint),
  status,
  submitted_at: "2026-08-21T14:31:00.000Z",
  symbol: "SPY",
  asset_class: "us_equity",
});
const notFound = () =>
  new AlpacaIntegrationError("alpaca_invalid_request", "Not found.", 404);

describe("Alpaca PAPER infrastructure", () => {
  it("maps account and long-equity positions without inventing daily P&L", async () => {
    const transport = new ScriptedTransport([
      response({
        status: "ACTIVE",
        equity: "100500.25",
        last_equity: "100000.00",
        buying_power: "50000.50",
      }),
      response([
        {
          symbol: "SPY",
          asset_class: "us_equity",
          side: "long",
          qty: "2",
          market_value: "1000.00",
          avg_entry_price: "480.25",
        },
      ]),
    ]);
    const adapter = new AlpacaPaperBrokerAdapter(
      config,
      transport,
      () => new Date("2026-08-21T14:32:00.000Z"),
    );
    await expect(adapter.getAccountSnapshot()).resolves.toEqual({
      accountMode: "paper",
      equity: 100_500.25,
      buyingPower: 50_000.5,
      currentDailyPnl: 500.25,
      totalExposure: 1_000,
      openPositionCount: 1,
      timestamp: new Date("2026-08-21T14:32:00.000Z"),
    });
  });

  it("rejects malformed numbers and unsupported short positions", async () => {
    const malformedNumbers = new ScriptedTransport([
      response({
        status: "ACTIVE",
        equity: "NaN",
        last_equity: "100",
        buying_power: "50",
      }),
      response([]),
    ]);
    await expect(
      new AlpacaPaperBrokerAdapter(
        config,
        malformedNumbers,
      ).getAccountSnapshot(),
    ).rejects.toMatchObject({ code: "alpaca_malformed_response" });
    const shortPosition = new ScriptedTransport([
      response([
        {
          symbol: "SPY",
          asset_class: "us_equity",
          side: "short",
          qty: "2",
          market_value: "1000",
          avg_entry_price: "500",
        },
      ]),
    ]);
    await expect(
      new AlpacaPaperBrokerAdapter(config, shortPosition).getPositions(),
    ).rejects.toMatchObject({ code: "alpaca_malformed_response" });
  });

  it("maps latest and paginated historical bars into chronological UTC MarketBars", async () => {
    const firstBar = {
      t: "2026-08-21T14:30:00Z",
      o: 100,
      h: 102,
      l: 99,
      c: 101,
      v: 10,
    };
    const secondBar = {
      t: "2026-08-21T14:31:00Z",
      o: 101,
      h: 103,
      l: 100,
      c: 102,
      v: 12,
    };
    const transport = new ScriptedTransport([
      response({ symbol: "SPY", bar: secondBar }),
      response({ symbol: "SPY", bars: [firstBar], next_page_token: "page-2" }),
      response({ symbol: "SPY", bars: [secondBar], next_page_token: null }),
    ]);
    const adapter = new AlpacaMarketDataAdapter(config, transport);
    const latest = await adapter.getLatestBar("SPY");
    expect(latest.timestamp.toISOString()).toBe("2026-08-21T14:31:00.000Z");
    const bars = await adapter.getRecentBars({
      symbol: "SPY",
      timeframe: "1Min",
      start: new Date("2026-08-21T14:30:00Z"),
      end: new Date("2026-08-21T14:31:00Z"),
      limit: 2,
    });
    expect(bars.map((bar) => bar.close)).toEqual([101, 102]);
    expect(transport.requests.at(-1)?.path).toContain("page_token=page-2");
  });

  it("maps approved BUY and SELL intents, captures request IDs, and never adds unsupported fields", async () => {
    for (const side of ["buy", "sell"] as const) {
      const order = approved(side);
      const transport = new ScriptedTransport([
        notFound(),
        response(asset),
        response(alpacaOrder(order, "new"), "request-123"),
      ]);
      const receipt = await new AlpacaPaperBrokerAdapter(
        config,
        transport,
      ).submitApprovedOrder(order);
      expect(receipt).toMatchObject({
        broker: "alpaca_paper",
        status: "accepted",
        requestId: "request-123",
        orderIntentFingerprint: order.orderIntentFingerprint,
      });
      expect(transport.requests[2]?.body).toEqual({
        symbol: "SPY",
        qty: "1",
        side,
        type: "market",
        time_in_force: "day",
        client_order_id: createAlpacaClientOrderId(
          order.orderIntentFingerprint,
        ),
        extended_hours: false,
      });
    }
  });

  it("enforces active tradable US equities and idempotently submits once", async () => {
    const order = approved();
    const transport = new ScriptedTransport([
      notFound(),
      response(asset),
      response(alpacaOrder(order)),
    ]);
    const adapter = new AlpacaPaperBrokerAdapter(config, transport);
    const first = await adapter.submitApprovedOrder(order);
    const second = await adapter.submitApprovedOrder(order);
    expect(second).toEqual(first);
    expect(
      transport.requests.filter((request) => request.method === "POST"),
    ).toHaveLength(1);
    const untradable = new ScriptedTransport([
      notFound(),
      response({ ...asset, tradable: false }),
    ]);
    await expect(
      new AlpacaPaperBrokerAdapter(config, untradable).submitApprovedOrder(
        order,
      ),
    ).rejects.toMatchObject({ code: "alpaca_invalid_request" });
  });

  it("uses deterministic bounded client order IDs and explicit status mapping", () => {
    const first = approved();
    const changed = { ...first, orderIntentFingerprint: "a".repeat(64) };
    expect(
      createAlpacaClientOrderId(first.orderIntentFingerprint),
    ).toHaveLength(64);
    expect(createAlpacaClientOrderId(first.orderIntentFingerprint)).not.toBe(
      createAlpacaClientOrderId(changed.orderIntentFingerprint),
    );
    expect(mapAlpacaOrderStatus("partially_filled")).toBe("partially_filled");
    expect(mapAlpacaOrderStatus("filled")).toBe("filled");
    expect(mapAlpacaOrderStatus("canceled")).toBe("cancelled");
    expect(mapAlpacaOrderStatus("pending_cancel")).toBe("pending");
    expect(() => mapAlpacaOrderStatus("provider_future_state")).toThrow(
      AlpacaIntegrationError,
    );
  });

  it("sends official auth headers without leaking secrets in mapped HTTP errors", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "unauthorized" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    const transport = new FetchAlpacaHttpTransport(config);
    const failure = transport.request({
      base: "trading",
      path: "/v2/account",
      method: "GET",
    });
    await expect(failure).rejects.toMatchObject({
      code: "alpaca_authentication_failed",
    });
    await expect(failure).rejects.not.toThrow("paper-secret-placeholder");
    const request = fetchSpy.mock.calls[0]?.[1];
    expect(request?.headers).toMatchObject({
      "APCA-API-KEY-ID": "paper-key-placeholder",
      "APCA-API-SECRET-KEY": "paper-secret-placeholder",
    });
    fetchSpy.mockRestore();
  });

  it.each([
    [403, "alpaca_forbidden"],
    [429, "alpaca_rate_limited"],
    [503, "alpaca_unavailable"],
    [422, "alpaca_order_rejected"],
  ])("maps HTTP %i to %s without retrying POST", async (status, code) => {
    const fetchSpy = jest.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ message: "provider failure" }), {
        status,
      }),
    );
    await expect(
      new FetchAlpacaHttpTransport(config).request({
        base: "trading",
        path: "/v2/orders",
        method: "POST",
        body: {},
      }),
    ).rejects.toMatchObject({ code });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it("times out bounded requests and fails closed on malformed successful JSON", async () => {
    const timeoutFetch = jest.spyOn(globalThis, "fetch").mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        }),
    );
    await expect(
      new FetchAlpacaHttpTransport(config).request({
        base: "trading",
        path: "/v2/account",
        method: "GET",
      }),
    ).rejects.toMatchObject({ code: "alpaca_timeout" });
    timeoutFetch.mockRestore();
    const malformedFetch = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("not-json", { status: 200 }));
    await expect(
      new FetchAlpacaHttpTransport(config).request({
        base: "trading",
        path: "/v2/account",
        method: "GET",
      }),
    ).rejects.toMatchObject({ code: "alpaca_malformed_response" });
    malformedFetch.mockRestore();
  });
});
