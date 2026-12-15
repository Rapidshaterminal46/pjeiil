# 22 — Overview Screen Spec

This is the only product page to be fully implemented in FE-001.

## Purpose

Give the user a fast mental model of the active evolutionary experiment.

## A. Context header

Show experiment name, underlying universe, current generation and experiment state. Do not put a huge marketing hero inside the application.

## B. Fitness trajectory

The main analytical surface should answer whether best/median fitness is improving across generations.

Fixture data is allowed, but the visualization must look like a production research tool rather than a placeholder admin chart.

## C. Population summary

Show population size, survivors, eliminated, offspring and diversity as one cohesive population surface. Avoid five identical KPI cards.

## D. Champion preview

The champion is visually distinctive but restrained. Show strategy ID, family, options structure, fitness, return, drawdown, ancestry and generation.

Use the Origin Labs gold accent for champion emphasis.

## E. Evolution event stream

Examples:

- Generation 06 evaluation completed;
- S-061 promoted to elite;
- S-068 eliminated;
- S-074 created from S-061 × S-067;
- `risk.maxCapitalPct` mutated 5% → 3%.

This is an audit/research timeline, not chat UI.

## Initial fixture contracts

```ts
interface ExperimentOverview {
  readonly id: string;
  readonly name: string;
  readonly symbols: readonly string[];
  readonly currentGeneration: number;
  readonly generationLimit: number;
  readonly status: ExperimentStatus;
}

interface FitnessPoint {
  readonly generation: number;
  readonly best: number;
  readonly median: number;
}

interface PopulationSummary {
  readonly total: number;
  readonly survivors: number;
  readonly eliminated: number;
  readonly offspring: number;
  readonly diversity: number;
}

interface ChampionSummary {
  readonly strategyId: string;
  readonly generation: number;
  readonly family: string;
  readonly structure: string;
  readonly fitness: number;
  readonly returnPct: number;
  readonly maxDrawdownPct: number;
  readonly parentIds: readonly string[];
}
```

## UX success criterion

A screenshot should still look unmistakably like an evolutionary strategy research interface even if the word SPECIES is hidden.


---

📡 free trading signals — daily picks → [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
