// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
export type AlpacaErrorCode =
  | "alpaca_disabled"
  | "alpaca_authentication_failed"
  | "alpaca_forbidden"
  | "alpaca_rate_limited"
  | "alpaca_timeout"
  | "alpaca_unavailable"
  | "alpaca_invalid_request"
  | "alpaca_order_rejected"
  | "alpaca_market_data_unavailable"
  | "alpaca_malformed_response"
  | "alpaca_unknown_error";

export class AlpacaIntegrationError extends Error {
  public constructor(
    public readonly code: AlpacaErrorCode,
    message: string,
    public readonly httpStatus: number | null = null,
  ) {
    super(message);
    this.name = "AlpacaIntegrationError";
  }
}
