# 19 — Backend Architecture v2

**Future contract. Do not implement during FE-001.**

## Architecture

**DDD + Modular Monolith + Event-Driven Architecture**

Technology direction:

- NestJS;
- strict TypeScript;
- PostgreSQL;
- TypeORM;
- Redis only when justified;
- in-process events initially;
- Swagger/OpenAPI;
- explicit DTO validation;
- Alpaca behind adapters;
- LLM behind adapters.

## Likely bounded modules

- experiments;
- strategies;
- evolution;
- evaluation/backtesting;
- market-data;
- risk;
- paper-trading;
- alpaca;
- ai;
- audit;
- health.

Boundaries may be refined before backend implementation.

## Module layers

```text
modules/evolution/
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── events/
│   ├── repositories/
│   ├── services/
│   └── errors/
├── application/
│   ├── commands/
│   ├── queries/
│   ├── handlers/
│   ├── use-cases/
│   └── ports/
├── infrastructure/
│   ├── persistence/
│   ├── adapters/
│   ├── mappers/
│   └── configuration/
├── presentation/
│   ├── controllers/
│   ├── dto/
│   └── presenters/
└── evolution.module.ts
```

Not every module needs every folder. KISS applies.

## Domain

Framework-independent. No Nest decorators, TypeORM decorators, HTTP DTOs, Alpaca SDK structures or environment variables.

Contains entities, value objects, domain services, domain events, invariants and appropriate repository/port contracts.

## StrategyGenome foundation

`apps/api/src/modules/strategies` defines the versioned, bounded mathematical strategy contract. A genome contains finite family/direction choices, regime filters, typed entry indicators, option parameters, strategy-level research risk, and exits. It is validated for numeric bounds and cross-field invariants before deterministic signal evaluation.

Signals are research decision candidates, never broker orders. Evaluation uses only supplied historical bars and breakout logic compares the current bar with a range ending on the previous bar, preventing lookahead. Future execution remains `Strategy → Decision → OrderIntent → RiskGuard → Broker Adapter`.

## Historical Evaluation

BE-003 provides a deterministic, database-independent historical evaluation flow:

```text
StrategyGenome
    +
chronological historical OHLCV bars
    ↓
underlying-signal backtest
    ↓
completed research trades + mark-to-market equity curve
    ↓
performance metrics + buy-and-hold benchmark
```

The application boundary is `POST /api/v1/evaluations/backtest`. The HTTP request DTO validates a bounded array of nested genome and market-bar DTOs, the application use case validates the genome and invokes the pure domain engine, and the response DTO serializes all timestamps as ISO strings. Invalid DTO or domain input returns HTTP 400. The endpoint is deterministic, performs no persistence or broker execution, and documents its complete request and response schemas in Swagger.

### Scope: underlying signal only

Every result has `evaluationMode = "underlying_signal"`. BE-003 evaluates the directional quality of a strategy signal against the underlying OHLCV series. It does **not** calculate historical options P&L.

Option genes such as `long_call`, `long_put`, `bull_call_spread`, and `bear_put_spread` remain strategy research metadata. Their presence does not imply that historical option chains or option prices were simulated. Historical options P&L must never be fabricated.

### Execution and no-lookahead convention

A signal is calculated only after bar `t` closes. Entry occurs no earlier than bar `t + 1` open, with adverse slippage applied to the execution price. Breakout evaluation compares the current bar against a historical range ending at `t - 1`.

After a position is open, stop-loss and take-profit rules may inspect that bar's OHLC range. When both levels are touched and the intrabar path is unknowable, the engine uses the conservative **stop-first** result. Max-holding and end-of-data closes use the same adverse-slippage and transaction-cost rules as all other exits. Any remaining position is forcibly closed on the final bar.

### Research accounting

`risk.maxCapitalPct` bounds the research notional and implicit leverage is not supported.

- Long equity is `cash + quantity × current underlying price`.
- Short exposure is a simplified synthetic research model where equity is `cash + unrealized short P&L`.

