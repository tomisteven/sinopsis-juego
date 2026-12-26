import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  generateTablaBoard,
  partialTablaScore,
  scoreTabla,
  type TablaConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'tabla-veloz')!.levels.map(
  (level) => level.config as TablaConfig,
);

// Muestra representativa de las 300 partidas (una cada 20 + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Tabla Veloz', () => {
  it('cada tablero es una permutación exacta de 1 a n²', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 25; seed += 1) {
        const board = generateTablaBoard(config.size, mulberry32(seed));
        const total = config.size * config.size;
        expect(board).toHaveLength(total);
        expect([...board].sort((a, b) => a - b)).toEqual(
          Array.from({ length: total }, (_, index) => index + 1),
        );
      }
    }
  });

  it('puntúa con bonus de tiempo y precisión', () => {
    expect(scoreTabla({ remainingMs: 40_000, timeLimitMs: 40_000, errors: 0 })).toBe(1000);
    expect(scoreTabla({ remainingMs: 0, timeLimitMs: 40_000, errors: 5 })).toBe(300);
    const clean = scoreTabla({ remainingMs: 20_000, timeLimitMs: 40_000, errors: 0 });
    const withErrors = scoreTabla({ remainingMs: 20_000, timeLimitMs: 40_000, errors: 2 });
    expect(clean).toBe(775);
    expect(withErrors).toBe(675);
    expect(scoreTabla({ remainingMs: 20_000, timeLimitMs: 40_000, errors: 10 })).toBe(525);
  });

  it('la puntuación parcial es proporcional y nunca supera 300', () => {
    expect(partialTablaScore(0, 16)).toBe(0);
    expect(partialTablaScore(8, 16)).toBe(150);
    expect(partialTablaScore(16, 16)).toBe(300);
    expect(partialTablaScore(30, 16)).toBe(300);
    expect(partialTablaScore(5, 0)).toBe(0);
  });
});
