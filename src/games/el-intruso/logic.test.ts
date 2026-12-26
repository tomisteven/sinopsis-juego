import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { generateIntrusoRound, scoreIntruso } from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


describe('El Intruso', () => {
  it('tiene 300 partidas (30 niveles × 10) con grillas, rondas y tiempo crecientes', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].gridSize).toBe(4);
    expect(configs[configs.length - 1].gridSize).toBe(36);
    expect(configs[configs.length - 1].rounds).toBeGreaterThan(configs[0].rounds);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
  });

  it('genera grillas con exactamente un símbolo distinto y dimensiones correctas', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 20; iteration += 1) {
        seed += 1;
        const round = generateIntrusoRound(config, mulberry32(seed * 37 + 5));
        expect(round.tiles).toHaveLength(config.gridSize);
        expect(round.oddIndex).toBeGreaterThanOrEqual(0);
        expect(round.oddIndex).toBeLessThan(config.gridSize);
        expect(round.columns * round.rows).toBe(config.gridSize);
        expect(round.columns).toBeGreaterThanOrEqual(2);
        const odd = round.tiles[round.oddIndex];
        const others = round.tiles.filter((_, index) => index !== round.oddIndex);
        expect(new Set(others).size).toBe(1);
        expect(others[0]).not.toBe(odd);
      }
    }
  });

  it('puntúa por rondas, tiempo y errores', () => {
    expect(
      scoreIntruso({
        roundsCompleted: 8,
        totalRounds: 8,
        mistakes: 0,
        remainingMs: 40_000,
        timeLimitMs: 40_000,
      }),
    ).toBe(1000);
    expect(
      scoreIntruso({
        roundsCompleted: 4,
        totalRounds: 8,
        mistakes: 2,
        remainingMs: 20_000,
        timeLimitMs: 40_000,
      }),
    ).toBe(350 + 150 - 20);
    expect(
      scoreIntruso({
        roundsCompleted: 0,
        totalRounds: 8,
        mistakes: 50,
        remainingMs: 0,
        timeLimitMs: 40_000,
      }),
    ).toBe(0);
  });

  it('los umbrales de estrellas son crecientes y alcanzables', () => {
    for (const level of LEVELS) {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });
});
