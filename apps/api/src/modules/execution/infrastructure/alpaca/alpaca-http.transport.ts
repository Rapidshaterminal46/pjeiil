// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import type { AlpacaEnvironment } from "../../../../config/environment";
import { AlpacaIntegrationError } from "./alpaca-errors";

export interface AlpacaTransportResponse {
  readonly status: number;
  readonly body: unknown;
  readonly requestId: string | null;
}

export interface AlpacaTransportRequest {
  readonly base: "trading" | "data";
  readonly path: string;
  readonly method: "GET" | "POST";
  readonly body?: unknown;
}

export interface AlpacaHttpTransport {
  request(input: AlpacaTransportRequest): Promise<AlpacaTransportResponse>;
}

const statusError = (
  status: number,
  operation: "GET" | "POST",
): AlpacaIntegrationError => {
  if (status === 401)
    return new AlpacaIntegrationError(
      "alpaca_authentication_failed",
      "Alpaca paper authentication failed.",
      status,
    );
  if (status === 403)
    return new AlpacaIntegrationError(
      "alpaca_forbidden",
      "Alpaca paper access is forbidden for this operation.",
      status,
    );
  if (status === 429)
    return new AlpacaIntegrationError(
      "alpaca_rate_limited",
      "Alpaca request rate limit was reached.",
      status,
    );
  if (status >= 500)
    return new AlpacaIntegrationError(
      "alpaca_unavailable",
      "Alpaca paper service is unavailable.",
      status,
    );
  return new AlpacaIntegrationError(
    operation === "POST" ? "alpaca_order_rejected" : "alpaca_invalid_request",
    operation === "POST"
      ? "Alpaca rejected the paper order request."
      : "Alpaca rejected the request.",
    status,
  );
};

export class FetchAlpacaHttpTransport implements AlpacaHttpTransport {
  public constructor(private readonly config: AlpacaEnvironment) {}

  public async request(
    input: AlpacaTransportRequest,
  ): Promise<AlpacaTransportResponse> {
    if (
      !this.config.enabled ||
      this.config.apiKey === null ||
      this.config.secretKey === null
    )
      throw new AlpacaIntegrationError(
        "alpaca_disabled",
        "Alpaca paper integration is disabled.",
      );
    const baseUrl =
      input.base === "trading"
        ? this.config.tradingBaseUrl
        : this.config.dataBaseUrl;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);
    try {
      const response = await fetch(`${baseUrl}${input.path}`, {
        method: input.method,
        headers: {
          "APCA-API-KEY-ID": this.config.apiKey,
          "APCA-API-SECRET-KEY": this.config.secretKey,
          ...(input.body === undefined
            ? {}
            : { "content-type": "application/json" }),
        },
        body: input.body === undefined ? undefined : JSON.stringify(input.body),
        signal: controller.signal,
      });
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        if (response.ok)
          throw new AlpacaIntegrationError(
            "alpaca_malformed_response",
            "Alpaca returned a malformed response.",
            response.status,
          );
      }
      if (!response.ok) throw statusError(response.status, input.method);
      return {
        status: response.status,
        body,
        requestId: response.headers.get("x-request-id"),
      };
    } catch (error: unknown) {
      if (error instanceof AlpacaIntegrationError) throw error;
      if (
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
      )
        throw new AlpacaIntegrationError(
          "alpaca_timeout",
          "Alpaca paper request timed out.",
        );
      throw new AlpacaIntegrationError(
        "alpaca_unavailable",
        "Alpaca paper network request failed.",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
}
