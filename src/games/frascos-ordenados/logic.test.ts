import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  applySolution,
  canMoveTop,
  countReadyJars,
  createFrascosPuzzle,
  isJarReady,
  isSolved,
  mixedJarCount,
  pourTop,
  scoreFrascos,
} from './logic';

describe('Frascos Ordenados', () => {
  it('tiene 300 partidas (30 niveles × 10) con más colores y movimientos', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.colors).toBe(3);
    expect(LEVELS[LEVELS.length - 1].config.colors).toBe(8);
    expect(LEVELS[LEVELS.length - 1].config.maxMoves).toBeGreaterThan(
      LEVELS[0].config.maxMoves,
    );
    for (const level of LEVELS) {
      expect(level.config.colors).toBeGreaterThanOrEqual(3);
      expect(level.config.colors).toBeLessThanOrEqual(8);
      expect(level.config.colors + level.config.emptyJars).toBeLessThanOrEqual(10);
      expect(level.config.maxMoves).toBeGreaterThan(level.config.scrambleMoves);
      expect(level.config.seed).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('reparte todas las fichas y conserva la solución inversa', () => {
    for (const level of LEVELS.filter((_, index) => index % 25 === 0 || index === 299)) {
      const config = level.config;
      const puzzle = createFrascosPuzzle(config);
      expect(puzzle.jars).toHaveLength(config.colors + config.emptyJars);
      const counts = new Array<number>(config.colors).fill(0);
      for (const jar of puzzle.jars) {
        expect(jar.length).toBeLessThanOrEqual(config.capacity);
        for (const color of jar) {
          expect(color).toBeGreaterThanOrEqual(0);
          expect(color).toBeLessThan(config.colors);
          counts[color] += 1;
        }
      }
      expect(counts.every((count) => count === config.capacity)).toBe(true);
      expect(isSolved(puzzle.jars, config.capacity)).toBe(false);
      expect(mixedJarCount(puzzle.jars)).toBeGreaterThanOrEqual(1);
      expect(puzzle.solution.length).toBe(config.scrambleMoves);

      // La secuencia inversa que devuelve el generador resuelve el puzzle.
      let solvedJars = puzzle.jars;
      for (const [from, to] of puzzle.solution) {
        expect(canMoveTop(solvedJars, from, to, config.capacity)).toBe(true);
        solvedJars = pourTop(solvedJars, from, to, config.capacity);
      }
      expect(isSolved(solvedJars, config.capacity)).toBe(true);
      expect(countReadyJars(solvedJars, config.capacity)).toBe(config.colors);

      // Aplicar la solución con el helper produce lo mismo.
      const direct = applySolution(puzzle.jars, config.capacity, puzzle.solution);
      expect(isSolved(direct, config.capacity)).toBe(true);
      // El generador es determinista con la misma semilla.
      expect(createFrascosPuzzle(config).jars).toEqual(puzzle.jars);
    }
  });

  it('valida movimientos y detecta frascos listos', () => {
    const jars = [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 1],
      [1],
      [],
    ];
    const capacity = 4;
    expect(isJarReady(jars[0], capacity)).toBe(true);
    expect(isJarReady(jars[2], capacity)).toBe(false);
    expect(isSolved(jars, capacity)).toBe(false);
    expect(canMoveTop(jars, 2, 4, capacity)).toBe(true);
    expect(canMoveTop(jars, 4, 2, capacity)).toBe(false);
    expect(canMoveTop(jars, 2, 2, capacity)).toBe(false);
    expect(canMoveTop(jars, 0, 1, capacity)).toBe(false);
    expect(canMoveTop(jars, 0, 4, capacity)).toBe(true);

    const moved = pourTop(jars, 2, 4, capacity);
    expect(moved[2]).toEqual([0]);
    expect(moved[4]).toEqual([1]);
    expect(jars[2]).toEqual([0, 1]);

    // Un movimiento inválido devuelve una copia idéntica.
    expect(pourTop(jars, 0, 1, capacity)).toEqual(jars);
    expect(pourTop(jars, 3, 4, capacity)[4]).toEqual([1]);
  });

  it('calcula progreso y puntuación', () => {
    expect(
      scoreFrascos({ won: true, moves: 8, parMoves: 8, maxMoves: 12, solvedJars: 4, colors: 4 }),
    ).toBe(1000);
    expect(
      scoreFrascos({ won: true, moves: 12, parMoves: 8, maxMoves: 12, solvedJars: 4, colors: 4 }),
    ).toBe(500);
    expect(
      scoreFrascos({ won: false, moves: 12, parMoves: 8, maxMoves: 12, solvedJars: 2, colors: 4 }),
    ).toBe(225);
    expect(
      scoreFrascos({ won: false, moves: 12, parMoves: 8, maxMoves: 12, solvedJars: 0, colors: 4 }),
    ).toBe(0);
  });
});
