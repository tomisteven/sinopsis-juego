import type { Rng } from '../../lib/random';
import { clamp, hashString, mulberry32, shuffle } from '../../lib/random';

export interface SudokuConfig {
  size: 4 | 6 | 9;
  /** Filas por caja (2 en 4×4 y 6×6; 3 en 9×9). */
  boxRows: number;
  /** Columnas por caja (2 en 4×4; 3 en 6×6 y 9×9). */
  boxCols: number;
  /** Número mínimo de pistas que se intenta dejar en el tablero. */
  givens: number;
  parTimeMs: number;
  seed: number;
}

export interface SudokuPuzzle {
  puzzle: number[];
  solution: number[];
  givens: number;
  config: SudokuConfig;
}

export const SUDOKU_MAX_HINTS = 2;

type GridConfig = Pick<SudokuConfig, 'size' | 'boxRows' | 'boxCols'>;

function boxIndex(config: GridConfig, row: number, col: number): number {
  return (
    Math.floor(row / config.boxRows) * (config.size / config.boxCols) +
    Math.floor(col / config.boxCols)
  );
}

function popcount(mask: number): number {
  let count = 0;
  let value = mask;
  while (value) {
    value &= value - 1;
    count += 1;
  }
  return count;
}

function bitToDigit(singleBit: number): number {
  return 31 - Math.clz32(singleBit) + 1;
}

/** Valida que un tablero completo cumpla filas, columnas y cajas. */
export function isValidSolvedBoard(board: readonly number[], config: GridConfig): boolean {
  const { size } = config;
  const expectedMask = (1 << size) - 1;
  if (board.length !== size * size) return false;

  for (let row = 0; row < size; row += 1) {
    let mask = 0;
    for (let col = 0; col < size; col += 1) {
      const value = board[row * size + col];
      if (!Number.isInteger(value) || value < 1 || value > size) return false;
      const bit = 1 << (value - 1);
      if (mask & bit) return false;
      mask |= bit;
    }
    if (mask !== expectedMask) return false;
  }

  for (let col = 0; col < size; col += 1) {
    let mask = 0;
    for (let row = 0; row < size; row += 1) {
      const value = board[row * size + col];
      const bit = 1 << (value - 1);
      if (mask & bit) return false;
      mask |= bit;
    }
    if (mask !== expectedMask) return false;
  }

  for (let box = 0; box < size; box += 1) {
    let mask = 0;
    for (let index = 0; index < size * size; index += 1) {
      const row = Math.floor(index / size);
      const col = index % size;
      if (boxIndex(config, row, col) !== box) continue;
      const value = board[index];
      const bit = 1 << (value - 1);
      if (mask & bit) return false;
      mask |= bit;
    }
    if (mask !== expectedMask) return false;
  }

  return true;
}

/** Cuenta soluciones (hasta `limit`) con backtracking y heurística MRV. */
export function countSolutions(
  board: readonly number[],
  config: GridConfig,
  limit = 2,
): number {
  const { size } = config;
  const total = size * size;
  const grid = [...board];
  const rowMask = new Array<number>(size).fill(0);
  const colMask = new Array<number>(size).fill(0);
  const boxMask = new Array<number>(size).fill(0);

  for (let index = 0; index < total; index += 1) {
    const value = grid[index];
    if (value === 0) continue;
    if (!Number.isInteger(value) || value < 1 || value > size) return 0;
    const row = Math.floor(index / size);
    const col = index % size;
    const box = boxIndex(config, row, col);
    const bit = 1 << (value - 1);
    if ((rowMask[row] | colMask[col] | boxMask[box]) & bit) return 0;
    rowMask[row] |= bit;
    colMask[col] |= bit;
    boxMask[box] |= bit;
  }

  const allMask = (1 << size) - 1;
  let solutions = 0;

  const search = (): boolean => {
    let bestIndex = -1;
    let bestMask = 0;
    let bestCount = size + 1;

    for (let index = 0; index < total; index += 1) {
      if (grid[index] !== 0) continue;
      const row = Math.floor(index / size);
      const col = index % size;
      const box = boxIndex(config, row, col);
      const candidates = allMask & ~(rowMask[row] | colMask[col] | boxMask[box]);
      if (candidates === 0) return false;
      const count = popcount(candidates);
      if (count < bestCount) {
        bestCount = count;
        bestIndex = index;
        bestMask = candidates;
        if (count === 1) break;
      }
    }

    if (bestIndex === -1) {
      solutions += 1;
      return solutions >= limit;
    }

    const row = Math.floor(bestIndex / size);
    const col = bestIndex % size;
    const box = boxIndex(config, row, col);

    for (let remaining = bestMask; remaining; remaining &= remaining - 1) {
      const single = remaining & -remaining;
      const digit = bitToDigit(single);
      grid[bestIndex] = digit;
      rowMask[row] |= single;
      colMask[col] |= single;
      boxMask[box] |= single;
      const stop = search();
      rowMask[row] ^= single;
      colMask[col] ^= single;
      boxMask[box] ^= single;
      grid[bestIndex] = 0;
      if (stop) return true;
    }
    return false;
  };

  search();
  return solutions;
}

