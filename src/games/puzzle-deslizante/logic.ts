import type { Rng } from '../../lib/random';
import { clamp, pick, shuffle } from '../../lib/random';

export interface DeslizanteConfig {
  size: 3 | 4;
  timeLimitMs: number;
  maxMoves: number;
  parMoves: number;
  scrambleMoves: number;
  minManhattan: number;
}

export type SlideDirection = 'up' | 'down' | 'left' | 'right';

export function solvedBoard(size: number): number[] {
  return [...Array.from({ length: size * size - 1 }, (_, index) => index + 1), 0];
}

export function isSolved(tiles: readonly number[]): boolean {
  for (let index = 0; index < tiles.length - 1; index += 1) {
    if (tiles[index] !== index + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

/** Índices de las fichas que pueden deslizarse al hueco (vecinas ortogonales). */
export function getMovableTiles(tiles: readonly number[], size: number): number[] {
  const blank = tiles.indexOf(0);
  if (blank === -1) return [];
  const row = Math.floor(blank / size);
  const col = blank % size;
  const result: number[] = [];
  if (row > 0) result.push(blank - size);
  if (row < size - 1) result.push(blank + size);
  if (col > 0) result.push(blank - 1);
  if (col < size - 1) result.push(blank + 1);
  return result;
}

export function canSlide(tiles: readonly number[], size: number, tileIndex: number): boolean {
  return getMovableTiles(tiles, size).includes(tileIndex);
}

/** Devuelve una copia del tablero con la ficha `tileIndex` deslizada al hueco. */
export function slideTile(tiles: readonly number[], size: number, tileIndex: number): number[] {
  if (!canSlide(tiles, size, tileIndex)) return [...tiles];
  const next = [...tiles];
  const blank = next.indexOf(0);
  next[blank] = next[tileIndex];
  next[tileIndex] = 0;
  return next;
}

/** Distancia de Manhattan: suma de pasos mínimos de cada ficha hasta su posición meta. */
export function manhattanDistance(tiles: readonly number[], size: number): number {
  let total = 0;
  for (let index = 0; index < tiles.length; index += 1) {
    const value = tiles[index];
    if (value === 0) continue;
    const target = value - 1;
    const row = Math.floor(index / size);
    const col = index % size;
    const targetRow = Math.floor(target / size);
    const targetCol = target % size;
    total += Math.abs(row - targetRow) + Math.abs(col - targetCol);
  }
  return total;
}

export function countPlaced(tiles: readonly number[]): number {
  return tiles.reduce(
    (count, value, index) => (value !== 0 && value === index + 1 ? count + 1 : count),
    0,
  );
}

/**
 * Genera un tablero desordenado y SIEMPRE resoluble: parte de la solución y
 * aplica movimientos legales aleatorios sin deshacer el anterior. Reintenta
 * hasta alcanzar la dificultad mínima (distancia de Manhattan).
 */
export function generateScramble(
  config: Pick<DeslizanteConfig, 'size' | 'scrambleMoves' | 'minManhattan'>,
  rng: Rng = Math.random,
): number[] {
  const size = config.size;
  let best = solvedBoard(size);
  let bestDistance = -1;

  for (let attempt = 0; attempt < 80; attempt += 1) {
    let tiles = solvedBoard(size);
    let previousBlank = -1;
    for (let step = 0; step < config.scrambleMoves; step += 1) {
      const blank = tiles.indexOf(0);
      const movables = getMovableTiles(tiles, size);
      const withoutUndo = movables.filter((index) => index !== previousBlank);
      const pool = withoutUndo.length > 0 ? withoutUndo : movables;
      const chosen = pick(rng, shuffle(rng, pool));
      previousBlank = blank;
      tiles = slideTile(tiles, size, chosen);
    }

    if (isSolved(tiles)) continue;
    const distance = manhattanDistance(tiles, size);
    if (distance >= config.minManhattan) return tiles;
    if (distance > bestDistance) {
      bestDistance = distance;
      best = tiles;
    }
  }

  return best;
}

/**
 * Puntuación al resolver el puzzle:
 * 250 base + hasta 450 por movimientos (máximo si usas ≤ parMoves)
 * + hasta 300 por tiempo restante.
 */
export function scoreDeslizante(params: {
  moves: number;
  maxMoves: number;
  parMoves: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { moves, maxMoves, parMoves, remainingMs, timeLimitMs } = params;
  const moveSpan = Math.max(1, maxMoves - parMoves);
  const moveRatio = clamp((maxMoves - moves) / moveSpan, 0, 1);
  const timeRatio = clamp(remainingMs / timeLimitMs, 0, 1);
  return Math.round(250 + 450 * moveRatio + 300 * timeRatio);
}

/** Puntuación parcial (0-150) si se acaba el tiempo o los movimientos. */
export function partialDeslizanteScore(placed: number, totalTiles: number): number {
  if (totalTiles <= 0) return 0;
  return Math.round(150 * clamp(placed / totalTiles, 0, 1));
}
