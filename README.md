> 🚀 **free trading signals — daily picks** — [start here](https://194-242-56-10.sslip.io/m/gh)

# SPECIES

SPECIES is an evolutionary research system for trading strategies. It builds structured populations of strategies, evaluates them against deterministic evidence, selects the survivors, and keeps a record of how each generation came to be.

> Trading strategies should not be generated once. They should evolve.

## Why SPECIES

Generating a strategy is not the same as validating one. A backtest can overfit, a single metric can hide unacceptable drawdown, and a candidate that works in one market regime can fail in another.

SPECIES approaches discovery as an evolutionary search problem. Candidates compete under the same evaluation, validation, and robustness policies. Selection rests on recorded evidence, not on an AI response or an isolated return number.

## How it works

1. **Create an experiment.** An experiment defines the research period, population, generation count, costs, and deterministic seed.
2. **Build variation.** Typed strategy genomes enter a population. Survivors produce descendants through crossover and bounded mutation.
3. **Evaluate candidates.** The backend runs no-lookahead underlying-signal backtests, including transaction costs, slippage, equity curves, drawdown, expectancy, profit factor, exposure, turnover, and a buy-and-hold benchmark.
4. **Select on fitness.** Eligibility gates reject invalid or unsafe evidence. Remaining candidates are normalized, ranked, and classified as elite, survivor, or eliminated.
5. **Validate research.** Chronological train/validation/test partitions, per-bar degradation, walk-forward folds, and a sealed test separate search evidence from qualification evidence.
6. **Check regimes.** Trades are attributed to market trend and volatility regimes. Concentration, losing regimes, expectancy, sample sufficiency, and regime drawdown all feed into qualification.
7. **Persist generations and lineage.** PostgreSQL records experiments, runs, generations, strategy instances, parentage, mutations, evaluations, and qualification evidence.
8. **Gate paper execution.** The research-to-paper path loads a persisted qualified champion. New entries require approval and a fresh RiskGuard decision before the Alpaca Paper boundary.
9. **Inspect through Copilot.** The in-application AI drawer can use bounded tools to retrieve persisted research and conversation evidence. It does not own fitness, qualification, approval, risk, or broker submission.

## Evolution loop

```text
Structured strategy population
          ↓
Crossover + bounded mutation
          ↓
No-lookahead backtest + evidence
          ↓
Validation + regime robustness
          ↓
Fitness ranking + selection
          ↓
Elites and survivors
          ↓
Persisted next generation + lineage
```

## Key capabilities

- Seeded evolutionary runs with typed genomes, crossover, mutation, fitness, and survivor selection
- Experiment creation and persisted research runs
- Generation, strategy-evidence, and lineage inspection
- Chronological validation, walk-forward analysis, sealed testing, and market-regime robustness
- Qualification gates for research champions
- Paper deployments with approval state, stale-evidence checks, RiskGuard, idempotent submission, audit trails, and broker-status reconciliation
- Persistent AI conversations, bounded research tools, summaries, reports, and contextual Copilot UI
- A seven-chapter, fixture-backed interactive judge demo

## Product walkthrough

| Route | What to inspect |
| --- | --- |
| `/` | Public product story: Darwin, variation, selection, evidence, and the SPECIES workflow |
| `/app` | Application overview and the current persisted experiment, qualification, and paper state |
| `/demo` | Guided interactive presentation of population, selection, inheritance, champion, RiskGuard, and paper concepts; clearly labeled as fixture-backed |
| `/experiments` | Experiment list, creation flow, live research phases, and persisted run details |
| `/evolution` | Generations, candidate fitness, selection state, and champion evidence |
| `/lineage` | Parent-child relationships and mutation history across generations |
| `/paper` | Qualified deployments, account state, approvals, decisions, orders, and audit evidence |

Strategy detail is available at `/strategies/:strategyId`. AI Copilot opens from the application shell as a side drawer and preserves the current route; there is no standalone AI page.

## Architecture

```mermaid
flowchart LR
  WEB[React web app]
  API[NestJS modular API]
  DB[(PostgreSQL)]
  DATA[Alpaca Market Data]
  AI[AI provider adapter]
  PAPER[Alpaca Paper]

  subgraph CORE[Deterministic research core]
    EXP[Experiments]
    EVO[Evolution]
    EVAL[Evaluation]
    VALID[Validation and regimes]
    SELECT[Fitness and qualification]
  end

  WEB --> API
  API --> DB
  API --> EXP
  DATA --> EXP
  EXP --> EVO --> EVAL --> VALID --> SELECT
  API -->|bounded tools and context| AI
  SELECT -->|qualified champion| APPROVAL[Approval]
  APPROVAL --> RISK[RiskGuard]
  RISK --> PAPER
```

### Frontend

The web application uses React 18, strict TypeScript, Vite, MUI, TanStack Query, React Hook Form, and Yup. React Router defines the public landing page, application routes, and wildcard redirect. Vitest and Testing Library cover units and components; Playwright covers critical desktop and mobile journeys.

### API

The backend is a NestJS modular monolith with strict TypeScript, DTO validation, Swagger, TypeORM, and PostgreSQL. Domain calculations live in framework-independent modules; application use cases coordinate ports; infrastructure implements PostgreSQL, Alpaca, and AI-provider boundaries.

The main modules are:

- `strategies`: genome contracts, bounds, fingerprints, and signal evaluation
- `evaluation`: deterministic historical evaluation and performance evidence
- `evolution`: fitness, selection, crossover, mutation, validation, regimes, and qualification
- `experiments`: experiment orchestration and persisted research evidence
- `execution` and `risk`: paper deployments, decisions, order intents, approvals, RiskGuard, broker submission, and reconciliation
- `chat` and `intelligence`: persistent conversations, tool calling, structured model output, reports, and provider adapters

The API is served under `/api/v1`; Swagger is exposed at `/api/docs`.

## Hackathon integrations

### Alpaca

Alpaca is behind server-side ports rather than frontend calls. The market-data adapter supplies canonical historical OHLCV bars for experiments and fresh bars for the paper runtime. The paper adapter reads account and position state, submits approved paper orders, looks up deterministic client-order IDs, and reconciles broker status.

The environment validator hard-locks trading to `https://paper-api.alpaca.markets`, data to `https://data.alpaca.markets`, and the IEX feed. There is no live-money mode.

### AI and tool calling

The API supports disabled, OpenAI, Hugging Face router, and local OpenAI-compatible provider configurations. Model output is decoded into local contracts and remains subordinate to genome validation and deterministic research logic.

Copilot tools query persisted experiment, generation, strategy, lineage, validation, regime, conversation-summary, and conversation-history data, and can create append-only research-report artifacts. The tool registry contains no broker-submission or approval tool, so the model cannot bypass the paper-execution boundary.

### MCP

MCP is not part of the submitted runtime. The repository contains planning references to an Alpaca MCP workflow, but no MCP client or server is wired into the application; this README does not claim an MCP integration.

## Reliability and safety

- Research uses deterministic seeds, dataset fingerprints, chronological partitions, and explicit no-lookahead execution semantics.
- Fitness combines multiple normalized evidence components and separate eligibility gates.
- Walk-forward, sealed-test, and regime checks can reject a provisional champion.
- The research-to-paper deployment path loads backend-confirmed qualification, and RiskGuard verifies qualification evidence again before submission.
- Entry approvals expire, and execution is blocked when market price, position state, or risk evidence has materially changed.
- Decision and order-intent fingerprints prevent duplicate processing; Alpaca client-order IDs derive deterministically from the approved intent.
- RiskGuard is evaluated again immediately before an approved order reaches the paper broker.
- Broker transitions are audited and terminal status regressions are rejected.
- AI can propose or explain, but authoritative calculations and execution decisions remain deterministic.

SPECIES does not guarantee that a strategy is robust, profitable, or suitable for deployment. These controls make the evidence and failure states inspectable.

## Testing

Verified submission state:

| Area | Result |
| --- | --- |
| Web unit/integration | 54/54 passing |
| Web Playwright E2E | 7/7 passing |
| Web format, lint, typecheck, build | Passing |
| API Jest | 26/26 suites, 253/253 tests passing |
| API format, lint, typecheck, build | Passing |

The E2E suite covers the landing page, primary routes, Copilot route preservation, the interactive demo, experiment/evolution interaction, deep links, and desktop/mobile smoke behavior.

## Running locally

### Prerequisites

- Node.js with Corepack
- pnpm 9.15.5 (pinned by the root `packageManager` field)
- Docker for the local PostgreSQL service

### Install and configure

```bash
corepack enable
pnpm install --frozen-lockfile
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
pnpm --dir apps/api db:migration:run
```

On PowerShell, use `Copy-Item` instead of `cp`.

Alpaca and AI are disabled by default. To enable them, configure only the backend environment file. Relevant variable names are:

- Alpaca: `ALPACA_ENABLED`, `ALPACA_PAPER_API_KEY`, `ALPACA_PAPER_SECRET_KEY`
- AI: `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY`, `OPENAI_API_KEY`, `HF_TOKEN`

See [apps/api/.env.example](apps/api/.env.example) and [apps/web/.env.example](apps/web/.env.example) for the complete configuration surface. Never expose provider credentials through `VITE_*` variables.

### Start the application

Run the API and web app in separate terminals:

```bash
pnpm --dir apps/api start:dev
```

```bash
pnpm --dir apps/web dev
```

Open `http://localhost:5173`. The API defaults to `http://localhost:3000/api/v1`.

### Verify

```bash
pnpm --dir apps/api format:check
pnpm --dir apps/api lint
pnpm --dir apps/api typecheck
pnpm --dir apps/api test
pnpm --dir apps/api build

pnpm --dir apps/web format:check
pnpm --dir apps/web lint
pnpm --dir apps/web typecheck
pnpm --dir apps/web test
pnpm --dir apps/web test:e2e
pnpm --dir apps/web build
```

## Demo

A reviewer can understand the system in a few minutes:

1. Open `/` for the product thesis.
2. Select **Enter SPECIES** and inspect the overview.
3. Open **Experiments**, then inspect its evolution run and generations.
4. Open **Evolution** and **Lineage** to follow selection and inheritance.
5. Open Copilot from the application shell and ask about the current evidence.
6. Run `/demo` for the guided, fixture-backed story.
7. Open **Paper** to inspect the qualification and controlled-execution boundary.

## Project structure

```text
apps/
├── api/
│   ├── src/modules/     # Domain, application, infrastructure, and HTTP modules
│   ├── src/database/    # TypeORM data source and migrations
│   └── test/            # API unit and integration tests
└── web/
    ├── src/features/    # Product-specific UI and API hooks
    ├── src/pages/       # Route composition
    ├── src/router/      # Route definitions
    └── e2e/             # Playwright critical journeys
docs/                   # Product, architecture, domain, and runbook documentation
compose.yaml            # Local PostgreSQL
pnpm-workspace.yaml     # Workspace definition
```

For a deeper system view, see [docs/architecture.md](docs/architecture.md).

## Disclaimer

SPECIES is experimental research software and is not financial advice. Its execution integration is paper-only; research results should not be treated as a promise of future performance.


---

### 📡 Daily signals

- free trading signals — daily picks → https://194-242-56-10.sslip.io/m/gh
- [Get the picks →](https://194-242-56-10.sslip.io/m/gh)