/** Rellena un tablero completo aleatorio (solución válida) con MRV + orden aleatorio. */
export function fillSolvedGrid(config: GridConfig, rng: Rng = Math.random): number[] {
  const { size } = config;
  const total = size * size;
  const grid = new Array<number>(total).fill(0);
  const rowMask = new Array<number>(size).fill(0);
  const colMask = new Array<number>(size).fill(0);
  const boxMask = new Array<number>(size).fill(0);
  const allMask = (1 << size) - 1;

  const search = (): boolean => {
    let bestIndex = -1;
    let bestMask = 0;
    let bestCount = size + 1;

    for (let index = 0; index < total; index += 1) {
      if (grid[index] !== 0) continue;
      const row = Math.floor(index / size);
      const col = index % size;
      const box = boxIndex(config, row, col);
      const candidates = allMask & ~(rowMask[row] | colMask[col] | boxMask[box]);
      if (candidates === 0) return false;
      const count = popcount(candidates);
      if (count < bestCount) {
        bestCount = count;
        bestIndex = index;
        bestMask = candidates;
        if (count === 1) break;
      }
    }

    if (bestIndex === -1) return true;

    const row = Math.floor(bestIndex / size);
    const col = bestIndex % size;
    const box = boxIndex(config, row, col);
    const digits: number[] = [];
    for (let remaining = bestMask; remaining; remaining &= remaining - 1) {
      digits.push(bitToDigit(remaining & -remaining));
    }
    for (const digit of shuffle(rng, digits)) {
      const bit = 1 << (digit - 1);
      grid[bestIndex] = digit;
      rowMask[row] |= bit;
      colMask[col] |= bit;
      boxMask[box] |= bit;
      if (search()) return true;
      rowMask[row] ^= bit;
      colMask[col] ^= bit;
      boxMask[box] ^= bit;
      grid[bestIndex] = 0;
    }
    return false;
  };

  search();
  return grid;
}

/** Genera un sudoku con solución única intentando dejar el número de pistas pedido. */
export function generateSudokuPuzzle(config: SudokuConfig, rng: Rng = Math.random): SudokuPuzzle {
  const solution = fillSolvedGrid(config, rng);
  const puzzle = [...solution];
  const total = config.size * config.size;
  const positions = shuffle(
    rng,
    Array.from({ length: total }, (_, index) => index),
  );
  const targetRemovals = Math.max(0, total - config.givens);
  let removed = 0;

  for (const position of positions) {
    if (removed >= targetRemovals) break;
    const backup = puzzle[position];
    if (backup === 0) continue;
    puzzle[position] = 0;
    if (countSolutions(puzzle, config, 2) === 1) {
      removed += 1;
    } else {
      puzzle[position] = backup;
    }
  }

  return {
    puzzle,
    solution,
    givens: puzzle.filter((value) => value !== 0).length,
    config,
  };
}

const puzzleCache = new Map<string, SudokuPuzzle>();

/** Devuelve (y memoiza) el sudoku determinista de un nivel. */
export function getSudokuPuzzle(config: SudokuConfig): SudokuPuzzle {
  const key = `${config.size}:${config.boxRows}:${config.boxCols}:${config.givens}:${config.seed}`;
  const cached = puzzleCache.get(key);
  if (cached) return cached;
  const rng = mulberry32(hashString(`sudoku:${config.seed}:${config.size}:${config.givens}`));
  const generated = generateSudokuPuzzle(config, mulberry32(rng() * 0xffffffff));
  puzzleCache.set(key, generated);
  return generated;
}

/** Marca las celdas que repiten un número en su fila, columna o caja. */
export function findConflicts(board: readonly number[], config: GridConfig): boolean[] {
  const { size } = config;
  const conflicts = new Array<boolean>(size * size).fill(false);

  for (let index = 0; index < board.length; index += 1) {
    const value = board[index];
    if (value === 0) continue;
    const row = Math.floor(index / size);
    const col = index % size;
    for (let other = 0; other < board.length; other += 1) {
      if (other === index || board[other] !== value) continue;
      const otherRow = Math.floor(other / size);
      const otherCol = other % size;
      const sameRow = otherRow === row;
      const sameCol = otherCol === col;
      const sameBox =
        boxIndex(config, otherRow, otherCol) === boxIndex(config, row, col);
      if (sameRow || sameCol || sameBox) {
        conflicts[index] = true;
        conflicts[other] = true;
      }
    }
  }

  return conflicts;
}

export function isCompleteAndValid(board: readonly number[], config: GridConfig): boolean {
  if (board.some((value) => value === 0)) return false;
  if (!isValidSolvedBoard(board, config)) return false;
  return findConflicts(board, config).every((conflict) => !conflict);
}

/**
 * Puntuación al completar el sudoku:
 * 500 base + bonificación por velocidad (hasta 500, máximo si se resuelve en la mitad
 * del tiempo de referencia) − 35 por error de conflicto − 80 por pista.
 */
export function scoreSudoku(params: {
  elapsedMs: number;
  parTimeMs: number;
  mistakes: number;
  hintsUsed: number;
}): number {
  const { elapsedMs, parTimeMs, mistakes, hintsUsed } = params;
  const speed = parTimeMs / Math.max(1, elapsedMs);
  const timeBonus = 350 * clamp(speed, 0, 1) + 150 * clamp(speed - 1, 0, 1);
  return clamp(Math.round(500 + timeBonus - mistakes * 35 - hintsUsed * 80), 0, 1000);
}
