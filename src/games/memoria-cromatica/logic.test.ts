import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { generateCromaticaRound, scoreCromatica, type CromaticaConfig } from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


function hueOf(hsl: string): number {
  return Number(/^hsl\((\d+)/.exec(hsl)![1]);
}

describe('Memoria Cromática', () => {
  it('tiene 300 partidas (30 niveles × 10) con grillas, rondas y cambios cada vez más sutiles', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].gridSize).toBe(2);
    expect(configs[configs.length - 1].gridSize).toBe(4);
    expect(configs[configs.length - 1].rounds).toBeGreaterThan(configs[0].rounds);
    expect(configs[configs.length - 1].showMs).toBeLessThan(configs[0].showMs);
    expect(configs[configs.length - 1].hueShift).toBeLessThan(configs[0].hueShift);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
  });

  it('genera grillas donde exactamente una casilla tiene un color distinto', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 20; iteration += 1) {
        seed += 1;
        const round = generateCromaticaRound(config, mulberry32(seed * 29 + 3));
        const count = config.gridSize * config.gridSize;
        expect(round.tiles).toHaveLength(count);
        expect(round.changedIndex).toBeGreaterThanOrEqual(0);
        expect(round.changedIndex).toBeLessThan(count);
        expect(round.tiles[round.changedIndex]).toBe(round.changedColor);
        expect(round.tiles.filter((_, index) => index !== round.changedIndex).every((tile) => tile === round.baseColor)).toBe(true);
        expect(round.baseColor).toMatch(/^hsl\(\d+ \d+% \d+%\)$/);
        expect(round.changedColor).toMatch(/^hsl\(\d+ \d+% \d+%\)$/);
        expect(round.changedColor).not.toBe(round.baseColor);
        const diff = Math.abs(hueOf(round.changedColor) - hueOf(round.baseColor));
        const circular = Math.min(diff, 360 - diff);
        expect(circular === config.hueShift || circular === 0).toBe(true);
      }
    }
  });

  it('puntúa por aciertos y tiempo restante', () => {
    expect(
      scoreCromatica({ correctRounds: 10, totalRounds: 10, remainingMs: 60_000, timeLimitMs: 60_000 }),
    ).toBe(1000);
    expect(
      scoreCromatica({ correctRounds: 10, totalRounds: 10, remainingMs: 0, timeLimitMs: 60_000 }),
    ).toBe(650);
    expect(
      scoreCromatica({ correctRounds: 5, totalRounds: 10, remainingMs: 30_000, timeLimitMs: 60_000 }),
    ).toBe(325 + 175);
    expect(
      scoreCromatica({ correctRounds: 0, totalRounds: 10, remainingMs: 0, timeLimitMs: 60_000 }),
    ).toBe(0);
  });

  it('tolera configuraciones personalizadas', () => {
    const config: CromaticaConfig = {
      rounds: 2,
      gridSize: 3,
      showMs: 1000,
      timeLimitMs: 20_000,
      hueShift: 40,
    };
    const round = generateCromaticaRound(config, mulberry32(99));
    expect(round.tiles).toHaveLength(9);
    expect(new Set(round.tiles).size).toBe(2);
  });
});
