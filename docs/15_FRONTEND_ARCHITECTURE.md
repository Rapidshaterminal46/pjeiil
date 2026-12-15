# 16 — Frontend Architecture

## Stack

- React
- TypeScript strict
- Vite
- React Router
- MUI
- MUI `styled()`
- TanStack Query for server state
- Redux Toolkit only for truly global client state
- React Hook Form + Yup when forms are introduced

## Target structure

```text
src/
├── app/
│   ├── providers/
│   ├── App.tsx
│   └── index.ts
├── router/
│   ├── Router.tsx
│   ├── paths.ts
│   ├── routes.tsx
│   └── index.ts
├── layouts/
│   └── AppLayout/
├── pages/
│   ├── OverviewPage/
│   ├── ExperimentsPage/
│   ├── EvolutionPage/
│   ├── LineagePage/
│   ├── StrategyPage/
│   └── PaperTradingPage/
├── features/
│   ├── experiments/
│   ├── evolution/
│   ├── lineage/
│   ├── strategies/
│   └── paperTrading/
├── components/
│   ├── AppButton/
│   ├── AppCard/
│   ├── Metric/
│   ├── StatusBadge/
│   ├── PageHeader/
│   └── EmptyState/
├── services/
│   └── api/
├── store/
├── hooks/
├── theme/
├── constants/
├── utils/
├── types/
└── assets/
```

Do not create empty folders just to match the diagram. Create boundaries as they become real.

## `app/`

Composition root: providers and application bootstrapping. No feature implementation.

## `router/`

Route declarations, path constants and routing utilities. Route strings must not be scattered as magic strings.

## `layouts/`

Application frame: navigation, top context area and main viewport. Layouts should not own feature data-fetching logic.

## `pages/`

Thin route-level composition.

Pages may:

- read route params;
- compose feature blocks;
- provide page-level layout;
- connect feature states.

Pages must not:

- call APIs directly;
- implement trading/evolution calculations;
- become giant components;
- duplicate feature components.

## `features/`

SPECIES-specific behavior and product UI.

A feature may contain `components`, `hooks`, `services`, `interfaces`, `constants`, `utils` as needed. Do not create unused subfolders.

## `components/`

Reusable presentation/design-system components without SPECIES orchestration.

`StatusBadge` can be shared. A component specifically modeling a generation survivor belongs inside `features/evolution`.

## API and server-state boundaries

The shared `src/api/` client owns the provider-neutral HTTP mechanics: the configured
`VITE_API_BASE_URL`, JSON transport, bounded timeouts, cancellation and safe error normalization.
Every external response begins as `unknown` and is decoded at a feature API boundary.

Feature-local `api/` folders own transport contracts, endpoint functions and TanStack Query hooks.
React components never call `fetch` directly and do not import backend classes.

```text
Components
    â†“
Feature hooks
    â†“
TanStack Query
    â†“
Feature API client + response decoder
    â†“
Shared HTTP client
    â†“
SPECIES API
```

Query keys live in one typed factory module. Mutations invalidate only related resource families.
Active research runs and non-terminal paper state may poll at bounded intervals; completed research
and terminal orders do not poll forever. The browser observes paper execution state and never acts as
the market runtime.

## `store/`

Redux Toolkit only for genuinely global client state. Do not mirror TanStack Query server data into Redux.

## Public feature API

Prefer feature barrel exports.

Good:

```ts
import { EvolutionSummary } from '@/features/evolution';
```

Avoid unrelated features reaching into deep private paths.

## Dependency direction

Pages -> Features -> Shared components/services/utils.

Shared components must not depend on product features. Avoid circular dependencies.

## Server-data flow

```text
API
 ↓
service/query function
 ↓
TanStack Query
 ↓
feature hook/component
 ↓
page composition
```

Overview uses persisted backend data. Empty and unavailable responses render explicit UI states and
never fall back to the S-061 fixture. Fixtures remain isolated to the explicitly labeled Demo Mode and
pages that have not yet entered their focused integration task.

## Truth ownership

- The Research API owns quantitative experiment, evolution, fitness, validation and qualification truth.
- The Paper API/backend owns Alpaca PAPER account, position, deployment and order-state truth.
- AI analysis is a safe explanation contract containing conclusion, tools, evidence references and
  deterministic evidence.
- The frontend owns presentation only; it does not recalculate fitness, qualification or RiskGuard results.

The shared SPECIES AI Copilot may label this material "AI Analysis", "AI Reasoning", "Evidence", or
"Why this happened". It must never claim to expose private model chain-of-thought. Only the final
conclusion, tool names, source references, deterministic evidence and safe decision trace are displayable.

The application shell owns a lightweight typed AI context and Copilot open state. Chat conversations,
cursor-paginated messages and report artifacts remain TanStack Query server state. Contextual actions send
stable real-research references only; fixture-backed views do not attach their records to persisted chat.
Opening a page or the Copilot never invokes the agent. One explicit user send creates one non-retried agent
mutation, and the UI does not simulate token streaming or tool activity that the backend did not return.

## Security

The frontend receives no Alpaca, OpenAI or Hugging Face credentials. All broker and model secrets are
backend-only. Approval mutations send exact approval identifiers; paper runtime mutations send existing
deployment, approval or audit identifiers and never accept a generic browser-created order payload.

## Forms

When introduced: React Hook Form + Yup, explicit typed schema, no ad-hoc duplicated validation.

## MUI rule

Use reusable `styled()` components and theme tokens. `sx` is forbidden in authored frontend code. Do not use authored inline styles except genuine computed SVG/browser API requirements. Frontend source must pass Prettier `format:check`; keep JSX and complex props human-readable.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
