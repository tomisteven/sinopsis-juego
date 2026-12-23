import type { Rng } from '../../lib/random';
import { clamp, shuffle } from '../../lib/random';

export interface TablaConfig {
  size: 3 | 4 | 5;
  order: 'asc' | 'desc';
  timeLimitMs: number;
}

/** Tablero Schulte: números del 1 a size² en posiciones aleatorias. */
export function generateTablaBoard(size: number, rng: Rng = Math.random): number[] {
  const total = size * size;
  return shuffle(
    rng,
    Array.from({ length: total }, (_, index) => index + 1),
  );
}

/**
 * Puntuación al completar la tabla:
 * 300 base + hasta 450 por tiempo restante + hasta 250 por precisión (máx. 5 fallos).
 */
export function scoreTabla(params: {
  remainingMs: number;
  timeLimitMs: number;
  errors: number;
}): number {
  const { remainingMs, timeLimitMs, errors } = params;
  const timeRatio = clamp(remainingMs / timeLimitMs, 0, 1);
  const precisionRatio = clamp(1 - errors / 5, 0, 1);
  return Math.round(300 + 450 * timeRatio + 250 * precisionRatio);
}

/** Puntuación parcial si se agota el tiempo antes de terminar la tabla. */
export function partialTablaScore(found: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round(300 * clamp(found / total, 0, 1));
}
