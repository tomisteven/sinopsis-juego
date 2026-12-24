import { clamp } from '../../lib/random';

export interface HanoiConfig {
  disks: number;
  maxMoves: number;
  timeLimitMs: number;
}

/** Movimientos mínimos para resolver la torre: 2^discos − 1. */
export function minHanoiMoves(disks: number): number {
  return 2 ** disks - 1;
}

/** Estado inicial: todos los discos en el primer poste (de mayor a menor, el tope al final). */
export function createHanoiPegs(disks: number): number[][] {
  return [Array.from({ length: disks }, (_, index) => disks - index), [], []];
}

/**
 * Mueve el disco superior de un poste a otro si el movimiento es válido.
 * Devuelve un estado nuevo o null si el movimiento no está permitido.
 */
export function moveHanoi(
  pegs: readonly (readonly number[])[],
  from: number,
  to: number,
): number[][] | null {
  if (from < 0 || from > 2 || to < 0 || to > 2 || from === to) return null;
  const source = pegs[from];
  const target = pegs[to];
  if (!source || !target || source.length === 0) return null;
  const moving = source[source.length - 1];
  const targetTop = target[target.length - 1];
  if (targetTop !== undefined && moving > targetTop) return null;
  const next = pegs.map((peg) => [...peg]);
  next[from].pop();
  next[to].push(moving);
  return next;
}

export function isHanoiSolved(pegs: readonly (readonly number[])[], disks: number): boolean {
  return pegs[0].length === 0 && pegs[1].length === 0 && pegs[2].length === disks;
}

/** Puntúa la torre resuelta: eficiencia de movimientos (550) + tiempo restante (450). */
export function scoreHanoi(params: {
  moves: number;
  minMoves: number;
  maxMoves: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { moves, minMoves, maxMoves, remainingMs, timeLimitMs } = params;
  const efficiency = clamp((maxMoves - moves) / Math.max(1, maxMoves - minMoves), 0, 1);
  const time = clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1);
  return clamp(Math.round(550 * efficiency + 450 * time), 0, 1000);
}

/** Puntuación parcial si se agotan los movimientos o el tiempo. */
export function partialHanoiScore(targetPegDisks: number, disks: number): number {
  if (disks <= 0) return 0;
  return clamp(Math.round(200 * (targetPegDisks / disks)), 0, 200);
}
