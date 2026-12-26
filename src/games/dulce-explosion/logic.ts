import { clamp, mulberry32, type Rng } from '../../lib/random';

export interface DulceConfig {
  size: 5 | 6 | 7 | 8;
  colors: 4 | 5 | 6;
  moves: number;
  targetPoints: number;
}

export interface DulceSwapResult {
  valid: boolean;
  board: number[];
  cleared: number;
  gained: number;
  cascades: number;
}

/** Ficha vacía mientras se resuelven las cascadas. */
export const EMPTY_CANDY = -1;

export function areAdjacent(a: number, b: number, size: number): boolean {
  if (a < 0 || b < 0 || a >= size * size || b >= size * size || a === b) return false;
  const rowA = Math.floor(a / size);
  const colA = a % size;
  const rowB = Math.floor(b / size);
  const colB = b % size;
  return Math.abs(rowA - rowB) + Math.abs(colA - colB) === 1;
}

/** Devuelve los índices de todas las fichas que forman parte de un grupo de 3 o más. */
export function findMatches(board: readonly number[], size: number): number[] {
  const matched = new Set<number>();

  for (let row = 0; row < size; row += 1) {
    let runStart = 0;
    for (let col = 1; col <= size; col += 1) {
      const current = col < size ? board[row * size + col] : -2;
      const previous = board[row * size + col - 1];
      if (current !== previous) {
        if (previous !== EMPTY_CANDY && col - runStart >= 3) {
          for (let index = runStart; index < col; index += 1) matched.add(row * size + index);
        }
        runStart = col;
      }
    }
  }

  for (let col = 0; col < size; col += 1) {
    let runStart = 0;
    for (let row = 1; row <= size; row += 1) {
      const current = row < size ? board[row * size + col] : -2;
      const previous = board[(row - 1) * size + col];
      if (current !== previous) {
        if (previous !== EMPTY_CANDY && row - runStart >= 3) {
          for (let index = runStart; index < row; index += 1) matched.add(index * size + col);
        }
        runStart = row;
      }
    }
  }

  return [...matched].sort((a, b) => a - b);
}

export function swapTiles(board: readonly number[], a: number, b: number): number[] {
  const next = [...board];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

export function hasPossibleMove(board: readonly number[], size: number): boolean {
  for (let index = 0; index < board.length; index += 1) {
    const row = Math.floor(index / size);
    const col = index % size;
    if (col < size - 1) {
      const swapped = swapTiles(board, index, index + 1);
      if (findMatches(swapped, size).length > 0) return true;
    }
    if (row < size - 1) {
      const swapped = swapTiles(board, index, index + size);
      if (findMatches(swapped, size).length > 0) return true;
    }
  }
  return false;
}

/** Crea un tablero lleno, sin grupos iniciales y con al menos una jugada posible. */
export function createBoard(
  config: Pick<DulceConfig, 'size' | 'colors'>,
  rng: Rng = Math.random,
): number[] {
  const { size, colors } = config;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const board = new Array<number>(size * size).fill(EMPTY_CANDY);
    for (let index = 0; index < board.length; index += 1) {
      const row = Math.floor(index / size);
      const col = index % size;
      const forbidden = new Set<number>();
      if (col >= 2 && board[index - 1] === board[index - 2]) forbidden.add(board[index - 1]);
      if (row >= 2 && board[index - size] === board[index - 2 * size]) {
        forbidden.add(board[index - size]);
      }
      const allowed: number[] = [];
      for (let color = 0; color < colors; color += 1) {
        if (!forbidden.has(color)) allowed.push(color);
      }
      board[index] = allowed[Math.floor(rng() * allowed.length)] ?? Math.floor(rng() * colors);
    }
    if (findMatches(board, size).length === 0 && hasPossibleMove(board, size)) return board;
  }
  // Respaldo determinista: tablero en franjas que siempre tiene jugadas.
  return Array.from({ length: size * size }, (_, index) => {
    const row = Math.floor(index / size);
    const col = index % size;
    return (col + row * 2) % colors;
  });
}

