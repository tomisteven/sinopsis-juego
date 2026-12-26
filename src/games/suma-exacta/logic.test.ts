import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { generateSumaBoard, hasExactSum, type SumaExactaConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'suma-exacta')!.levels.map(
  (level) => level.config as SumaExactaConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Suma Exacta', () => {
  it('la solución de referencia siempre suma el objetivo y las fichas son válidas', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 80; iteration += 1) {
        seed += 1;
        const board = generateSumaBoard(config, mulberry32(seed));
        expect(board.tiles).toHaveLength(config.gridSize * config.gridSize);
        expect(board.tiles.every((value) => value >= 1 && value <= config.maxValue)).toBe(true);
        expect(board.solutionIndices).toHaveLength(config.solutionTiles);
        expect(new Set(board.solutionIndices).size).toBe(config.solutionTiles);
        const sum = board.solutionIndices.reduce((total, index) => total + board.tiles[index], 0);
        expect(sum).toBe(board.target);
        expect(board.target).toBeGreaterThan(0);
        expect(hasExactSum(board.tiles, board.target)).toBe(true);
        // Ninguna ficha suelta debe resolver el objetivo por sí sola.
        expect(board.tiles.filter((value) => value === board.target)).toHaveLength(0);
      }
    }
  });

  it('hasExactSum detecta subconjuntos correctamente', () => {
    expect(hasExactSum([2, 3, 5, 9], 10)).toBe(true);
    expect(hasExactSum([2, 3, 5, 9], 1)).toBe(false);
    expect(hasExactSum([4, 4, 4], 8)).toBe(true);
    expect(hasExactSum([4, 4, 4], 12)).toBe(true);
    expect(hasExactSum([], 0)).toBe(true);
    expect(hasExactSum([5], 3)).toBe(false);
  });
});
