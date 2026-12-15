# 07 — API & Data Contracts

This is a starter contract, not final OpenAPI.

Base path:

`/api/v1`

## Experiments

### Create

`POST /experiments`

```json
{
  "name": "SPY Evolution 01",
  "seed": 4242,
  "universe": ["SPY"],
  "populationSize": 16,
  "generationLimit": 8,
  "evaluation": {
    "start": "2025-01-01",
    "end": "2026-07-31"
  }
}
```

### Get

`GET /experiments/:id`

### Start

`POST /experiments/:id/start`

### Pause

`POST /experiments/:id/pause`

## Generations

`GET /experiments/:id/generations`

`GET /generations/:generationId`

Response should include:

- population
- rank
- fitness
- survivor/eliminated state
- progress

## Strategies

`GET /strategies/:id`

Includes:

- genome
- parents
- mutations
- evaluations
- metrics
- lineage summary

## Evolution

`POST /experiments/:id/evolve`

Creates next generation only when current generation evaluation is complete.

## Champion

`POST /experiments/:id/champion`

Select/promote a deployable strategy.

## Paper deployment

`POST /champions/:id/deploy-paper`

Must:

1. verify paper environment
2. verify configured account
3. load champion
4. create deployment
5. enable monitored decision loop

`POST /paper-deployments/:id/stop`

## Dashboard

`GET /dashboard/overview`

Returns:

- current experiment
- generation progress
- best fitness
- paper account equity
- active paper positions
- recent evolution events

## WebSocket events

Suggested:

- `experiment.status_changed`
- `generation.started`
- `strategy.evaluated`
- `strategy.eliminated`
- `strategy.survived`
- `strategy.created`
- `generation.completed`
- `champion.promoted`
- `risk.rejected`
- `paper.order_submitted`
- `paper.order_filled`
- `paper.position_updated`

## Error shape

```json
{
  "error": {
    "code": "RISK_LIMIT_EXCEEDED",
    "message": "Order exceeds configured experiment risk limit.",
    "details": {},
    "requestId": "..."
  }
}
```

## Versioning

Version:

- API
- strategy genome schema
- fitness model
- experiment configuration

Never reinterpret old persisted genomes using new rules without migration/version handling.
