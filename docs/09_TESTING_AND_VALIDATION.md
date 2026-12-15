# 09 — Testing & Validation

## Goal

Reach kickoff with the system already technically mature, while preserving the hackathon-specific fresh-account judging evidence for the official build period.

## Test pyramid

### Unit tests

Evolution:

- seeded random generation is reproducible
- mutations respect bounds
- invalid offspring are rejected
- crossover preserves schema
- elites are not mutated
- duplicates are detected
- diversity calculation works

Fitness:

- components normalize correctly
- penalties apply
- zero-trade strategy cannot win
- catastrophic drawdown is penalized
- NaN/Infinity never enters score

Risk:

- paper-only invariant
- max allocation
- max loss
- position count
- duplicate order
- invalid/expired contract
- unsupported structure

### Integration tests

Database:

- experiment lifecycle
- immutable strategies
- lineage persistence
- evaluation persistence

AI:

- malformed JSON
- out-of-bounds mutations
- missing fields
- provider timeout

Alpaca adapter:

- account fetch
- option lookup
- order mapping
- rejection mapping
- idempotency

### End-to-end

1. create experiment
2. seed population
3. evaluate generation
4. evolve
5. inspect lineage
6. promote champion
7. paper deployment
8. broker sync
9. UI reflects state

## Pre-hackathon testing plan

### Layer A — Pure synthetic fixtures

Use local deterministic price/option fixtures.

Purpose:

- develop quickly
- run CI
- test edge cases
- no external dependency

### Layer B — Historical backtest

Use Alpaca historical stock/options data where available.

Current Alpaca documentation states historical options data is available from February 2024 onward.

Purpose:

- test evolution over many periods
- compare generations quickly
- avoid waiting days for live paper outcomes

### Layer C — Development paper account

Before kickoff, use any non-final paper account.

Test:

- actual API connectivity
- option discovery
- order lifecycle
- fills/rejections
- account sync
- retry behavior
- UI

### Layer D — Fresh hackathon paper account

At kickoff:

- create new paper account
- generate new credentials
- set `hackathon` environment
- run smoke tests
- execute judged paper activity
- preserve account ID/evidence

## Why not rely only on paper trading?

A one-week hackathon is too short to evolve many generations purely by waiting for live market outcomes.

Architecture therefore separates:

**Evolution evaluation**
= historical/simulated fast research

from

**Champion proof**
= Alpaca paper trading

This is critical.

## Backtest integrity rules

Prevent obvious overfitting:

- no future data in indicators
- no entry using a close before the close exists
- use realistic quote/bar assumptions where possible
- record fee/slippage assumptions
- keep validation windows separate
- reject strategies with tiny sample sizes
- evaluate across more than one market regime

## Paper vs historical labeling

UI must label metrics:

- `BACKTEST`
- `VALIDATION`
- `ALPACA PAPER`

Never blend them into one P&L number.

## Performance tests

Not HFT.

Focus on:

- 16–24 strategies per generation
- bounded date range
- concurrency without rate-limit chaos
- cached market data
- job recovery

## Test datasets

Maintain small deterministic fixtures:

- strong uptrend
- strong downtrend
- sideways
- volatility spike
- gap
- illiquid option
- missing quote

A strategy should not accidentally look good on every synthetic regime.

## Golden demo experiment

Before hackathon, create a known reproducible experiment with a fixed seed.

Purpose:

- demo rehearsals
- regression testing
- visual consistency

Do not submit its old paper account as judged activity.
