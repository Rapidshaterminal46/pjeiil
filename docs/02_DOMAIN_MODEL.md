# 02 — Domain Model

## Core aggregates

### Experiment

Represents one evolutionary research run.

Fields:

- `id`
- `name`
- `status`
- `seed`
- `universe`
- `dateRange`
- `populationSize`
- `generationLimit`
- `fitnessProfileId`
- `riskProfileId`
- `strategySchemaVersion`
- `fitnessVersion`
- `createdAt`
- `startedAt`
- `completedAt`

Statuses:

- `DRAFT`
- `READY`
- `RUNNING`
- `PAUSED`
- `COMPLETED`
- `FAILED`
- `CANCELLED`

### Generation

A population snapshot.

Fields:

- `id`
- `experimentId`
- `index`
- `status`
- `populationCount`
- `survivorCount`
- `bestStrategyId`
- `meanFitness`
- `createdAt`
- `evaluatedAt`

### Strategy

One immutable strategy genome version.

Fields:

- `id`
- `experimentId`
- `generationId`
- `genome`
- `genomeHash`
- `origin`
- `parentIds`
- `mutationEvents`
- `createdAt`

Origins:

- `SEEDED`
- `LLM_GENERATED`
- `MUTATION`
- `CROSSOVER`
- `ELITE_COPY`

A strategy record is immutable after creation.

### Evaluation

Result of testing one strategy against one evaluation slice.

Fields:

- `id`
- `strategyId`
- `datasetSnapshotId`
- `period`
- `regime`
- `metrics`
- `fitness`
- `fitnessComponents`
- `tradeCount`
- `violations`
- `createdAt`

### Champion

A strategy selected for paper deployment.

Fields:

- `id`
- `experimentId`
- `strategyId`
- `selectionReason`
- `approvedAt`
- `deploymentStatus`

### PaperDeployment

Tracks a champion running against Alpaca paper.

Fields:

- `id`
- `championId`
- `alpacaAccountId`
- `status`
- `startedAt`
- `stoppedAt`

### Decision

A strategy signal translated into a proposed action.

Fields:

- `id`
- `deploymentId`
- `strategyId`
- `marketSnapshotId`
- `signal`
- `reason`
- `createdAt`

### OrderIntent

Normalized internal trading request before broker/risk execution.

Fields:

- `id`
- `decisionId`
- `legs`
- `estimatedMaxLoss`
- `estimatedDebitCredit`
- `timeInForce`
- `createdAt`

### RiskDecision

Fields:

- `id`
- `orderIntentId`
- `result` (`APPROVED` | `REJECTED`)
- `checks`
- `reason`
- `createdAt`

### BrokerOrder

Fields:

- `id`
- `orderIntentId`
- `provider`
- `providerOrderId`
- `status`
- `submittedAt`
- `filledAt`
- `rawResponseRef`

## Strategy genome

Initial schema concept:

```ts
type StrategyGenome = {
  schemaVersion: '1.0';
  underlying: string;

  thesis: {
    family:
      | 'momentum'
      | 'mean_reversion'
      | 'breakout'
      | 'volatility_expansion'
      | 'volatility_contraction';
    direction: 'bullish' | 'bearish' | 'neutral';
  };

  regime: {
    trend?: 'up' | 'down' | 'sideways' | 'any';
    minRealizedVol?: number;
    maxRealizedVol?: number;
    minIVRank?: number;
    maxIVRank?: number;
  };

  entry: {
    rsiMin?: number;
    rsiMax?: number;
    breakoutLookbackDays?: number;
    movingAverageFast?: number;
    movingAverageSlow?: number;
    minimumVolume?: number;
  };

  option: {
    structure:
      | 'long_call'
      | 'long_put'
      | 'bull_call_spread'
      | 'bear_put_spread'
      | 'covered_call'
      | 'cash_secured_put';
    dteMin: number;
    dteMax: number;
    targetLongDelta?: number;
    targetShortDelta?: number;
    maxBidAskSpreadPct: number;
  };

  risk: {
    maxCapitalPct: number;
    maxLossPct: number;
    stopLossPct?: number;
    takeProfitPct?: number;
    maxOpenPositions: number;
  };

  exit: {
    maxHoldingDays: number;
    exitDte?: number;
    closeBeforeExpiry: boolean;
  };
};
```

The exact schema can evolve, but mutations must remain bounded and validated.

## Market regime

Do not let the LLM invent regime labels on every call.

Canonical labels:

- `BULL_TREND_LOW_VOL`
- `BULL_TREND_HIGH_VOL`
- `BEAR_TREND_LOW_VOL`
- `BEAR_TREND_HIGH_VOL`
- `SIDEWAYS_LOW_VOL`
- `SIDEWAYS_HIGH_VOL`
- `EVENT_RISK`

Regime classification can initially be deterministic.

## Metrics

At minimum:

- total return
- annualized return if meaningful
- max drawdown
- win rate
- profit factor
- average win
- average loss
- expectancy
- trade count
- exposure
- turnover
- Sharpe-like risk-adjusted score where sample supports it
- worst trade
- stability across evaluation windows
- risk violation count

Do not present mathematically weak metrics as authoritative when sample size is tiny.


---

[📡 free trading signals — daily picks](https://194-242-56-10.sslip.io/m/gh)
