import { clamp, mulberry32, shuffle, type Rng } from '../../lib/random';

export type LucesPattern = 'plus' | 'diagonal';

export interface LucesConfig {
  size: 3 | 4 | 5;
  pattern: LucesPattern;
  /** Toques únicos usados para desordenar el tablero (también es el par). */
  presses: number;
  maxMoves: number;
  seed: number;
}

export function countLit(board: readonly number[]): number {
  return board.reduce((sum, value) => sum + (value ? 1 : 0), 0);
}

export function isAllOff(board: readonly number[]): boolean {
  return board.every((value) => value === 0);
}

/** Casillas que cambian al tocar `index` según el patrón del nivel. */
export function toggledIndices(size: number, index: number, pattern: LucesPattern): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const offsets: [number, number][] =
    pattern === 'plus'
      ? [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]
      : [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  const result: number[] = [];
  for (const [dr, dc] of offsets) {
    const nextRow = row + dr;
    const nextCol = col + dc;
    if (nextRow >= 0 && nextRow < size && nextCol >= 0 && nextCol < size) {
      result.push(nextRow * size + nextCol);
    }
  }
  return result;
}

export function toggleLight(
  board: readonly number[],
  size: number,
  index: number,
  pattern: LucesPattern,
): number[] {
  const next = [...board];
  for (const target of toggledIndices(size, index, pattern)) {
    next[target] = next[target] ? 0 : 1;
  }
  return next;
}

export interface LucesPuzzle {
  board: number[];
  /** Toques únicos que resuelven el tablero (en cualquier orden). */
  solution: number[];
}

/** Desordena un tablero apagado con toques únicos: esos mismos toques lo resuelven. */
export function createLucesPuzzle(
  config: Pick<LucesConfig, 'size' | 'pattern' | 'presses' | 'seed'>,
  rng: Rng = mulberry32(config.seed),
): LucesPuzzle {
  const total = config.size * config.size;
  const presses = Math.min(total, Math.max(1, config.presses));
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidates = shuffle(rng, Array.from({ length: total }, (_, index) => index));
    let board = new Array<number>(total).fill(0);
    const solution = candidates.slice(0, presses);
    for (const index of solution) {
      board = toggleLight(board, config.size, index, config.pattern);
    }
    if (!isAllOff(board)) return { board, solution };
  }
  const solution = [0];
  const board = toggleLight(new Array<number>(total).fill(0), config.size, 0, config.pattern);
  return { board, solution };
}

export function scrambleLights(
  config: Pick<LucesConfig, 'size' | 'pattern' | 'presses' | 'seed'>,
  rng: Rng = mulberry32(config.seed),
): number[] {
  return createLucesPuzzle(config, rng).board;
}

/**
 * Puntuación 0-1000: 500 base por apagar todo + hasta 500 por resolverlo dentro del margen.
 */
export function scoreLuces(params: {
  won: boolean;
  moves: number;
  parMoves: number;
  maxMoves: number;
  lit: number;
  total: number;
}): number {
  const { won, moves, parMoves, maxMoves, lit, total } = params;
  if (won) {
    const span = Math.max(1, maxMoves - parMoves);
    const efficiency = clamp((maxMoves - moves) / span, 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * ((total - lit) / Math.max(1, total)), 0, 449));
}