The short convention is not a broker margin simulation. Both entry and exit charge configured transaction costs. Slippage is adverse: long entries execute higher and long exits lower; short entries execute lower and short exits higher. Equity is marked to market on every bar, so drawdown reflects unrealized as well as realized changes.

### Units and metrics

Returns and drawdowns are decimals throughout the domain: `0.182` means `+18.2%`, and `-0.064` means `-6.4%`. Costs and slippage are basis points, where `1 bps = 0.0001`.

The current metrics are initial capital, final equity, net P&L, total return, maximum drawdown, trade count, winning trades, losing trades, win rate, average win, average loss, `expectancyCurrencyPerTrade`, gross profit, gross loss, profit factor, average holding bars, exposure, and turnover. `profitFactor` is `null` when no losing trades exist.

The initial comparison benchmark is **buy and hold the underlying** over the same period. It reports total return and maximum drawdown only; the system does not infer alpha or superiority from those values alone.

## Application

Coordinates use cases and application workflows. Depends on domain and interfaces/ports, not concrete external providers.

## Infrastructure

Implements repositories, TypeORM persistence, Alpaca adapters, AI adapters, caching and external integrations.

## Presentation

HTTP boundary: controllers, request DTOs, response DTOs and presenters/mappers. No domain logic.

## Dependency direction

```text
Presentation
     ↓
Application
     ↓
Domain

Infrastructure --implements--> Domain/Application Ports
```

Domain never depends upward.

## Modular monolith rule

One deployable backend application. No internal module-to-module network calls.

Modules communicate through explicit application APIs and meaningful in-process events. A module must not reach into another module's repository implementation or tables as an implementation shortcut.

## Bounded LLM intelligence

`apps/api/src/modules/intelligence` is an optional, provider-independent research boundary. The LLM may propose structured strategy hypotheses, propose a bounded numeric gene mutation, and explain deterministic research evidence. Hypotheses and mutations are decoded as structured data and remain proposals until canonical domain validation accepts them.

The LLM cannot calculate authoritative metrics or fitness, qualify a champion, alter backtest evidence, issue broker instructions, bypass risk constraints, or execute trades. The permanent direction is:

```text
LLM proposal
    -> structured schema
    -> domain validation and gene bounds
    -> deterministic quant engine
```

Provider failures and disabled configuration are recoverable and do not affect the deterministic strategy, evaluation, fitness, evolution, regime, or champion-qualification engines. Provider secrets remain environment-only. No RAG, embeddings, or vector database is required for the current SPECIES core.

The OpenAI implementation is isolated in the intelligence infrastructure layer
and uses the Responses API with schema-constrained structured outputs. Provider
selection is centralized: `LLM_ENABLED=false` resolves the disabled provider;
`LLM_ENABLED=true` requires `OPENAI_API_KEY`, `LLM_MODEL`, and a bounded
`LLM_TIMEOUT_MS`. No OpenAI SDK type crosses into intelligence application or
domain contracts.

```text
OpenAI Responses API
    -> IntelligenceProvider
    -> structured transport schema
    -> local SPECIES schema and domain validation
    -> deterministic quant engine
```

OpenAI does not own backtesting, authoritative metrics, fitness, champion
qualification, persistence, or broker execution. Structured Outputs constrain
transport shape; canonical gene bounds, genome invariants, fingerprints, and all
quantitative decisions remain local SPECIES authority. The adapter sends compact
research context rather than raw OHLCV histories, full equity curves, or broker
state. Chat/agent orchestration is intentionally outside this boundary.

## Persistent conversation memory

`apps/api/src/modules/chat` stores long-lived conversations in PostgreSQL. Every
message has a monotonically increasing sequence scoped to its conversation, and
cursor pagination reads bounded history windows without loading the entire
conversation. A transaction locks the conversation row while advancing its latest
sequence, so concurrent writers cannot derive sequence numbers using an unsafe
`max(sequence) + 1` query. Archiving is non-destructive and archived history remains
readable.

Full message history is permanent audit data. Summarization never deletes or
rewrites it. Instead, append-only summary snapshots record a version and an exact
`throughMessageSequence` boundary. A normal context working set is therefore:

