# 08 — Frontend UX

## Visual direction

The product should feel like:

- evolutionary laboratory
- quant research tool
- premium technical dashboard

Not:

- crypto casino
- neon meme-trading app
- generic chatbot

## Core navigation

- Overview
- Experiments
- Evolution
- Lineage
- Paper Trading
- Audit

## 1. Overview

Hero:

**SPECIES**
`Strategies evolve. Selection decides.`

Cards:

- Active experiment
- Current generation
- Best fitness
- Population diversity
- Paper equity
- Active champion

Main visualization:

**Fitness over generations**

Secondary:

**Population survival**

Recent event stream:

- strategy evaluated
- candidate eliminated
- mutation created
- champion changed
- paper order event

## 2. Experiment Builder

Simple wizard:

### Market

- underlying(s)
- date range

### Population

- size
- generations
- seed

### Strategy families

- momentum
- mean reversion
- breakout
- volatility

### Risk

- conservative / balanced / experimental

### Start

Show exact experiment config before running.

## 3. Evolution Lab

This is the signature screen.

Top:

`Generation 04 / 08`

Population cards:

- strategy ID
- family
- option structure
- fitness
- return
- drawdown
- status

Statuses:

- evaluating
- survivor
- elite
- eliminated
- offspring

Main interaction:

click strategy -> inspect genome and ancestry.

## 4. Lineage

Graph:

```text
S01 ─────┐
         ├── S17 ───┐
S08 ─────┘          ├── S31 ★
                    │
S11 ─────────────────┘
```

Selecting edge/child shows:

- inherited blocks
- mutation events
- fitness change

This is probably the strongest visual differentiator.

## 5. Strategy Detail

Tabs:

- Genome
- Performance
- Trades
- Lineage
- Explanation

Top comparison:

`Parent -> Child`

Show changed genes only.

Example:

- DTE `14–21 -> 21–35`
- Max capital `5% -> 3%`
- Long delta `0.55 -> 0.60`

## 6. Paper Trading

Clearly label:

**ALPACA PAPER — SIMULATED FUNDS**

Display:

- account ID partially masked
- equity
- buying power
- champion
- active positions
- orders
- P&L
- last sync
- MCP/CLI verification status

## 7. Judge Mode

Add a deterministic presentation route:

`/demo`

It guides judges through:

1. what problem
2. generation 0
3. evolution
4. champion
5. Alpaca paper execution
6. evidence

This avoids judges getting lost in the full app.

## Empty/error states

Never show blank charts.

Examples:

- "No generation evaluated yet."
- "Market is closed; paper deployment is monitoring only."
- "Alpaca sync failed. Last successful sync: ..."
- "This strategy was rejected by RiskGuard."

## Fake data

Allowed for UI development only.

Every demo fixture must be clearly separated from hackathon-account data.

Final judge mode must distinguish:

- historical simulation
- live/current paper activity
