# 00 — Product Vision

## Name

**SPECIES**

The name comes from the central vocabulary of Charles Darwin's *On the Origin of Species*. The product metaphor is evolutionary selection: a population of strategies competes under environmental conditions, weak candidates are removed, and stronger descendants inherit and mutate useful traits.

## One-line pitch

**SPECIES evolves options-trading strategies, tests them, selects survivors, and promotes the strongest candidates into Alpaca paper trading.**

## Problem

Most retail algorithmic-trading experimentation has one of two failure modes:

1. a person manually tweaks parameters until a backtest looks good;
2. an "AI trading agent" produces opaque trade recommendations with weak reproducibility.

Both make it hard to answer:

- Why does this strategy exist?
- What changed between versions?
- Did performance improve because of luck or because of a meaningful mutation?
- Does it survive different market regimes?
- Can we reproduce the result?
- What exact evidence justified a paper trade?

## Product insight

Treat a trading strategy as a **genome**.

A genome is a bounded, machine-readable strategy definition:

- universe / underlying
- regime filters
- entry rules
- options structure
- strike-selection rule
- DTE rule
- risk allocation
- stop/exit rules
- cooldown
- execution constraints

A population contains many different genomes.

The platform repeatedly performs:

`generate -> evaluate -> score -> select -> mutate/crossover -> re-evaluate`

The result is an evolutionary search process whose history can be inspected.

## The "wow" moment

The demo should visibly show this transformation:

### Generation 0

- 16 candidates
- noisy performance
- several large drawdowns
- low robustness

### Generation N

- descendants share traits from successful parents
- average fitness improves
- risk violations decrease
- one champion emerges

Then:

**PROMOTE TO PAPER**

The champion is deployed through Alpaca, executes an options paper trade, and the UI shows the complete reason/risk/order trail.

## Product principles

### 1. Evidence over vibes

No "AI thinks NVDA will moon."

Every score and trade must have measurable inputs.

### 2. Multi-objective fitness

Profit alone is not fitness.

A candidate should be rewarded for:

- return
- drawdown control
- consistency
- trade efficiency
- robustness across periods/regimes

It should be penalized for:

- excessive drawdown
- insufficient sample size
- unstable performance
- risk violations
- overly complex rules
- excessive turnover

### 3. LLM is a bounded creative component

The LLM is useful for generating hypotheses and explaining results.

It is not the risk engine and not the broker.

### 4. Reproducibility

Experiments have:

- seed
- dataset version
- code/config version
- fitness version
- strategy schema version

### 5. Human-readable lineage

A child should be explainable:

> Child S-42 inherited the bullish debit-spread structure from S-08, inherited the volatility gate from S-11, and mutated DTE from 14–21 to 21–35.

## Target user after hackathon

Initial:

- developer
- quant hobbyist
- systematic trader
- fintech builder
- educator/researcher

Possible later positioning:

> "Evolutionary strategy research workspace."

## Monetization hypothesis after hackathon

Not part of judging-critical MVP, but architecture should not block it.

Potential tiers:

- Free: limited experiments + paper mode
- Pro: more generations, saved experiments, scheduled evaluation
- Team: shared research workspaces
- API: evolutionary search as a service

Do not implement billing during the hackathon.

## Safety/product boundary

For the hackathon, the product is a research and paper-trading tool.

Do not market the MVP as:

- guaranteed returns
- risk-free
- autonomous wealth manager
- financial adviser
- live-money profit engine

Use clear paper/simulation labels in the UI.


---

📡 Signals: [free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