```text
structured summary through N
    + bounded recent messages after N
    + explicitly relevant old messages
    + pinned conversational context
    + authoritative domain references
    + current request
```

The context builder uses a deterministic, conservative estimated-token budget. It
removes whole low-priority optional items when necessary and always retains the
current request. The estimator is deliberately approximate and can later be
replaced through its port by a model-specific tokenizer. Historical lookup is a
bounded, conversation-scoped PostgreSQL text search; no embeddings, pgvector,
vector database, or RAG pipeline is required.

Pinned context and summaries answer “what did we discuss?” They are not
authoritative for strategy genomes, fitness, returns, drawdown, validation,
champion status, experiment configuration, or future broker state. The chat agent
must retrieve those facts from registered SPECIES domain/application tools when
such persisted evidence is available.

Tool-call records provide an audit lifecycle (`requested`, `running`, `completed`,
`failed`, or `cancelled`) with validated JSON-safe arguments, compact result
snapshots, and stable references to canonical results. Artifact records provide
stable versioned metadata for future reports without storing generated files in
chat tables. The persistence model stores user messages, assistant final messages,
safe decision traces, summaries, and tool audit facts only. It never stores hidden
model chain-of-thought or private reasoning tokens.

The BE-006C1 HTTP boundary creates, lists, reads, archives, appends, and paginates
conversations. Appending through the message endpoint only persists a message. The
separate agent-turn endpoint described below performs bounded AI orchestration.

## SPECIES AI agent and tool boundary

`RunChatAgentTurnUseCase` is the provider-neutral orchestration boundary for one
research chat turn. It persists the user message first, reuses the conversation
context builder, asks the configured provider for either a final response or typed
tool requests, validates every request locally, executes only registered tools,
records the tool audit lifecycle, and persists the assistant's final response.

```text
User
    -> Chat Agent
    -> Tool Registry
    -> local schema and execution-policy validation
    -> registered application use case
    -> compact structured evidence
    -> Agent response
```

The registry is an allowlist. Each tool has a stable name, JSON schema, execution
classification (`read`, `proposal`, `write`, or `broker`), approval metadata, and
an explicit handler. BE-006C2 permits only read and non-destructive proposal
classifications; it rejects write and broker tools at registry construction. The
production registry currently exposes conversation history search and current
summary lookup because those are the evidence sources genuinely persisted today.
Strategy, evaluation, generation, lineage, validation, and regime tools will be
registered only when authoritative persistence/application access exists. Test
adapters do not imply production persistence.

OpenAI Responses API function calls are mapped to provider-neutral tool requests
inside chat infrastructure. Model arguments remain `unknown` until each tool's
local schema accepts them. Unknown tools and invalid arguments never reach an
application handler. Tool results return compact snapshots and canonical
references rather than unbounded rows, equity curves, or populations. Function
outputs remain data and cannot override the structurally separate agent safety
instructions.

Agent policy bounds steps, calls per step, total calls, context size, and tool
result size. Reaching a bound terminates cleanly; provider or tool failure cannot
delete the already-persisted user message. PostgreSQL remains canonical for chat
history, while optional provider response identifiers are only turn-continuation
metadata.

Conversation memory answers what was discussed. Registered domain tools answer
what is currently authoritative. The agent never invents quantitative evidence,
qualifies champions, promises profitability, or executes broker actions. Its safe
decision trace contains only intent, tools used, evidence references, and a concise
conclusion. Hidden reasoning and chain-of-thought are never requested or stored.

## Research reports and action approvals

Research reports are structured, append-only chat artifacts. Application code
formats authoritative evidence values and source references before an optional
OpenAI structured-output call organizes the narrative. The provider cannot replace
the evidence section. A deterministic template is used when intelligence is
disabled, unavailable, or malformed. Every report deterministically includes the
historical-research disclaimer, including that underlying-signal evaluation is not
fabricated historical options P&L and does not guarantee future performance.

