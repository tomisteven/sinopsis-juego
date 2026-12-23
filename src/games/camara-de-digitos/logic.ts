import type { Rng } from '../../lib/random';
import { pick, randInt } from '../../lib/random';

export type RecallMode = 'forward' | 'reverse' | 'ascending' | 'mixed';
export type RecallOperation = 'forward' | 'reverse' | 'ascending';

export interface CamaraConfig {
  rounds: number;
  startDigits: number;
  step: number;
  showMs: number;
  mode: RecallMode;
}

export const RECALL_OPERATIONS: readonly RecallOperation[] = [
  'forward',
  'reverse',
  'ascending',
];

export const OPERATION_LABEL: Record<RecallOperation, string> = {
  forward: 'Mismo orden',
  reverse: 'Al revés',
  ascending: 'De menor a mayor',
};

export const OPERATION_INSTRUCTION: Record<RecallOperation, string> = {
  forward: 'Escríbelo en el mismo orden',
  reverse: 'Escríbelo al revés',
  ascending: 'Escríbelo de menor a mayor',
};

export function resolveOperation(mode: RecallMode, rng: Rng = Math.random): RecallOperation {
  if (mode !== 'mixed') return mode;
  return pick(rng, RECALL_OPERATIONS);
}

export function generateDigits(length: number, rng: Rng = Math.random): number[] {
  return Array.from({ length }, () => randInt(rng, 0, 9));
}

/** Transforma la secuencia mostrada en la respuesta que debe teclear el jugador. */
export function applyRecall(sequence: readonly number[], operation: RecallOperation): number[] {
  if (operation === 'reverse') return [...sequence].reverse();
  if (operation === 'ascending') return [...sequence].sort((a, b) => a - b);
  return [...sequence];
}

export function digitsEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function sequenceLength(config: Pick<CamaraConfig, 'startDigits' | 'step'>, roundIndex: number): number {
  return config.startDigits + roundIndex * config.step;
}

/** Puntos por superar una ronda (1-based) con una secuencia de `length` dígitos. */
export function roundPointsCamara(roundNumber: number, length: number): number {
  return 30 + 18 * roundNumber + 5 * length;
}

/** Puntuación máxima teórica del nivel (completar todas las rondas sin fallos). */
export function maxScoreCamara(config: CamaraConfig): number {
  let total = 0;
  for (let round = 1; round <= config.rounds; round += 1) {
    total += roundPointsCamara(round, sequenceLength(config, round - 1));
  }
  return total;
}
