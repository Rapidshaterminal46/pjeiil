# 06 — Agent & LLM Design

## Principle

SPECIES is agentic, but its correctness cannot depend on an LLM hallucinating valid trading instructions.

## Agent roles

Keep roles conceptual/modules rather than building five independent chatbots.

### Research Agent

Purpose:

- propose initial hypotheses/genomes
- use structured output
- remain inside allowed strategy schema

### Evolution Agent

Purpose:

- inspect parent metrics
- suggest bounded semantic mutations
- explain why a mutation may improve a weakness

The deterministic evolution engine remains authoritative.

### Analyst Agent

Purpose:

- explain generation results
- compare parent/child
- summarize weaknesses
- create judge-readable narratives

### Paper Deployment Agent

Purpose:

- observe the selected champion and current paper context
- create a `Decision`
- never bypass `RiskGuard`

## Structured output

Example mutation request:

```json
{
  "parentStrategyId": "strat_123",
  "objective": "reduce drawdown without destroying expectancy",
  "allowedPaths": [
    "option.dteMin",
    "option.dteMax",
    "risk.maxCapitalPct",
    "risk.stopLossPct"
  ],
  "bounds": {}
}
```

Expected response:

```json
{
  "hypothesis": "Reducing allocation and extending DTE may reduce sensitivity to short-lived noise.",
  "patches": [
    {
      "path": "risk.maxCapitalPct",
      "operation": "replace",
      "value": 0.03
    }
  ]
}
```

Then domain code applies/validates it.

## Prompt-injection boundary

External news/text may be untrusted.

Never allow market/news content to redefine system instructions or request tool execution.

## Explainability format

For each strategy, the analyst should be able to produce:

### Thesis

What behavior does it exploit?

### Entry

What exact conditions open a position?

### Structure

What option structure is used?

### Risk

What is maximum exposure/loss policy?

### Exit

What closes the trade?

### Evidence

What happened in evaluation?

### Weakness

Where did it fail?

### Evolution

What changed from its parents?

## Model independence

Do not hardwire the entire product to a single LLM vendor.

Environment/config selects provider.

Tests use a deterministic fake provider.

## Cost controls

Cache explanation output.

Do not call an LLM for:

- every bar
- every metric calculation
- deterministic indicator calculation
- risk checks
- order polling

LLM calls should happen at high-value boundaries:

- population creation
- semantic mutation
- explanation
- final report
