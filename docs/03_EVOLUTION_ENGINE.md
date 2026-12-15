# 03 — Evolution Engine

This is the heart of SPECIES.

## Objective

Search a bounded strategy space without reducing the product to parameter brute force or unconstrained LLM guessing.

## Pipeline

```text
Seed Population
      |
      v
Validate Genomes
      |
      v
Evaluate
      |
      v
Compute Fitness
      |
      v
Rank
      |
      +-------> Preserve Elites
      |
      v
Select Parents
      |
      +-------> Crossover
      |
      +-------> Mutation
      |
      v
Validate + Deduplicate
      |
      v
Next Generation
```

## Generation 0

Generation 0 may combine:

- hand-authored seeds
- deterministic random genomes within bounds
- LLM-proposed genomes that pass schema validation

Recommended hackathon population: 12–24 strategies.

Do not start with hundreds.

## Selection

Start with a simple robust policy:

- top 20%: elite survivors copied unchanged
- middle candidates: eligible as parents with fitness-weighted probability
- bottom 30%: eliminated
- diversity guard prevents all offspring collapsing into one genome family

Alternative later:

- tournament selection
- Pareto-front selection

## Mutation

Mutation operates on explicit genes.

Examples:

- `dteMin: 14 -> 21`
- `targetLongDelta: 0.55 -> 0.60`
- `rsiMin: 55 -> 58`
- `maxCapitalPct: 0.05 -> 0.04`
- `structure: long_call -> bull_call_spread`

Mutation constraints:

- every gene has allowed bounds
- mutation magnitude is capped
- invalid combinations are rejected
- risk-related genes have stricter caps
- mutation event is persisted

Example event:

```json
{
  "type": "NUMERIC_SHIFT",
  "path": "option.targetLongDelta",
  "from": 0.55,
  "to": 0.60,
  "reason": "bounded_random_mutation"
}
```

## Crossover

Crossover should exchange coherent groups, not random JSON properties.

Example blocks:

- thesis block
- regime block
- entry block
- option block
- risk block
- exit block

Child:

- entry from Parent A
- option structure from Parent B
- risk block from the safer parent
- bounded mutation afterward

## LLM mutation

LLM mutation is optional enhancement, not the core algorithm.

Prompt receives:

- parent genome
- parent metrics
- weaknesses
- allowed mutable fields
- strict schema
- bounds

Expected output:

- candidate genome JSON
- concise mutation hypothesis

Then:

1. parse
2. schema validate
3. domain validate
4. risk validate
5. dedupe
6. accept/reject

## Fitness

Avoid:

`fitness = P&L`

Recommended v1 normalized composite:

```text
fitness =
  + 0.30 * returnScore
  + 0.25 * drawdownScore
  + 0.15 * consistencyScore
  + 0.15 * robustnessScore
  + 0.10 * expectancyScore
  + 0.05 * efficiencyScore
  - riskViolationPenalty
  - complexityPenalty
  - insufficientSamplePenalty
```

Exact coefficients belong in versioned configuration.

### Why multi-objective?

A strategy returning +20% with -35% drawdown should not automatically defeat a +12% strategy with -6% drawdown.

## Robustness

For hackathon credibility, do not optimize and score on exactly the same time slice.

Suggested structure:

- development/train windows
- validation windows
- walk-forward-like slices
- regime-separated slices

A candidate should receive a robustness component for surviving more than one period/regime.

## Diversity score

Evolution can converge too quickly.

Track distance between genomes based on:

- different family
- different option structure
- parameter distance
- regime-filter difference

If population diversity falls under a threshold:

- increase mutation rate
- inject a few new random/LLM candidates

## Stopping conditions

Stop when one occurs:

- generation limit reached
- evaluation budget reached
- no meaningful fitness improvement for N generations
- diversity collapse cannot recover
- user stops experiment

## Champion selection

Champion is not necessarily raw rank #1.

Champion eligibility:

- minimum trade sample
- no hard risk violations
- minimum robustness
- valid options structure
- deployable on current Alpaca paper capabilities
- acceptable liquidity filters
- fitness above threshold

## Explainability

For every promoted candidate, generate:

- ancestry summary
- strongest inherited traits
- mutations that materially changed score
- best/worst evaluation windows
- known weaknesses
- paper-deployment constraints

This is a major demo surface.


---

[📡 free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
