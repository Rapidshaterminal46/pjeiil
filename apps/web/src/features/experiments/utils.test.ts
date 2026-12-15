import { describe, expect, it } from 'vitest';
import type { ExperimentFormValues } from './interfaces';
import { createInitialPopulation, getInitialGenomeIdentity } from './utils';

const createValues = (populationSize: number, seed: number): ExperimentFormValues => ({
  name: 'Manual research configuration',
  symbols: ['SPY'],
  evaluationStart: '2020-01-01',
  evaluationEnd: '2025-07-01',
  timeframe: '1Day',
  populationSize,
  generationCount: 4,
  seed,
  strategyFamilies: ['MOMENTUM', 'MEAN_REVERSION', 'BREAKOUT', 'VOLATILITY'],
  optionStructures: ['BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD'],
  riskPreset: 'BALANCED',
  fitnessPreset: 'BALANCED',
  initialCapital: 100000,
  transactionCostBps: 5,
  slippageBps: 2,
});

describe('deterministic initial population generation', () => {
  it.each([1, 42, 4242, 9999])('generates valid unique populations for seed %s', (seed) => {
    const population = createInitialPopulation(createValues(16, seed));
    const identities = new Set(population.map(getInitialGenomeIdentity));
    expect(population).toHaveLength(16);
    expect(identities.size).toBe(16);
    population.forEach((genome) => {
      expect(genome.underlying).toBe('SPY');
      expect(genome.entry.rsi.min).toBeLessThan(genome.entry.rsi.max);
      expect(genome.entry.movingAverage.fastPeriod).toBeLessThan(
        genome.entry.movingAverage.slowPeriod,
      );
      expect(genome.option.minDte).toBeLessThanOrEqual(genome.option.maxDte);
      expect(genome.exit.exitDte).toBeLessThan(genome.option.maxDte);
      expect(['momentum', 'mean_reversion', 'breakout', 'volatility_expansion']).toContain(
        genome.thesis.family,
      );
      expect(['bull_call_spread', 'bear_put_spread']).toContain(genome.option.structure);
    });
  });

  it.each([8, 16, 24, 64])('honors requested population size %s', (populationSize) => {
    expect(createInitialPopulation(createValues(populationSize, 4242))).toHaveLength(
      populationSize,
    );
  });

  it('is deterministic for the same configuration', () => {
    const values = createValues(16, 4242);
    expect(createInitialPopulation(values)).toEqual(createInitialPopulation(values));
  });
  it('creates family-specific entry semantics', () => {
    const base = createValues(12, 4242);

    const meanReversion = createInitialPopulation({
      ...base,
      strategyFamilies: ['MEAN_REVERSION'],
    });

    meanReversion.forEach((genome) => {
      expect(genome.thesis.family).toBe('mean_reversion');
      expect(genome.entry.rsi.enabled).toBe(true);
      expect(genome.entry.momentum.enabled).toBe(false);
      expect(genome.entry.breakout.enabled).toBe(false);
      expect(genome.entry.movingAverage.enabled).toBe(false);
    });

    const breakout = createInitialPopulation({
      ...base,
      strategyFamilies: ['BREAKOUT'],
    });

    breakout.forEach((genome) => {
      expect(genome.thesis.family).toBe('breakout');
      expect(genome.entry.breakout.enabled).toBe(true);
    });

    const volatility = createInitialPopulation({
      ...base,
      strategyFamilies: ['VOLATILITY'],
    });

    volatility.forEach((genome) => {
      expect(genome.thesis.family).toBe('volatility_expansion');
      expect(genome.entry.volatility.minimumAtrPct).toBeDefined();
      expect(genome.entry.rsi.enabled).toBe(false);
      expect(genome.entry.breakout.enabled).toBe(false);
    });
  });
});
