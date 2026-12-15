# 20 — Event-Driven Architecture

**Future contract. Do not implement during FE-001.**

## Intent

Decouple meaningful reactions without introducing distributed-system complexity.

## Initial transport

In-process event dispatch inside the NestJS modular monolith.

No Kafka, RabbitMQ, NATS or distributed broker for the hackathon unless a real requirement appears.

## Event categories

### Domain Event

A meaningful fact from the domain:

- `GenerationCompletedEvent`;
- `StrategyEliminatedEvent`;
- `ChampionSelectedEvent`.

### Application Event

A workflow/application fact such as `PaperDeploymentStartedEvent`.

### Integration Event

A stable outward-facing representation for communication outside a module/process/system when later needed.

Do not automatically expose internal domain event objects as integration contracts.

## Naming

Events are past tense. Commands request actions; events state facts.

Good: `ChampionPromotedEvent`.
Bad: `PromoteChampionEvent`.

## Example reaction

```text
ChampionPromotedEvent
        ├── Audit listener
        ├── Realtime UI listener
        └── Paper deployment workflow
```

Do not hide hard synchronous invariants behind events. Risk validation remains explicit in the trading workflow.

## Reliability

Initial in-process failures must be observable and handled clearly. If future events must survive process crashes or leave the process, introduce Outbox deliberately rather than prematurely.


---

📡 Signals: [free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
