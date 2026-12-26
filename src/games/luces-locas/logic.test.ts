import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  countLit,
  createLucesPuzzle,
  isAllOff,
  scrambleLights,
  scoreLuces,
  toggleLight,
  toggledIndices,
} from './logic';

describe('Luces Locas', () => {
  it('tiene 300 partidas (30 niveles × 10) con grillas y patrones crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(3);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(5);
    expect(LEVELS.some((level) => level.config.pattern === 'plus')).toBe(true);
    expect(LEVELS.some((level) => level.config.pattern === 'diagonal')).toBe(true);
    for (const level of LEVELS) {
      expect(level.config.maxMoves).toBeGreaterThan(level.config.presses);
      expect(level.config.presses).toBeLessThan(level.config.size * level.config.size);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('cambia la casilla y sus vecinas según el patrón', () => {
    const plusCenter = toggledIndices(3, 4, 'plus').sort((a, b) => a - b);
    expect(plusCenter).toEqual([1, 3, 4, 5, 7]);
    expect(toggledIndices(3, 0, 'plus').sort((a, b) => a - b)).toEqual([0, 1, 3]);
    expect(toggledIndices(3, 4, 'diagonal').sort((a, b) => a - b)).toEqual([0, 2, 4, 6, 8]);
    expect(toggledIndices(3, 0, 'diagonal').sort((a, b) => a - b)).toEqual([0, 4]);

    const board = new Array<number>(9).fill(0);
    const once = toggleLight(board, 3, 4, 'plus');
    expect(countLit(once)).toBe(5);
    expect(isAllOff(once)).toBe(false);
    // Tocar dos veces la misma casilla vuelve al estado original (XOR).
    expect(toggleLight(once, 3, 4, 'plus')).toEqual(board);
  });

  it('desordena con toques únicos y esos mismos toques resuelven el tablero', () => {
    for (const level of LEVELS.filter((_, index) => index % 20 === 0 || index === 299)) {
      const config = level.config;
      const puzzle = createLucesPuzzle(config);
      expect(puzzle.board).toHaveLength(config.size * config.size);
      expect(isAllOff(puzzle.board)).toBe(false);
      expect(puzzle.solution).toHaveLength(config.presses);
      expect(new Set(puzzle.solution).size).toBe(config.presses);

      let solved = puzzle.board;
      for (const index of puzzle.solution) {
        solved = toggleLight(solved, config.size, index, config.pattern);
      }
      expect(isAllOff(solved)).toBe(true);

      // Determinismo y coherencia con el helper que solo devuelve el tablero.
      expect(scrambleLights(config)).toEqual(puzzle.board);
    }
  });

  it('puntúa por eficiencia y luces apagadas', () => {
    expect(
      scoreLuces({ won: true, moves: 4, parMoves: 4, maxMoves: 8, lit: 0, total: 9 }),
    ).toBe(1000);
    expect(
      scoreLuces({ won: true, moves: 8, parMoves: 4, maxMoves: 8, lit: 0, total: 9 }),
    ).toBe(500);
    expect(scoreLuces({ won: false, moves: 8, parMoves: 4, maxMoves: 8, lit: 3, total: 9 })).toBe(300);
    expect(scoreLuces({ won: false, moves: 8, parMoves: 4, maxMoves: 8, lit: 9, total: 9 })).toBe(0);
  });
});
