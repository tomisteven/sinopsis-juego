import type { Rng } from '../../lib/random';
import { randInt } from '../../lib/random';

export interface SimonConfig {
  pads: 4 | 6;
  startLength: number;
  rounds: number;
  flashMs: number;
  gapMs: number;
}

/** Puntos por superar la ronda `roundNumber` (1-based) con una secuencia de `length` pasos. */
export function roundPoints(roundNumber: number, length: number): number {
  return 40 + 25 * roundNumber + 5 * length;
}

/** Puntuación máxima teórica del nivel (completar todas las rondas sin fallos). */
export function maxScoreSimon(config: SimonConfig): number {
  let total = 0;
  for (let round = 1; round <= config.rounds; round += 1) {
    total += roundPoints(round, config.startLength + round - 1);
  }
  return total;
}

export function createSimonSequence(
  length: number,
  pads: number,
  rng: Rng = Math.random,
): number[] {
  return Array.from({ length }, () => randInt(rng, 0, pads - 1));
}

export function appendSimonStep(sequence: readonly number[], pads: number, rng: Rng = Math.random): number[] {
  return [...sequence, randInt(rng, 0, pads - 1)];
}
