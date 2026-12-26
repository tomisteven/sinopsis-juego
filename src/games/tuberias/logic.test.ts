import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  PIPE_ALL,
  PIPE_E,
  PIPE_N,
  PIPE_S,
  PIPE_W,
  computeFlow,
  createTuberiasPuzzle,
  isTuberiasSolved,
  rotateMask,
  scoreTuberias,
  turnsToMatch,
} from './logic';

describe('Tuberías', () => {
  it('tiene 300 partidas (30 niveles × 10) con grillas de 4×4 a 8×8', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(4);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(8);
    for (const level of LEVELS) {
      expect(level.config.size).toBeGreaterThanOrEqual(4);
      expect(level.config.size).toBeLessThanOrEqual(8);
      expect(level.config.seed).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('rota las piezas en ciclo de cuatro y calcula giros hasta el objetivo', () => {
    expect(rotateMask(PIPE_N, 1)).toBe(PIPE_E);
    expect(rotateMask(PIPE_E, 1)).toBe(PIPE_S);
    expect(rotateMask(PIPE_S, 1)).toBe(PIPE_W);
    expect(rotateMask(PIPE_W, 1)).toBe(PIPE_N);
    expect(rotateMask(PIPE_N | PIPE_S, 1)).toBe(PIPE_E | PIPE_W);
    expect(rotateMask(PIPE_ALL, 1)).toBe(PIPE_ALL);
    for (const mask of [PIPE_N, PIPE_E, 3, 5, 7, 15]) {
      expect(rotateMask(mask, 4)).toBe(mask);
      expect(rotateMask(rotateMask(mask, 1), 3)).toBe(mask);
    }
    expect(turnsToMatch(PIPE_N, PIPE_N)).toBe(0);
    expect(turnsToMatch(PIPE_N, PIPE_E)).toBe(1);
    expect(turnsToMatch(PIPE_N, PIPE_W)).toBe(3);
    expect(turnsToMatch(PIPE_N, PIPE_N | PIPE_S)).toBe(4);
  });

  it('genera caminos conexos desde la entrada hasta la salida', () => {
    for (const level of LEVELS.filter((_, index) => index % 25 === 0 || index === 299)) {
      const config = level.config;
      const puzzle = createTuberiasPuzzle(config);
      expect(puzzle.board).toHaveLength(config.size * config.size);
      expect(puzzle.solution).toHaveLength(config.size * config.size);
      expect(puzzle.path.length).toBeGreaterThanOrEqual(config.size);
      expect(new Set(puzzle.path).size).toBe(puzzle.path.length);
      expect(puzzle.board.every((mask) => mask > 0 && mask <= PIPE_ALL)).toBe(true);
      expect(puzzle.solution.every((mask) => mask > 0 && mask <= PIPE_ALL)).toBe(true);
      expect(puzzle.path[0]).toBe(puzzle.startRow * config.size);
      expect(puzzle.path[puzzle.path.length - 1]).toBe(
        puzzle.endRow * config.size + (config.size - 1),
      );

      // El tablero no empieza resuelto y la solución sí conecta el agua.
      expect(isTuberiasSolved(puzzle.board, config.size, puzzle.startRow, puzzle.endRow)).toBe(
        false,
      );
      const flow = computeFlow(puzzle.solution, config.size, puzzle.startRow, puzzle.endRow);
      expect(flow.solved).toBe(true);
      for (const index of puzzle.path) expect(flow.cells).toContain(index);
      expect(puzzle.parMoves).toBeGreaterThan(0);

      // Al girar cada casilla del camino las veces necesarias se llega a la solución.
      const solvedBoard = puzzle.board.map((mask, index) => {
        const target = puzzle.solution[index];
        return puzzle.path.includes(index) ? rotateMask(mask, turnsToMatch(mask, target)) : mask;
      });
      expect(isTuberiasSolved(solvedBoard, config.size, puzzle.startRow, puzzle.endRow)).toBe(true);
      // Determinismo con la misma semilla.
      expect(createTuberiasPuzzle(config).board).toEqual(puzzle.board);
    }
  });

  it('detecta fugas y bloqueos en el flujo', () => {
    const size = 3;
    const straight = [
      PIPE_W | PIPE_E, PIPE_W | PIPE_E, PIPE_W | PIPE_E,
      PIPE_N | PIPE_S, PIPE_N | PIPE_S, PIPE_N | PIPE_S,
      PIPE_N | PIPE_S, PIPE_N | PIPE_S, PIPE_N | PIPE_S,
    ];
    const flow = computeFlow(straight, size, 0, 0);
    expect(flow.solved).toBe(true);
    expect(flow.cells).toEqual([0, 1, 2]);
    // Sin entrada por el oeste no fluye nada.
    expect(computeFlow([PIPE_E, PIPE_E, PIPE_E, PIPE_N, PIPE_N, PIPE_N, PIPE_N, PIPE_N, PIPE_N], size, 0, 0).cells).toEqual([]);
    // Si falta una pieza en el medio, el agua no llega a la salida.
    const broken = [...straight];
    broken[1] = PIPE_N | PIPE_S;
    expect(isTuberiasSolved(broken, size, 0, 0)).toBe(false);
  });

  it('puntúa según los giros respecto del par', () => {
    expect(scoreTuberias({ moves: 10, parMoves: 10 })).toBe(1000);
    expect(scoreTuberias({ moves: 5, parMoves: 10 })).toBe(1000);
    expect(scoreTuberias({ moves: 15, parMoves: 10 })).toBe(750);
    expect(scoreTuberias({ moves: 20, parMoves: 10 })).toBe(500);
    expect(scoreTuberias({ moves: 40, parMoves: 10 })).toBe(500);
  });
});
