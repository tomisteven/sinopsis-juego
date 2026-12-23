import type { Rng } from '../../lib/random';
import { clamp, pick } from '../../lib/random';

export type FusionDirection = 'left' | 'right' | 'up' | 'down';

export interface FusionConfig {
  size: 3 | 4 | 5;
  /** Ficha objetivo para superar el nivel (potencia de 2). */
  target: number;
  maxMoves: number;
  /** Movimientos de referencia para obtener la puntuación máxima. */
  parMoves: number;
  /** Probabilidad (0-1) de que una ficha nueva sea un 4 en lugar de un 2. */
  fourChance: number;
}

export interface FusionMoveResult {
  board: number[];
  moved: boolean;
  gained: number;
  merges: number;
  mergedIndices: number[];
}

export function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value >= 2 && (value & (value - 1)) === 0;
}

/** Desliza una fila/columna hacia la izquierda y fusiona parejas iguales una sola vez. */
export function slideLine(line: readonly number[]): {
  line: number[];
  gained: number;
  merges: number;
  mergedPositions: number[];
} {
  const compact = line.filter((value) => value !== 0);
  const result: number[] = [];
  const mergedPositions: number[] = [];
  let gained = 0;
  let merges = 0;

  for (let index = 0; index < compact.length; index += 1) {
    if (index + 1 < compact.length && compact[index] === compact[index + 1]) {
      const merged = compact[index] * 2;
      mergedPositions.push(result.length);
      result.push(merged);
      gained += merged;
      merges += 1;
      index += 1;
    } else {
      result.push(compact[index]);
    }
  }

  while (result.length < line.length) result.push(0);
  return { line: result, gained, merges, mergedPositions };
}

/** Devuelve las celdas de cada línea en el orden en que se mueven hacia el destino. */
export function lineIndices(size: number, direction: FusionDirection): number[][] {
  const lines: number[][] = [];
  if (direction === 'left' || direction === 'right') {
    for (let row = 0; row < size; row += 1) {
      const cols = Array.from({ length: size }, (_, index) => index);
      if (direction === 'right') cols.reverse();
      lines.push(cols.map((col) => row * size + col));
    }
  } else {
    for (let col = 0; col < size; col += 1) {
      const rows = Array.from({ length: size }, (_, index) => index);
      if (direction === 'down') rows.reverse();
      lines.push(rows.map((row) => row * size + col));
    }
  }
  return lines;
}

/** Aplica un movimiento completo (sin generar ficha nueva). */
export function moveFusion(
  board: readonly number[],
  size: number,
  direction: FusionDirection,
): FusionMoveResult {
  const next = [...board];
  const mergedIndices: number[] = [];
  let gained = 0;
  let merges = 0;

  for (const indices of lineIndices(size, direction)) {
    const values = indices.map((cellIndex) => next[cellIndex]);
    const slid = slideLine(values);
    indices.forEach((cellIndex, position) => {
      next[cellIndex] = slid.line[position];
    });
    for (const mergedPosition of slid.mergedPositions) {
      mergedIndices.push(indices[mergedPosition]);
    }
    gained += slid.gained;
    merges += slid.merges;
  }

  const moved = next.some((value, index) => value !== board[index]);
  return { board: next, moved, gained, merges, mergedIndices };
}

/** Coloca una ficha nueva (2 o 4) en una casilla vacía aleatoria. */
export function spawnTile(
  board: readonly number[],
  fourChance: number,
  rng: Rng = Math.random,
): { board: number[]; index: number; value: number } {
  const empty = board
    .map((value, index) => (value === 0 ? index : -1))
    .filter((index) => index >= 0);
  if (empty.length === 0) return { board: [...board], index: -1, value: 0 };
  const index = pick(rng, empty);
  const value = rng() < fourChance ? 4 : 2;
  const next = [...board];
  next[index] = value;
  return { board: next, index, value };
}

export function createInitialBoard(
  config: Pick<FusionConfig, 'size' | 'fourChance'>,
  rng: Rng = Math.random,
): number[] {
  const empty = new Array<number>(config.size * config.size).fill(0);
  const first = spawnTile(empty, config.fourChance, rng);
  const second = spawnTile(first.board, config.fourChance, rng);
  return second.board;
}

export function hasMoves(board: readonly number[], size: number): boolean {
  for (let index = 0; index < board.length; index += 1) {
    if (board[index] === 0) return true;
    const row = Math.floor(index / size);
    const col = index % size;
    if (col < size - 1 && board[index] === board[index + 1]) return true;
    if (row < size - 1 && board[index] === board[index + size]) return true;
  }
  return false;
}

export function maxTile(board: readonly number[]): number {
  return board.reduce((best, value) => Math.max(best, value), 0);
}

export function tileExponent(value: number): number {
  return value > 0 ? Math.round(Math.log2(value)) : 0;
}

/** Avance (0-1) medido en potencias de 2 desde la ficha 2 hasta el objetivo. */
export function fusionProgress(maxValue: number, target: number): number {
  const targetExp = tileExponent(target);
  if (targetExp <= 0) return 1;
  return clamp(tileExponent(maxValue) / targetExp, 0, 1);
}

/**
 * Puntuación al alcanzar la ficha objetivo: 500 base + hasta 500 por eficiencia
 * de movimientos (máximo si se logra en ≤ parMoves).
 * Si no se alcanza el objetivo, puntuación parcial (0-449) según la ficha máxima.
 */
export function scoreFusion(params: {
  won: boolean;
  moves: number;
  maxMoves: number;
  parMoves: number;
  maxTile: number;
  target: number;
}): number {
  const { won, moves, maxMoves, parMoves, maxTile: highest, target } = params;
  if (won) {
    const span = Math.max(1, maxMoves - parMoves);
    const moveRatio = clamp((maxMoves - moves) / span, 0, 1);
    return clamp(Math.round(500 + 500 * moveRatio), 0, 1000);
  }
  return Math.round(450 * fusionProgress(highest, target));
}
