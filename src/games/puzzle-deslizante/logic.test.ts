import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  canSlide,
  countPlaced,
  generateScramble,
  getMovableTiles,
  isSolved,
  manhattanDistance,
  partialDeslizanteScore,
  scoreDeslizante,
  slideTile,
  solvedBoard,
  type DeslizanteConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'puzzle-deslizante')!.levels.map(
  (level) => level.config as DeslizanteConfig,
);

// Muestra representativa de las 300 partidas (una cada 20 + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

function inversions(tiles: readonly number[]): number {
  const values = tiles.filter((value) => value !== 0);
  let count = 0;
  for (let i = 0; i < values.length; i += 1) {
    for (let j = i + 1; j < values.length; j += 1) {
      if (values[i] > values[j]) count += 1;
    }
  }
  return count;
}

/** Criterio clásico de solubilidad para puzzles deslizantes. */
function isSolvable(tiles: readonly number[], size: number): boolean {
  const inv = inversions(tiles);
  if (size % 2 === 1) return inv % 2 === 0;
  const blankRowFromBottom = size - Math.floor(tiles.indexOf(0) / size);
  return (inv + blankRowFromBottom) % 2 === 1;
}

describe('Puzzle Deslizante', () => {
  it('el tablero resuelto está ordenado y no admite movimientos desde la esquina', () => {
    const solved3 = solvedBoard(3);
    expect(solved3).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 0]);
    expect(isSolved(solved3)).toBe(true);
    expect(isSolved(solvedBoard(4))).toBe(true);
    expect(getMovableTiles(solved3, 3).sort((a, b) => a - b)).toEqual([5, 7]);
    expect(isSolved([1, 2, 3, 4, 5, 6, 8, 7, 0])).toBe(false);
  });

  it('los movimientos son legales, reversibles y conservan la solubilidad', () => {
    const board = [1, 2, 3, 4, 5, 6, 0, 7, 8];
    expect(canSlide(board, 3, 3)).toBe(true);
    expect(canSlide(board, 3, 0)).toBe(false);
    const moved = slideTile(board, 3, 3);
    expect(moved).toEqual([1, 2, 3, 0, 5, 6, 4, 7, 8]);
    expect(slideTile(moved, 3, 6)).toEqual(board);
    expect(slideTile(board, 3, 0)).toEqual(board);
    expect(slideTile(board, 3, 2)).toEqual(board);
    expect(slideTile(board, 3, 7)[6]).toBe(7);
  });

  it('todos los tableros generados son resolubles y respetan la dificultad mínima', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 40; seed += 1) {
        const board = generateScramble(config, mulberry32(seed));
        expect(board).toHaveLength(config.size * config.size);
        expect([...board].sort((a, b) => a - b)).toEqual(solvedBoard(config.size).sort((a, b) => a - b));
        expect(isSolved(board)).toBe(false);
        expect(isSolvable(board, config.size)).toBe(true);
        expect(manhattanDistance(board, config.size)).toBeGreaterThanOrEqual(config.minManhattan);
      }
    }
  });

  it('manhattanDistance y countPlaced miden el acercamiento a la meta', () => {
    expect(manhattanDistance(solvedBoard(3), 3)).toBe(0);
    expect(countPlaced(solvedBoard(3))).toBe(8);
    const adjacent = slideTile(solvedBoard(3), 3, 7);
    expect(manhattanDistance(adjacent, 3)).toBe(1);
    expect(countPlaced(adjacent)).toBe(7);
  });

  it('puntúa con base, eficiencia de movimientos y tiempo restante', () => {
    expect(
      scoreDeslizante({ moves: 10, maxMoves: 60, parMoves: 14, remainingMs: 60_000, timeLimitMs: 120_000 }),
    ).toBe(250 + 450 + 150);
    expect(
      scoreDeslizante({ moves: 60, maxMoves: 60, parMoves: 14, remainingMs: 0, timeLimitMs: 120_000 }),
    ).toBe(250);
    expect(
      scoreDeslizante({ moves: 30, maxMoves: 60, parMoves: 14, remainingMs: 120_000, timeLimitMs: 120_000 }),
    ).toBeLessThan(1000);
    expect(partialDeslizanteScore(4, 8)).toBe(75);
    expect(partialDeslizanteScore(8, 8)).toBe(150);
    expect(partialDeslizanteScore(4, 0)).toBe(0);
  });
});
