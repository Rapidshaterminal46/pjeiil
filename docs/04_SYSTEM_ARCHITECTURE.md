# 04 — System Architecture

## High-level

```text
┌─────────────────────────────────────────────┐
│                 React Web App               │
│ Experiments | Generations | Lineage | Paper │
└──────────────────────┬──────────────────────┘
                       │ HTTPS / WS
┌──────────────────────▼──────────────────────┐
│              NestJS Modular Monolith        │
│                                             │
│ Experiments  Evolution  Backtesting  Risk   │
│ Strategies   AI         Alpaca       Audit  │
└───────┬──────────────┬───────────────┬──────┘
        │              │               │
        v              v               v
   PostgreSQL        Redis        Alpaca Adapter
                                      │
                            ┌─────────┴─────────┐
                            │ Trading / Data API│
                            │ MCP / CLI evidence│
                            └───────────────────┘
```

## Backend modules

### ExperimentsModule

Responsibilities:

- experiment lifecycle
- configuration
- generation orchestration
- status/progress

### StrategiesModule

Responsibilities:

- genome schema
- validation
- hashing
- immutable storage
- lineage queries

### EvolutionModule

Responsibilities:

- selection
- mutation
- crossover
- diversity
- generation creation

Must not call Alpaca directly.

### MarketDataModule

Responsibilities:

- market bars
- options contracts
- options bars/quotes where available
- indicator-ready normalized snapshots
- caching

### BacktestingModule

Responsibilities:

- strategy simulation
- evaluation windows
- metrics
- fitness inputs

### RiskModule

Responsibilities:

- pre-trade hard limits
- exposure limits
- order-intent validation
- deployment kill switch

### AlpacaModule

Responsibilities:

- auth/config
- Trading API adapter
- Market Data adapter
- MCP/CLI integration surface
- order status reconciliation

### AiModule

Responsibilities:

- provider abstraction
- structured prompts
- schema parsing
- explanation generation
- optional candidate/mutation generation

### AuditModule

Responsibilities:

- append-only important events
- decision traces
- broker interactions
- rule violations

## Jobs

Potential queue jobs:

- `evaluate-strategy`
- `evaluate-generation`
- `build-next-generation`
- `sync-paper-orders`
- `sync-paper-positions`
- `run-paper-decision`

Do not queue trivial CRUD.

## Persistence

PostgreSQL is source of truth for:

- experiments
- generations
- genomes
- lineage
- evaluations
- decisions
- risk checks
- paper deployments
- broker order mappings
- audit events

Redis is not source of truth.

## Real-time UI

WebSocket/SSE can emit:

- generation progress
- evaluation completed
- candidate eliminated
- offspring created
- champion promoted
- order submitted
- fill received
- P&L updated

This makes the evolutionary process visually compelling.

## Provider interfaces

```ts
interface BrokerAdapter {
  getAccount(): Promise<BrokerAccount>;
  getPositions(): Promise<BrokerPosition[]>;
  submitOrder(intent: ApprovedOrderIntent): Promise<BrokerOrder>;
  getOrder(id: string): Promise<BrokerOrder>;
  cancelOrder(id: string): Promise<void>;
}

interface MarketDataProvider {
  getBars(query: BarsQuery): Promise<Bar[]>;
  getOptionChain(query: OptionChainQuery): Promise<OptionContractSnapshot[]>;
  getHistoricalOptionBars(query: OptionBarsQuery): Promise<OptionBar[]>;
}

interface AiProvider {
  generateStructured<T>(request: StructuredAiRequest<T>): Promise<T>;
}
```

## Environments

- `local`
- `test`
- `staging`
- `hackathon`

`hackathon` must point to the fresh judging paper account.

Never let environment defaults fall through to live trading.


---

📡 daily picks: [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
