# 05 — Alpaca Integration

## Role of Alpaca in SPECIES

Alpaca is not decorative.

It provides:

- paper trading
- account/portfolio state
- options contract discovery
- options market data
- order execution
- position/order lifecycle
- historical data for research
- MCP/CLI surface required by the event

## Pre-hackathon account

Create a normal development paper account.

Use it to test:

- credentials
- market data
- option contract lookup
- order submission
- multi-leg behavior if used
- order polling/streaming
- positions
- account balance
- failure modes

This account is disposable and must not be the final judged account.

## Hackathon account

At/after kickoff, create a fresh paper account dedicated to the event.

Store:

```env
ALPACA_ENV=paper
ALPACA_API_KEY=...
ALPACA_SECRET_KEY=...
ALPACA_ACCOUNT_PURPOSE=hackathon
```

Never commit these values.

Persist the paper account ID in application configuration/audit metadata for the submitted run.

## Paper trading facts relevant to tests

Paper trading simulates execution rather than routing to a live exchange.

Therefore:

- paper results are useful but not equivalent to live performance
- fill assumptions differ from real execution
- slippage/market impact can differ
- no claim should imply guaranteed live results

## Options

Paper environment currently enables options capability by default.

Start MVP with defined/limited strategies supported by Alpaca paper trading.

Recommended candidate structures for the first build:

- long call
- long put
- bull call spread
- bear put spread

Potential later:

- covered call
- cash-secured put

Avoid making the first implementation depend on every advanced options structure.

## Historical options data

Alpaca exposes historical options endpoints, including bars.

Current docs state historical option data availability begins in February 2024.

Design backtests so the requested window respects data availability and plan/feed limitations.

## MCP / CLI requirement strategy

We want real use, not checkbox integration.

### Recommended implementation

Use MCP or CLI for one visible agent workflow such as:

**Research verification**

1. champion selected
2. system/agent requests current account state and option-chain context through Alpaca MCP
3. resulting structured data is normalized
4. `RiskGuard` checks final `OrderIntent`
5. trading adapter submits paper order
6. audit log records MCP/CLI step

Alternative:

Use Alpaca CLI as a reproducible operational path for:

- account check
- paper position check
- smoke-test order workflow
- hackathon demo diagnostics

### UI evidence

On a run detail page show:

- `ALPACA MCP VERIFIED`
or
- `ALPACA CLI VERIFIED`

with timestamp/action summary.

Do not expose secret arguments/output.

## Adapter design

All Alpaca-specific DTO mapping belongs inside `AlpacaModule`.

Domain should never depend on raw provider response structures.

## Idempotency

Order submission needs a client-side idempotency strategy.

A retry caused by network failure must not accidentally create duplicate paper positions.

Use a stable client order ID derived from a unique internal `OrderIntent`.

## Reconciliation

Periodically synchronize:

- open orders
- filled orders
- cancelled/rejected orders
- positions
- account equity

Treat the broker as authoritative for broker state.

## Failure cases to test

- invalid credentials
- expired/invalid option contract
- insufficient buying power
- market closed
- non-tradable symbol
- risk rejection
- partial fill
- order rejected
- request timeout
- rate limiting
- duplicate retry
- stale market data
- MCP unavailable but direct adapter healthy


---

📡 Signals: [free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