Artifacts have a logical `artifactGroupId` and monotonically increasing version.
Regeneration writes a new row and preserves every prior version. V1 content is
structured JSON in PostgreSQL; no PDF, object store, or report-export subsystem is
part of this boundary. The `generateResearchReport` agent tool is classified as a
benign `write_artifact`, needs no approval, and returns only a compact artifact
reference in its tool audit record.

Tool execution classes are finite and policy-driven:

- `read`: no approval;
- `proposal`: no approval and no state mutation;
- `write_artifact`: no approval by default because it only appends an auditable
  research artifact;
- `write_domain`: explicit user approval required;
- `broker`: explicit user approval and future RiskGuard validation required.

Approval requests persist the exact validated JSON-safe payload, a deterministic
human-readable summary, source references, and a finite state. Approving changes
only `pending -> approved`; it does not dispatch or execute the action. Rejecting
changes only `pending -> rejected`, and opposite terminal transitions are rejected.
Approval and rejection are user-facing HTTP operations and are deliberately absent
from the model's Tool Registry, so the LLM cannot approve its own request or change
the action after presentation.

The future paper-only execution chain remains:

```text
Agent request
    -> user approval of exact payload
    -> domain validation
    -> RiskGuard
    -> broker adapter
    -> Alpaca Paper
```

BE-006C3 implements only the report and permission infrastructure. It contains no
RiskGuard, broker adapter, order execution, or real-money mode.

## Deterministic execution safety boundary

All future paper execution is required to cross one typed, deterministic safety
boundary:

```text
Strategy / Agent
    -> Trading Decision
    -> OrderIntent
    -> exact user approval when required
    -> RiskGuard
    -> ApprovedOrderIntent
    -> future execution adapter
    -> future Alpaca Paper
```

`OrderIntent` is provider-independent and V1 is deliberately limited to resolved
underlying-equity share orders. Option research metadata such as DTE or target
delta is not a resolved option contract and cannot become an execution intent.
BE-003 remains an `underlying_signal` historical evaluation; it does not fabricate
historical options P&L.

RiskGuard is pure and receives account facts as typed input. It performs no clock,
random, database, network, AI, or account calls. Its policy percentages are decimal
fractions (`0.02` means 2%), while the existing genome capital field is converted
explicitly from percent units. The effective order and position limits use the
stricter strategy request and platform ceiling. A qualified research champion and
an approval bound to the exact immutable intent fingerprint are required by
default. Changed strategy, symbol, side, quantity, price, or account mode invalidates
that approval.

Only `ApprovedOrderIntent` may cross the future execution boundary; a raw
`OrderIntent` is never sufficient. Approval does not replace domain validation,
and model text cannot override a RiskGuard result. Historical research remains
evidence rather than a guarantee of future performance. BE-007A adds no execution
adapter, external account integration, public risk endpoint, or real-money mode.

## AI provider independence and local development

The existing provider-neutral intelligence and chat ports support one explicitly
selected mode:

```text
AI Provider
    |-- OpenAI
    |-- Hugging Face Inference Providers
    |-- Local OpenAI-compatible endpoint
    `-- Disabled
```

`AI_PROVIDER` is finite (`openai`, `huggingface`, `local`, or `disabled`) and
defaults to `disabled`. OpenAI requires `OPENAI_API_KEY`; Hugging Face requires
`HF_TOKEN` and uses `https://router.huggingface.co/v1`; local mode requires
`AI_BASE_URL` but no key unless the local endpoint explicitly needs `AI_API_KEY`.
`AI_MODEL` and `AI_TIMEOUT_MS` are provider-neutral. Legacy `LLM_ENABLED`,
`LLM_MODEL`, and `LLM_TIMEOUT_MS` remain an OpenAI-only compatibility path when
`AI_PROVIDER` is absent.

Provider choice never falls through to another service. A Hugging Face quota or
credit failure is returned as a typed failure and cannot silently become a paid
OpenAI request. Hugging Face hosted inference may consume credits or paid usage.
Local inference has zero API usage charge but consumes local CPU, memory, power,
and disk. The deterministic evaluation, evolution, validation, report fallback,
and RiskGuard paths remain fully functional with AI disabled.

