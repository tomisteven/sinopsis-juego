import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  countSolutions,
  fillSolvedGrid,
  findConflicts,
  generateSudokuPuzzle,
  getSudokuPuzzle,
  isCompleteAndValid,
  isValidSolvedBoard,
  scoreSudoku,
  type SudokuConfig,
  type SudokuPuzzle,
} from './logic';

const configs = GAMES.find((game) => game.id === 'sudoku-estelar')!.levels.map(
  (level) => level.config as SudokuConfig,
);

describe('Sudoku Estelar', () => {
  it('hay 300 partidas (30 niveles × 10) con tamaños y pistas válidas', () => {
    expect(configs).toHaveLength(300);
    expect(new Set(configs.map((config) => config.size))).toEqual(new Set([4, 6, 9]));
    for (const config of configs) {
      expect(config.boxRows * config.boxCols).toBe(config.size);
      expect(config.size % config.boxRows).toBe(0);
      expect(config.size % config.boxCols).toBe(0);
      expect(config.givens).toBeGreaterThanOrEqual(4);
      expect(config.givens).toBeLessThan(config.size * config.size);
      expect(config.parTimeMs).toBeGreaterThan(10_000);
    }
  });

  it('genera soluciones completas y válidas para 4×4, 6×6 y 9×9', () => {
    for (const size of [4, 6, 9] as const) {
      const config =
        size === 4
          ? { size, boxRows: 2, boxCols: 2 }
          : size === 6
            ? { size, boxRows: 2, boxCols: 3 }
            : { size, boxRows: 3, boxCols: 3 };
      for (let seed = 1; seed <= 8; seed += 1) {
        const grid = fillSolvedGrid(config, mulberry32(seed * 97 + size));
        expect(grid).toHaveLength(size * size);
        expect(grid.every((value) => value >= 1 && value <= size)).toBe(true);
        expect(isValidSolvedBoard(grid, config)).toBe(true);
      }
    }
  });

  it('todos los sudokus de los niveles tienen solución única y respetan las pistas', () => {
    for (const config of configs) {
      const puzzle = generateSudokuPuzzle(config, mulberry32(config.seed * 7919 + 13));
      expect(puzzle.puzzle).toHaveLength(config.size * config.size);
      expect(puzzle.solution).toHaveLength(config.size * config.size);
      expect(isValidSolvedBoard(puzzle.solution, config)).toBe(true);
      expect(puzzle.givens).toBe(config.givens);
      expect(puzzle.puzzle.filter((value) => value !== 0)).toHaveLength(config.givens);
      puzzle.puzzle.forEach((value, index) => {
        if (value !== 0) expect(value).toBe(puzzle.solution[index]);
      });
      expect(countSolutions(puzzle.puzzle, config, 2)).toBe(1);
      expect(countSolutions(puzzle.puzzle, config, 1)).toBe(1);
      // El tablero inicial contiene exactamente las pistas, sin conflictos.
      expect(findConflicts(puzzle.puzzle, config).some(Boolean)).toBe(false);
    }
  });

  it('getSudokuPuzzle es determinista y memoiza el mismo objeto', () => {
    const config = configs[5];
    const first = getSudokuPuzzle(config);
    const second = getSudokuPuzzle(config);
    expect(first).toBe(second);
    const fresh = generateSudokuPuzzle(config, mulberry32(123456));
    expect(fresh.givens).toBe(config.givens);
    expect(countSolutions(fresh.puzzle, config, 2)).toBe(1);
  });

  it('countSolutions detecta tableros inválidos y vacíos', () => {
    const config4 = { size: 4 as const, boxRows: 2, boxCols: 2 };
    const empty = new Array(16).fill(0);
    expect(countSolutions(empty, config4, 2)).toBe(2);
    expect(countSolutions(empty, config4, 1)).toBe(1);
    const invalid = [...empty];
    invalid[0] = 1;
    invalid[1] = 1;
    expect(countSolutions(invalid, config4, 2)).toBe(0);
  });

  it('findConflicts marca fila, columna y caja', () => {
    const config = { size: 4 as const, boxRows: 2, boxCols: 2 };
    const board = new Array(16).fill(0);
    board[0] = 1;
    board[1] = 1; // misma fila y caja
    board[4] = 2;
    board[12] = 2; // misma columna (col 0: índices 0, 4, 8, 12)
    board[15] = 3;
    const conflicts = findConflicts(board, config);
    for (const index of [0, 1, 4, 12]) expect(conflicts[index]).toBe(true);
    expect(conflicts[15]).toBe(false);
    expect(conflicts[2]).toBe(false);

    const clean = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
    expect(findConflicts(clean, config).some(Boolean)).toBe(false);
  });

  it('detecta la victoria solo con el tablero completo y sin conflictos', () => {
    const config4 = { size: 4 as const, boxRows: 2, boxCols: 2 };
    const solved = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
    expect(isCompleteAndValid(solved, config4)).toBe(true);
    expect(isValidSolvedBoard(solved, config4)).toBe(true);
    const incomplete = [...solved];
    incomplete[5] = 0;
    expect(isCompleteAndValid(incomplete, config4)).toBe(false);
    const wrong = [...solved];
    wrong[0] = 2;
    expect(isCompleteAndValid(wrong, config4)).toBe(false);
    expect(isValidSolvedBoard(wrong, config4)).toBe(false);
  });

  it('puntúa por velocidad y penaliza errores y pistas', () => {
    expect(scoreSudoku({ elapsedMs: 30_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBe(1000);
    expect(scoreSudoku({ elapsedMs: 40_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBe(925);
    expect(scoreSudoku({ elapsedMs: 60_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBe(850);
    expect(scoreSudoku({ elapsedMs: 120_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBe(675);
    expect(scoreSudoku({ elapsedMs: 600_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBeCloseTo(535, 0);
    const base = { elapsedMs: 60_000, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 };
    expect(scoreSudoku({ ...base, mistakes: 2 })).toBe(850 - 70);
    expect(scoreSudoku({ ...base, hintsUsed: 1 })).toBe(850 - 80);
    expect(scoreSudoku({ ...base, mistakes: 99, hintsUsed: 2 })).toBe(0);
    expect(scoreSudoku({ elapsedMs: 0, parTimeMs: 60_000, mistakes: 0, hintsUsed: 0 })).toBe(1000);
  });

  it('el generador de niveles es reproducible con la misma semilla', () => {
    const config = configs[8];
    const a: SudokuPuzzle = generateSudokuPuzzle(config, mulberry32(999));
    const b: SudokuPuzzle = generateSudokuPuzzle(config, mulberry32(999));
    expect(a.puzzle).toEqual(b.puzzle);
    expect(a.solution).toEqual(b.solution);
    expect(a.givens).toBe(config.givens);
  });
});
