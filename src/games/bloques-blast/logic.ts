import { clamp, type Rng } from '../../lib/random';

export interface BloquesConfig {
  size: 6 | 7 | 8;
  hands: number;
  targetLines: number;
  colors: number;
  /** Tamaño máximo de pieza (en casillas) que puede aparecer en la mano. */
  maxCells: 3 | 4 | 5;
  seed: number;
}

export type Cell = [number, number];

export interface ShapeDef {
  id: string;
  cells: Cell[];
  weight: number;
}

export interface Piece {
  shapeId: string;
  color: number;
  cells: Cell[];
}

export const EMPTY_BLOCK = -1;

export const SHAPES: readonly ShapeDef[] = [
  { id: 'punto', cells: [[0, 0]], weight: 0.7 },
  { id: 'domino-h', cells: [[0, 0], [0, 1]], weight: 4 },
  { id: 'domino-v', cells: [[0, 0], [1, 0]], weight: 4 },
  { id: 'linea3-h', cells: [[0, 0], [0, 1], [0, 2]], weight: 2.6 },
  { id: 'linea3-v', cells: [[0, 0], [1, 0], [2, 0]], weight: 2.6 },
  { id: 'codo-1', cells: [[0, 0], [0, 1], [1, 0]], weight: 1.8 },
  { id: 'codo-2', cells: [[0, 0], [0, 1], [1, 1]], weight: 1.8 },
  { id: 'codo-3', cells: [[0, 0], [1, 0], [1, 1]], weight: 1.8 },
  { id: 'codo-4', cells: [[0, 1], [1, 0], [1, 1]], weight: 1.8 },
  { id: 'cuadrado', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 1.5 },
  { id: 'linea4-h', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 0.9 },
  { id: 'linea4-v', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 0.9 },
  { id: 'ele-1', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 1.2 },
  { id: 'ele-2', cells: [[0, 0], [0, 1], [0, 2], [1, 2]], weight: 1.2 },
  { id: 'ele-3', cells: [[0, 0], [0, 1], [1, 0], [2, 0]], weight: 1.2 },
  { id: 'ele-4', cells: [[0, 0], [1, 0], [1, 1], [1, 2]], weight: 1.2 },
  { id: 'efe', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], weight: 0.8 },
  { id: 'zeta-1', cells: [[0, 0], [0, 1], [1, 1], [1, 2]], weight: 0.7 },
  { id: 'zeta-2', cells: [[0, 1], [0, 2], [1, 0], [1, 1]], weight: 0.7 },
  { id: 'cruz', cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], weight: 0.5 },
];

export function shapeById(id: string): ShapeDef {
  const shape = SHAPES.find((candidate) => candidate.id === id);
  if (!shape) throw new Error(`Pieza desconocida: ${id}`);
  return shape;
}

export function pieceBounds(piece: Pick<Piece, 'cells'>): { rows: number; cols: number } {
  let rows = 0;
  let cols = 0;
  for (const [row, col] of piece.cells) {
    rows = Math.max(rows, row + 1);
    cols = Math.max(cols, col + 1);
  }
  return { rows, cols };
}

/**
 * Esquina superior izquierda para que la pieza quede centrada en la casilla tocada.
 * Si se indica el tamaño del tablero, la pieza se corre hacia adentro cerca de los bordes.
 */
export function anchorTopLeft(
  piece: Pick<Piece, 'cells'>,
  row: number,
  col: number,
  size?: number,
): { row: number; col: number } {
  const bounds = pieceBounds(piece);
  let top = row - Math.floor(bounds.rows / 2);
  let left = col - Math.floor(bounds.cols / 2);
  if (size !== undefined) {
    top = clamp(top, 0, Math.max(0, size - bounds.rows));
    left = clamp(left, 0, Math.max(0, size - bounds.cols));
  }
  return { row: top, col: left };
}

export function emptyBlocksBoard(size: number): number[] {
  return new Array<number>(size * size).fill(EMPTY_BLOCK);
}

function weightedShape(rng: Rng, maxCells: number): ShapeDef {
  const pool = SHAPES.filter((shape) => shape.cells.length <= maxCells);
  const total = pool.reduce((sum, shape) => sum + shape.weight, 0);
  let roll = rng() * total;
  for (const shape of pool) {
    roll -= shape.weight;
    if (roll <= 0) return shape;
  }
  return pool[pool.length - 1];
}