All three enabled modes use the installed official OpenAI Node client strictly as
an OpenAI-compatible transport. OpenAI and Hugging Face retain the Responses path.
Docker Model Runner exposes Chat Completions, so local mode maps the same
provider-neutral contracts to native Chat Completions structured output and tool
calls. A non-OpenAI `baseURL` determines the actual destination. SDK types remain
in infrastructure, structured output is locally schema-validated, tool names and
arguments still pass through ToolRegistry, and no provider can alter deterministic
evidence, self-approve an action, bypass RiskGuard, or gain execution authority.
Capability metadata describes the selected endpoint/runtime contract rather than
guessing from the model name. Docker's separate reasoning content is ignored; the
local boundary also removes the Qwen runtime's final `<think>` envelope before
continuation or persistence. Only final user-safe output and existing audit
evidence are stored.

### Recommended local setup for this Windows machine

Hardware discovery on 2026-08-21 found an AMD Ryzen 7 7730U, approximately
15.3 GiB system RAM, integrated AMD Radeon graphics (512 MiB dedicated VRAM
reported), and approximately 128.4 GiB free on C:. Docker Desktop and Docker Model
Runner are installed and its CPU `llama.cpp` backend is running; vLLM is unavailable
on this Windows runtime. The appropriate first candidate is
`Qwen/Qwen3-4B-Thinking-2507` in GGUF `Q4_K_M` quantization. The 8B candidate will
be substantially slower/tighter on memory and the 30B-A3B candidate is not a
responsible local choice on this machine.

The verified artifact is approximately 2.33 GiB. No model is downloaded
automatically. Start Docker Desktop, verify the installed commands, enable the CPU
TCP endpoint, pull the recognized GGUF artifact, and package an 8K-context alias:

```powershell
docker version
docker info
docker compose version
docker model version
docker desktop enable model-runner --tcp=12434 --gpu=disable
docker model pull hf.co/bartowski/Qwen_Qwen3-4B-Thinking-2507-GGUF:Q4_K_M
docker model package --from huggingface.co/bartowski/qwen_qwen3-4b-thinking-2507-gguf:Q4_K_M --context-size 8192 species/qwen3-4b-thinking:Q4_K_M-8k
docker model run --detach species/qwen3-4b-thinking:Q4_K_M-8k
docker model ps
```

The working Docker Model Runner endpoint and packaged model identifier are:

```dotenv
AI_PROVIDER=local
AI_BASE_URL=http://localhost:12434/engines/v1
AI_MODEL=docker.io/species/qwen3-4b-thinking:Q4_K_M-8k
AI_TIMEOUT_MS=300000
AI_SUPPORTS_STRUCTURED_OUTPUT=true
AI_SUPPORTS_TOOLS=true
AI_SUPPORTS_REASONING_CONTROL=false
```

Keep this configuration private in `apps/api/.env`; no API key is required. From
the repository root, build and exercise the integration:

```powershell
& 'C:\Users\Gulali\AppData\Roaming\nvm\v20.19.4\corepack.cmd' pnpm --dir apps/api build
Set-Location apps/api
node dist/src/main.js
# In another terminal, return to the repository root:
& 'C:\Users\Gulali\AppData\Roaming\nvm\v20.19.4\corepack.cmd' pnpm --dir apps/api intelligence:smoke
& 'C:\Users\Gulali\AppData\Roaming\nvm\v20.19.4\corepack.cmd' pnpm --dir apps/api ai:benchmark
```

The harness prints schema/tool/domain outcomes and latency separately and makes
requests only to the explicitly selected provider. Generated benchmark results are
not committed. Stop the loaded model without disabling Model Runner using:

```powershell
docker model unload species/qwen3-4b-thinking:Q4_K_M-8k
```
## Paper deployment and broker-ready boundary (BE-007B)

The paper execution path is deliberately broker-independent:

