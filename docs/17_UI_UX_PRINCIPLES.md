# 18 — UI / UX Principles

## 1. Evolution is the interface identity

A normal trading dashboard revolves around price charts. SPECIES revolves around generations, populations, lineage, inheritance, survival and fitness progression.

## 2. One primary hierarchy per page

Do not generate a generic dashboard made of four KPI cards, three charts and two tables simply because dashboards often look that way.

## 3. Overview question

> Is this experiment evolving toward a stronger champion?

Priority:

1. active experiment + generation;
2. fitness trajectory;
3. population/survival state;
4. current champion;
5. evolution event timeline.

## 4. Evolution Lab question

> What survived, what was eliminated, and what was created?

The user should understand:

```text
population -> fitness -> selection -> parents -> crossover/mutation -> offspring
```

## 5. Lineage question

> Where did this strategy come from?

Lineage will be the signature visualization. Nodes are strategies, edges represent inheritance. Selection reveals parents, inherited traits, mutations, fitness delta and generation.

## 6. Strategy detail question

> Why is this candidate strong or weak?

Show thesis, genome, performance, risk, parent comparison, mutation history and evaluation evidence.

## 7. Paper trading question

> Is the champion really executing through Alpaca paper trading?

Always visibly label: **ALPACA PAPER — SIMULATED FUNDS**.

Never visually merge backtest P&L and paper P&L into one ambiguous metric.

## 8. Progressive disclosure

Summary first, key traits second, full genome later. Do not dump raw JSON on users.

## 9. Metrics require context

Bad: `+18.2%`

Good: `+18.2% Backtest Return · Validation Window`

## 10. States are designed

Every major surface needs loading, empty, error and ready states. Never render unexplained blank regions.

## 11. Accessibility

Visible focus, adequate contrast, semantic markup, icon + text for important meaning, reduced-motion support, and never use color as the sole signal.

## 12. Generic AI dashboard rejection test

If the SPECIES logo disappeared, the page should still be recognizable as an evolutionary strategy research product because of its lineage/population language and interaction model.


---

📡 daily picks: [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