function collapseAndRefill(
  board: readonly number[],
  size: number,
  colors: number,
  rng: Rng,
): number[] {
  const next = [...board];
  for (let col = 0; col < size; col += 1) {
    const stack: number[] = [];
    for (let row = size - 1; row >= 0; row -= 1) {
      const value = next[row * size + col];
      if (value !== EMPTY_CANDY) stack.push(value);
    }
    for (let row = size - 1; row >= 0; row -= 1) {
      const stackIndex = size - 1 - row;
      next[row * size + col] =
        stackIndex < stack.length ? stack[stackIndex] : Math.floor(rng() * colors);
    }
  }
  return next;
}

/** Resuelve todos los grupos del tablero con cascadas y recarga de fichas. */
export function resolveBoard(
  board: readonly number[],
  size: number,
  colors: number,
  rng: Rng = Math.random,
): { board: number[]; cleared: number; gained: number; cascades: number } {
  let current = [...board];
  let cleared = 0;
  let gained = 0;
  let cascades = 0;

  for (let step = 0; step < 30; step += 1) {
    const matches = findMatches(current, size);
    if (matches.length === 0) break;
    cascades += 1;
    cleared += matches.length;
    gained += matches.length * 10 * cascades;
    for (const index of matches) current[index] = EMPTY_CANDY;
    current = collapseAndRefill(current, size, colors, rng);
  }

  return { board: current, cleared, gained, cascades };
}

/** Intenta intercambiar dos fichas vecinas; solo es válido si forma al menos un grupo. */
export function trySwap(
  board: readonly number[],
  size: number,
  colors: number,
  a: number,
  b: number,
  rng: Rng = Math.random,
): DulceSwapResult {
  if (!areAdjacent(a, b, size)) {
    return { valid: false, board: [...board], cleared: 0, gained: 0, cascades: 0 };
  }
  const swapped = swapTiles(board, a, b);
  if (findMatches(swapped, size).length === 0) {
    return { valid: false, board: [...board], cleared: 0, gained: 0, cascades: 0 };
  }
  const resolved = resolveBoard(swapped, size, colors, rng);
  return { valid: true, ...resolved };
}

/** Si no quedan jugadas, mezcla el tablero hasta encontrar una combinación jugable. */
export function ensurePlayable(
  board: readonly number[],
  size: number,
  colors: number,
  rng: Rng = Math.random,
): number[] {
  if (hasPossibleMove(board, size)) return [...board];
  const tiles = board.filter((value) => value !== EMPTY_CANDY);
  for (let attempt = 0; attempt < 120; attempt += 1) {
    for (let index = tiles.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(rng() * (index + 1));
      [tiles[index], tiles[swapIndex]] = [tiles[swapIndex], tiles[index]];
    }
    if (findMatches(tiles, size).length === 0 && hasPossibleMove(tiles, size)) return [...tiles];
  }
  return createBoard({ size: size as DulceConfig['size'], colors: colors as DulceConfig['colors'] }, rng);
}

/**
 * Puntuación 0-1000: 500 base por alcanzar el objetivo + hasta 500 por eficiencia
 * (terminar usando como mucho la mitad de los movimientos disponibles).
 */
export function scoreDulce(params: {
  won: boolean;
  movesLeft: number;
  moves: number;
  points: number;
  targetPoints: number;
}): number {
  const { won, movesLeft, moves, points, targetPoints } = params;
  if (won) {
    const efficiency = clamp(movesLeft / Math.max(1, moves) / 0.5, 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * (points / Math.max(1, targetPoints)), 0, 449));
}

/** Semilla determinista para pruebas y tableros reproducibles. */
export function rngForSeed(seed: number): Rng {
  return mulberry32(seed);
}
