import type { Rng } from '../../lib/random';
import { clamp, sampleUnique, shuffle } from '../../lib/random';

export interface MemoriaConfig {
  pairs: number;
  columns: 4 | 5 | 6;
  timeLimitMs: number;
  maxMoves: number;
}

export interface MemoriaCard {
  id: number;
  pairKey: number;
  symbol: string;
}

export const MEMORY_SYMBOLS: readonly string[] = [
  '🚀', '🧠', '⚡', '🔥', '🌙', '🎯', '💎', '🎲',
  '🧩', '🪐', '🍀', '👾', '🦊', '🐙', '🎸', '🏆',
  '🍕', '🌈', '❄️', '🔔', '🎁', '🧿', '⭐', '🍉',
];

/** Crea un mazo barajado con `pairs` parejas de símbolos únicos. */
export function createDeck(pairs: number, rng: Rng = Math.random): MemoriaCard[] {
  const symbols = sampleUnique(rng, MEMORY_SYMBOLS, pairs);
  const rawCards = symbols.flatMap((symbol, pairKey) => [
    { pairKey, symbol },
    { pairKey, symbol },
  ]);
  return shuffle(rng, rawCards).map((card, index) => ({ ...card, id: index }));
}

/**
 * Puntuación al completar todas las parejas:
 * 300 base + hasta 350 por eficiencia de movimientos + hasta 350 por tiempo restante.
 */
export function scoreMemoria(params: {
  pairs: number;
  moves: number;
  maxMoves: number;
  timeLimitMs: number;
  remainingMs: number;
}): number {
  const { pairs, moves, maxMoves, timeLimitMs, remainingMs } = params;
  const moveSpan = Math.max(1, maxMoves - pairs);
  const extraMoves = Math.max(0, moves - pairs);
  const moveRatio = clamp(1 - extraMoves / moveSpan, 0, 1);
  const timeRatio = clamp(remainingMs / timeLimitMs, 0, 1);
  return Math.round(300 + 350 * moveRatio + 350 * timeRatio);
}
