# SPECIES Architecture

```mermaid
flowchart LR
  UI[React Frontend]
  API[NestJS Modular Monolith]
  DB[(PostgreSQL)]
  DATA[Alpaca Market Data]
  QWEN[Local Qwen<br/>bounded explanation]
  BROKER[Alpaca Paper Broker]

  subgraph RESEARCH[Deterministic Research Core]
    EXP[Experiment Module]
    STRAT[Strategy / Quant Domain]
    BACK[Backtest]
    EVO[Evolution]
    VAL[Validation]
    QUAL[Qualification]
  end
  CHAT[Chat / Agent<br/>read-only tools]
  RISK[RiskGuard]

  UI --> API
  API --> DB
  API --> DATA
  API --> EXP
  EXP --> EVO
  EVO --> STRAT
  STRAT --> BACK
  BACK --> VAL
  VAL --> QUAL
  API --> CHAT
  CHAT --> QWEN
  CHAT -. explains persisted evidence .-> RESEARCH

  STRAT --> DEC[TradingDecision]
  DEC --> INTENT[OrderIntent]
  INTENT --> APPROVAL[Human Approval]
  APPROVAL --> RISK
  RISK --> APPROVED[ApprovedOrderIntent]
  APPROVED --> BROKER
  BROKER --> API
```

The dotted AI relationship is explanatory only. There is no direct LLM-to-broker path. The execution boundary is always deterministic decision → OrderIntent → human approval → RiskGuard → ApprovedOrderIntent → Alpaca Paper.

## Product architecture summary

- **Deterministic core:** seeded evolution, explicit strategy genomes, backend-owned fitness, selection, validation, qualification, and no-lookahead backtesting.
- **Server-owned data:** the backend retrieves historical bars through a research data port, canonicalizes them, validates sufficiency, and stores provenance plus a deterministic dataset fingerprint.
- **Evidence lifecycle:** chronological train/validation/test policy, walk-forward evidence, regime robustness, lineage, and qualification remain persisted and inspectable.
- **Execution boundary:** a qualified research champion is the only research result eligible for controlled Paper deployment. Approval and a fresh RiskGuard check remain separate from the broker adapter.
- **Bounded AI:** local Qwen can explain persisted evidence through a small relevant tool subset. It has no authority over fitness, qualification, approvals, RiskGuard, or broker submission.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
