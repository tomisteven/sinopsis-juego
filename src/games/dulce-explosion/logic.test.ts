import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  EMPTY_CANDY,
  areAdjacent,
  createBoard,
  ensurePlayable,
  findMatches,
  hasPossibleMove,
  rngForSeed,
  scoreDulce,
  trySwap,
} from './logic';

describe('Dulce Explosión', () => {
  it('tiene 300 partidas (30 niveles × 10) con tableros y metas crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(5);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(8);
    expect(LEVELS[LEVELS.length - 1].config.targetPoints).toBeGreaterThan(
      LEVELS[0].config.targetPoints,
    );
    for (const level of LEVELS) {
      expect(level.config.size).toBeGreaterThanOrEqual(5);
      expect(level.config.size).toBeLessThanOrEqual(8);
      expect(level.config.colors).toBeGreaterThanOrEqual(4);
      expect(level.config.colors).toBeLessThanOrEqual(6);
      expect(level.config.moves).toBeGreaterThanOrEqual(10);
      expect(level.config.targetPoints).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('encuentra grupos horizontales y verticales de tres o más', () => {
    const size = 4;
    const board = [
      0, 0, 0, 1,
      2, 1, 3, 2,
      2, 2, 2, 2,
      3, 1, 1, 0,
    ];
    const matches = findMatches(board, size);
    expect(matches).toEqual([0, 1, 2, 8, 9, 10, 11]);
    expect(findMatches([0, 1, 2, 3, 1, 0, 3, 2, 2, 3, 0, 1, 3, 2, 1, 0], size)).toEqual([]);
  });

  it('crea tableros llenos, sin grupos iniciales y con jugadas posibles', () => {
    const board = createBoard({ size: 6, colors: 5 }, rngForSeed(42));
    expect(board).toHaveLength(36);
    expect(board.every((value) => value >= 0 && value < 5)).toBe(true);
    expect(findMatches(board, 6)).toEqual([]);
    expect(hasPossibleMove(board, 6)).toBe(true);
    expect(createBoard({ size: 6, colors: 5 }, rngForSeed(42))).toEqual(board);
  });

  it('valida vecinos, intercambios y cascadas', () => {
    expect(areAdjacent(0, 1, 5)).toBe(true);
    expect(areAdjacent(0, 5, 5)).toBe(true);
    expect(areAdjacent(0, 6, 5)).toBe(false);
    expect(areAdjacent(4, 5, 5)).toBe(false);

    // Un intercambio que no forma grupo se rechaza y devuelve el tablero original.
    const size = 5;
    const noMatch = [
      0, 1, 2, 3, 0,
      1, 2, 3, 0, 1,
      2, 3, 0, 1, 2,
      3, 0, 1, 2, 3,
      0, 1, 2, 3, 0,
    ];
    const rejected = trySwap(noMatch, size, 4, 0, 1, rngForSeed(1));
    expect(rejected.valid).toBe(false);
    expect(rejected.board).toEqual(noMatch);

    // Un intercambio que completa una línea de tres se resuelve y recarga.
    const triple = [
      0, 0, 1, 2, 3,
      2, 3, 0, 1, 2,
      1, 2, 3, 0, 1,
      3, 0, 1, 2, 3,
      2, 1, 0, 3, 2,
    ];
    // Intercambiar (0,2)=1 con (1,2)=0 deja 0,0,0 en la fila 0.
    const valid = trySwap(triple, size, 5, 2, 7, rngForSeed(9));
    expect(valid.valid).toBe(true);
    expect(valid.cleared).toBeGreaterThanOrEqual(3);
    expect(valid.gained).toBeGreaterThanOrEqual(30);
    expect(valid.cascades).toBeGreaterThanOrEqual(1);
    expect(valid.board.every((value) => value >= 0 && value < 5)).toBe(true);
    expect(valid.board.includes(EMPTY_CANDY)).toBe(false);
    expect(hasPossibleMove(valid.board, size)).toBe(true);
  });

  it('mantiene el tablero jugable y puntúa por objetivo y eficiencia', () => {
    const board = createBoard({ size: 5, colors: 4 }, rngForSeed(11));
    const playable = ensurePlayable(board, 5, 4, rngForSeed(3));
    expect(playable).toHaveLength(25);
    expect(hasPossibleMove(playable, 5)).toBe(true);

    expect(scoreDulce({ won: true, movesLeft: 8, moves: 16, points: 400, targetPoints: 300 })).toBe(1000);
    expect(scoreDulce({ won: true, movesLeft: 0, moves: 16, points: 400, targetPoints: 300 })).toBe(500);
    expect(scoreDulce({ won: false, movesLeft: 0, moves: 16, points: 150, targetPoints: 300 })).toBe(225);
    expect(scoreDulce({ won: false, movesLeft: 0, moves: 16, points: 0, targetPoints: 300 })).toBe(0);
  });
});