```text
Qualified Research Champion
  → Paper Deployment
  → canonical StrategyGenome signal evaluation
  → deterministic TradingDecision
  → OrderIntent
  → exact immutable user approval (for entries by default)
  → deterministic RiskGuard
  → ApprovedOrderIntent
  → PaperBrokerPort
  → future Alpaca PAPER adapter
```

Activation only permits a qualified strategy to observe supplied paper-market
snapshots; it does not trade. The LLM never selects buy/hold/exit, sizes an
order, approves an action, calls RiskGuard, or reaches the broker port. V1 uses
integer underlying-equity shares, market intents when policy permits, no
pyramiding by default, and an explicit maximum decision age. Risk-reducing
exits may bypass manual approval only when execution policy permits, but still
pass RiskGuard. A broker implementation can accept only `ApprovedOrderIntent`,
never raw `OrderIntent`.

BE-007B persists deployments plus decision and order-intent audits. Its fake
paper broker exists only for tests; production has no broker adapter or order
submission endpoint. Options contract resolution/execution is not implemented.
The BE-003 `underlying_signal` research mode remains underlying signal evidence,
not fabricated historical options P&L, and historical results do not guarantee
future profitability.

## Alpaca PAPER integration (BE-008A)

SPECIES connects only to Alpaca's paper Trading API at
`https://paper-api.alpaca.markets` and stock Market Data API at
`https://data.alpaca.markets`. Authentication uses private paper credentials in
the `APCA-API-KEY-ID` and `APCA-API-SECRET-KEY` headers. The adapter enforces the
canonical paper host both during configuration validation and immediately
before any order POST. No live trading base URL or real-money mode exists.

```text
Qualified Research Champion
  → Paper Deployment
  → deterministic TradingDecision
  → OrderIntent
  → exact user approval
  → RiskGuard
  → ApprovedOrderIntent
  → AlpacaPaperBrokerAdapter
  → Alpaca PAPER API
```

The adapter accepts only `ApprovedOrderIntent`. It validates active/tradable US
equities, integer quantities, supported market/limit DAY orders, and generates
a deterministic `client_order_id` from the SPECIES intent fingerprint.
`extended_hours` remains false. A preflight lookup by client order ID plus local
receipt caching prevents blind duplicate POSTs; order POSTs are never retried
automatically. Broker order ID, mapped status, client order ID, response request
ID, and typed failures are retained in the broker-neutral order audit.

Market data uses the configurable IEX feed and bounded single-symbol latest and
historical bar endpoints. Historical pagination is capped, output is validated
as finite chronological UTC OHLCV, and no unbounded history request exists.
Account daily P&L is calculated explicitly as Alpaca `equity - last_equity`;
position exposure/count comes from validated long US-equity positions.

Private development configuration uses `ALPACA_ENABLED`,
`ALPACA_PAPER_API_KEY`, `ALPACA_PAPER_SECRET_KEY`,
`ALPACA_TRADING_BASE_URL`, `ALPACA_DATA_BASE_URL`, `ALPACA_DATA_FEED`, and
`ALPACA_TIMEOUT_MS`. When disabled, credentials are optional and all
deterministic research, AI, execution, and RiskGuard behavior remains usable.
Credentials are replaceable for a later judged PAPER account without code
changes and are never returned by the safe status/account/positions endpoints.

There is no raw order HTTP endpoint and no Chat broker tool. The Chat agent,
OpenAI, Hugging Face, and local Qwen providers cannot reach the Alpaca adapter.
Options, crypto, short selling, fractional/notional orders, brackets,
cancel-all, close-all, automatic cleanup, and real-money execution are not part
of BE-008A.

## Controlled paper runtime and reconciliation (BE-008B)

The explicit paper runtime cycle is the reusable scheduling boundary; BE-008B
does not add a background queue or cron service:

```text
Active Paper Deployment
  -> fresh Alpaca PAPER account, positions, and bounded daily bars
  -> canonical deterministic strategy signal
  -> HOLD / no order (wait)
  -> actionable OrderIntent
  -> exact human approval
  -> fresh broker state and reference-price check
  -> deterministic RiskGuard rerun
  -> ApprovedOrderIntent
  -> Alpaca PAPER submission
  -> broker order reconciliation
```

