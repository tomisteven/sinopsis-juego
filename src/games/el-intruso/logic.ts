import type { Rng } from '../../lib/random';
import { clamp, pick, randInt } from '../../lib/random';

export type IntrusoPairSet = 'shapes' | 'numbers' | 'letters';
export type IntrusoGridSize = 4 | 6 | 9 | 12 | 16 | 20 | 25 | 30 | 36;

export interface IntrusoConfig {
  rounds: number;
  timeLimitMs: number;
  gridSize: IntrusoGridSize;
  pairSets: IntrusoPairSet[];
}

export interface IntrusoRound {
  tiles: string[];
  oddIndex: number;
  columns: number;
  rows: number;
}

const PAIRS: Record<IntrusoPairSet, readonly [string, string][]> = {
  shapes: [
    ['●', '○'],
    ['▲', '△'],
    ['■', '□'],
    ['◆', '◇'],
    ['★', '☆'],
    ['▼', '▽'],
    ['◀', '◁'],
    ['▶', '▷'],
  ],
  numbers: [
    ['6', '9'],
    ['2', '5'],
    ['3', '8'],
    ['1', '7'],
    ['0', '6'],
    ['4', '9'],
    ['5', '6'],
    ['8', '9'],
  ],
  letters: [
    ['O', 'Q'],
    ['M', 'W'],
    ['b', 'd'],
    ['p', 'q'],
    ['E', 'F'],
    ['N', 'Z'],
    ['I', 'J'],
    ['P', 'R'],
  ],
};

const COLUMNS: Record<IntrusoGridSize, number> = {
  4: 2,
  6: 3,
  9: 3,
  12: 4,
  16: 4,
  20: 5,
  25: 5,
  30: 6,
  36: 6,
};

/** Genera una grilla donde todas las fichas son iguales salvo una. */
export function generateIntrusoRound(config: IntrusoConfig, rng: Rng = Math.random): IntrusoRound {
  const set = pick(rng, config.pairSets);
  const [base, odd] = pick(rng, PAIRS[set]);
  const oddIndex = randInt(rng, 0, config.gridSize - 1);
  const tiles = Array.from({ length: config.gridSize }, (_, index) =>
    index === oddIndex ? odd : base,
  );
  const columns = COLUMNS[config.gridSize] ?? 4;
  return { tiles, oddIndex, columns, rows: config.gridSize / columns };
}

/** Puntúa por rondas acertadas, tiempo restante y errores. */
export function scoreIntruso(params: {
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
  return clamp(Math.round(completion + speed - mistakes * 10), 0, 1000);
}