/** Genera una mano de tres piezas con colores y formas aleatorias. */
export function generateHand(
  config: Pick<BloquesConfig, 'maxCells' | 'colors'>,
  rng: Rng = Math.random,
): Piece[] {
  return Array.from({ length: 3 }, () => {
    const shape = weightedShape(rng, config.maxCells);
    return {
      shapeId: shape.id,
      color: Math.floor(rng() * config.colors),
      cells: shape.cells.map(([row, col]) => [row, col] as Cell),
    };
  });
}

export function canPlace(
  board: readonly number[],
  size: number,
  piece: Pick<Piece, 'cells'>,
  row: number,
  col: number,
): boolean {
  for (const [dr, dc] of piece.cells) {
    const targetRow = row + dr;
    const targetCol = col + dc;
    if (targetRow < 0 || targetRow >= size || targetCol < 0 || targetCol >= size) return false;
    if (board[targetRow * size + targetCol] !== EMPTY_BLOCK) return false;
  }
  return true;
}

export function placePiece(
  board: readonly number[],
  size: number,
  piece: Pick<Piece, 'cells' | 'color'>,
  row: number,
  col: number,
): { board: number[]; linesCleared: number; clearedCells: number[]; pointsGained: number } {
  if (!canPlace(board, size, piece, row, col)) {
    return { board: [...board], linesCleared: 0, clearedCells: [], pointsGained: 0 };
  }
  const next = [...board];
  for (const [dr, dc] of piece.cells) {
    next[(row + dr) * size + col + dc] = piece.color;
  }

  const fullRows: number[] = [];
  const fullCols: number[] = [];
  for (let r = 0; r < size; r += 1) {
    let full = true;
    for (let c = 0; c < size; c += 1) {
      if (next[r * size + c] === EMPTY_BLOCK) {
        full = false;
        break;
      }
    }
    if (full) fullRows.push(r);
  }
  for (let c = 0; c < size; c += 1) {
    let full = true;
    for (let r = 0; r < size; r += 1) {
      if (next[r * size + c] === EMPTY_BLOCK) {
        full = false;
        break;
      }
    }
    if (full) fullCols.push(c);
  }

  const cleared = new Set<number>();
  for (const r of fullRows) for (let c = 0; c < size; c += 1) cleared.add(r * size + c);
  for (const c of fullCols) for (let r = 0; r < size; r += 1) cleared.add(r * size + c);
  for (const index of cleared) next[index] = EMPTY_BLOCK;

  const linesCleared = fullRows.length + fullCols.length;
  const pointsGained = linesCleared > 0 ? linesCleared * linesCleared * 10 : 0;
  return { board: next, linesCleared, clearedCells: [...cleared], pointsGained };
}

export function hasPlacement(
  board: readonly number[],
  size: number,
  piece: Pick<Piece, 'cells'>,
): boolean {
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (canPlace(board, size, piece, row, col)) return true;
    }
  }
  return false;
}

export function hasAnyPlacement(
  board: readonly number[],
  size: number,
  pieces: readonly Pick<Piece, 'cells'>[],
): boolean {
  return pieces.some((piece) => hasPlacement(board, size, piece));
}

/** Genera una mano nueva que tenga al menos una pieza colocable en el tablero actual. */
export function generatePlayableHand(
  board: readonly number[],
  config: Pick<BloquesConfig, 'size' | 'maxCells' | 'colors'>,
  rng: Rng = Math.random,
): Piece[] {
  let fallback: Piece[] = [];
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const hand = generateHand(config, rng);
    fallback = hand;
    if (hasAnyPlacement(board, config.size, hand)) return hand;
  }
  return fallback;
}

/**
 * Puntuación 0-1000: 500 base por completar las líneas pedidas + hasta 500 según
 * la capacidad que quede sin usar (manos y piezas restantes).
 */
export function scoreBloques(params: {
  won: boolean;
  lines: number;
  targetLines: number;
  remainingCapacity: number;
  totalCapacity: number;
}): number {
  const { won, lines, targetLines, remainingCapacity, totalCapacity } = params;
  if (won) {
    const efficiency = clamp(remainingCapacity / Math.max(1, totalCapacity), 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * (lines / Math.max(1, targetLines)), 0, 449));
}
