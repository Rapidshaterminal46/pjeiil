# SPECIES Submission Draft

## Project name

SPECIES

## Tagline

Strategies evolve. Selection decides.

## One-line description

SPECIES is a deterministic quantitative research lab that evolves, evaluates, validates, and safely prepares strategy candidates for Alpaca Paper deployment.

## Problem

Trading prototypes often collapse research, prediction, and execution into one opaque AI interaction. That makes it difficult to reproduce a result, understand why a candidate survived, or know which system is responsible for a decision.

## Solution

SPECIES treats research as an evolutionary evidence pipeline. Structured strategy genomes are evaluated on server-owned historical data, selected across generations, traced through lineage, and tested through validation and regime robustness before any Paper deployment is possible.

## How it works

1. Create an explicit, seeded experiment.
2. Retrieve and fingerprint historical data on the server.
3. Evolve populations through evaluation, fitness, selection, crossover, and mutation.
4. Inspect generations, strategies, lineage, validation, and qualification evidence.
5. Allow only a naturally qualified research champion to enter the Paper workspace.

## How Alpaca is used

Alpaca provides server-side historical market data and the isolated Paper broker boundary. Credentials never reach the frontend. Pre-kickoff preparation contains no judged account activity and no submitted Paper order.

## How AI is used

SPECIES AI is a read-only quant research copilot. It explains persisted evidence and orchestrates bounded research tools. It does not calculate fitness, decide qualification, approve an action, invoke RiskGuard, or submit a broker order.

## Safety

The critical path is TradingDecision → OrderIntent → Human Approval → RiskGuard → ApprovedOrderIntent → Alpaca Paper. HOLD is presented as intentional no action. A broker acceptance is not treated as a fill.

## Technical highlights

- NestJS modular monolith with PostgreSQL persistence
- React/TypeScript frontend with TanStack Query
- Server-owned historical dataset orchestration
- Dataset provenance and deterministic fingerprinting
- Seeded evolution and chronological, no-lookahead research semantics
- Walk-forward and regime robustness evidence
- Bounded local Qwen explanation layer
- Paper-only, human-gated execution boundary

## What makes SPECIES unique

SPECIES makes the division of responsibility visible: deterministic engines own quantitative truth, RiskGuard owns execution safety, Alpaca owns broker state, and AI explains the evidence. The current real run preserves a `walk_forward_failed` result rather than manufacturing a champion.

## Hackathon activity note

Fresh hackathon-specific Alpaca Paper account evidence, screenshots, and any legitimate paper activity will be added after kickoff. No final judged Paper account has been created for pre-hackathon preparation.


---

📡 Signals: [free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
