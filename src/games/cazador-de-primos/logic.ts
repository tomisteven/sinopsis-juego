import type { Rng } from '../../lib/random';
import { clamp, pick, randInt, sampleUnique, shuffle } from '../../lib/random';

export type PrimosRule = 'primes' | 'multiples' | 'squares' | 'even' | 'odd';
export type PrimosGridSize = 9 | 12 | 16 | 20 | 25;

export interface PrimosConfig {
  rounds: number;
  timeLimitMs: number;
  maxNumber: number;
  gridSize: PrimosGridSize;
  rules: PrimosRule[];
}

export interface PrimosRound {
  rule: PrimosRule;
  label: string;
  numbers: number[];
  matches: number[];
  columns: number;
}

export function isPrime(value: number): boolean {
  if (!Number.isInteger(value) || value < 2) return false;
  if (value % 2 === 0) return value === 2;
  for (let divisor = 3; divisor * divisor <= value; divisor += 2) {
    if (value % divisor === 0) return false;
  }
  return true;
}

export function isPerfectSquare(value: number): boolean {
  if (!Number.isInteger(value) || value < 1) return false;
  const root = Math.round(Math.sqrt(value));
  return root * root === value;
}

function columnsFor(gridSize: PrimosGridSize): number {
  if (gridSize === 9) return 3;
  if (gridSize === 25) return 5;
  return 4;
}

/** Genera una ronda con números únicos, al menos dos objetivos y al menos dos distractores. */
export function generatePrimosRound(config: PrimosConfig, rng: Rng = Math.random): PrimosRound {
  const count = config.gridSize;
  const columns = columnsFor(config.gridSize);
  const rule = pick(rng, config.rules);
  const maxNumber = Math.max(count, config.maxNumber, 24);
  let divisor = 0;
  let predicate: (value: number) => boolean;
  let label: string;

  switch (rule) {
    case 'primes':
      predicate = isPrime;
      label = 'Toca todos los números primos';
      break;
    case 'multiples': {
      const divisors = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(
        (candidate) => Math.floor(maxNumber / candidate) >= 3,
      );
      divisor = pick(rng, divisors.length > 0 ? divisors : [2]);
      predicate = (value) => value % divisor === 0;
      label = `Toca todos los múltiplos de ${divisor}`;
      break;
    }
    case 'squares':
      predicate = isPerfectSquare;
      label = 'Toca todos los cuadrados perfectos';
      break;
    case 'even':
      predicate = (value) => value % 2 === 0;
      label = 'Toca todos los números pares';
      break;
    case 'odd':
    default:
      predicate = (value) => value % 2 === 1;
      label = 'Toca todos los números impares';
      break;
  }

  const all = Array.from({ length: maxNumber }, (_, index) => index + 1);
  const matchPool = all.filter(predicate);
  const nonMatchPool = all.filter((value) => !predicate(value));
  const maxMatches = Math.min(count - 2, matchPool.length);
  const minMatches = Math.max(2, count - nonMatchPool.length);
  const upper = Math.max(minMatches, Math.min(maxMatches, Math.round(count * 0.5)));
  const lower = Math.max(minMatches, Math.min(upper, Math.round(count * 0.25)));
  const matchCount = randInt(rng, lower, upper);
  const chosenMatches = sampleUnique(rng, matchPool, matchCount);
  const chosenOthers = sampleUnique(rng, nonMatchPool, count - chosenMatches.length);
  const numbers = shuffle(rng, [...chosenMatches, ...chosenOthers]);
  const matches = numbers
    .map((value, index) => (predicate(value) ? index : -1))
    .filter((index) => index >= 0);
  return { rule, label, numbers, matches, columns };
}

/** Puntúa según rondas completadas, tiempo restante y errores. */
export function scorePrimos(params: {
  roundsCompleted: number;
  totalRounds: number;
  mistakes: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { roundsCompleted, totalRounds, mistakes, remainingMs, timeLimitMs } = params;
  if (totalRounds <= 0) return 0;
  const completion = 700 * clamp(roundsCompleted / totalRounds, 0, 1);
  const speed = 300 * clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1);
  return clamp(Math.round(completion + speed - mistakes * 8), 0, 1000);
}