The runtime derives a bounded bar count from enabled genome lookbacks plus a
small warm-up margin. V1 uses one explicit `1Day` timeframe. Stale bars are
rejected, and repeated cycles over the same decision fingerprint reuse the
existing decision so closed markets do not create repeated approvals. HOLD is
a successful, deliberately boring result: one audit, no `OrderIntent`, no
approval, and no broker request.

Risk-increasing actions create one immutable approval per exact order-intent
fingerprint. Rejected approvals have a cooldown, approved actions have a
bounded execution age, and a reference-price deviation beyond policy requires
fresh approval. Approval never equals risk approval: account equity, buying
power, daily P&L, positions, and market price are refreshed and RiskGuard runs
immediately before every broker write. The default no-pyramiding rule uses the
Alpaca position snapshot, not chat memory or a locally fabricated position.
Policy-approved risk-reducing exits may omit manual approval but still require
fresh RiskGuard approval.

Alpaca PAPER is authoritative for account, position, and broker-order execution
state. PostgreSQL is authoritative for deployments, decisions, approvals,
RiskGuard evidence, order lineage, and compact status events. Chat and every AI
provider are authoritative for none of these quantitative states and cannot
approve or execute a broker action.

Reconciliation loads broker identity from the local order audit, maps Alpaca
status into the broker-neutral finite status contract, and appends compact
status observations. `accepted` is not `filled`, and terminal states cannot
regress to earlier states. No arbitrary order endpoint, automatic POST retry,
extended-hours mode, real-money host, or model-callable broker tool exists.

## Persistent research lifecycle (BE-009)

The experiment module stores the complete deterministic research lineage
without moving quantitative algorithms out of their existing modules:

```text
Experiment (versioned configuration)
  -> immutable EvolutionRun snapshot + dataset fingerprint
  -> completed Generations
  -> Strategy Instances
  -> evaluation / fitness / selection / lineage evidence
  -> Provisional Champion
  -> validation / walk-forward / sealed-test evidence
  -> regime robustness
  -> Qualified Research Champion
  -> Paper Deployment reference
```

`RunExperimentUseCase` invokes the existing BE-004C, BE-005A, and BE-005B
engines. It stores raw authoritative decimals and explicit status/reason fields;
it does not reimplement fitness, selection, validation, or regime mathematics.
Each run owns an immutable configuration snapshot. Market bars are supplied to
the synchronous run, while PostgreSQL retains only source, symbol, timeframe,
period, count, and a deterministic SHA-256 dataset fingerprint rather than an
OHLCV warehouse. Generations are checkpointed separately so completed evidence
is not represented as one giant transaction.

The research APIs use bounded pagination for experiment, generation, and
population reads. Strategy details omit large equity curves and trade dumps but
retain compact evaluation, benchmark, risk, fitness, selection, validation,
regime, and qualification truth. Lineage reads bound ancestor and descendant
depth. The paper deployment `from-research` route loads the qualified champion,
genome, and qualification reference from research persistence; client claims
cannot manufacture qualification.

Chat's registered research read tools call experiment application use cases,
not TypeORM repositories. Their frontend-safe evidence contract contains only
intent, concise conclusion, tools used, source references, and structured
evidence items. It never contains private chain-of-thought.

Truth ownership is explicit:

- PostgreSQL research records are authoritative for experiments, generations,
  strategies, evaluation, fitness, selection, validation, regimes, and
  qualification.
- Alpaca PAPER is authoritative for paper account, position, and broker-order
  execution state.
- Chat memory is conversational context only.
- AI providers orchestrate tools and explain supplied evidence; they are not
  authoritative for quantitative facts.

Historical evaluation remains `underlying_signal` research evidence. It does
not fabricate historical options P&L, imply broker readiness, or guarantee
future profitability. BE-009 adds no queue, scheduler, frontend changes, market
data warehouse, paid AI request, or Alpaca write path.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
