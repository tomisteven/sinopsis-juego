import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt } from '../../lib/random';

export type MatrizKind = 'linear' | 'product' | 'rowSum' | 'colSum';

export interface MatrizConfig {
  rounds: number;
  timeLimitMs: number;
  size: 2 | 3 | 4;
  kinds: MatrizKind[];
  maxBase: number;
}

export interface MatrizPuzzle {
  kind: MatrizKind;
  size: number;
  cells: (number | null)[];
  missingIndex: number;
  answer: number;
  options: string[];
  answerIndex: number;
}

function buildGrid(kind: MatrizKind, size: number, maxBase: number, rng: Rng): number[] {
  const total = size * size;
  if (kind === 'linear') {
    const base = randInt(rng, 2, Math.max(3, maxBase));
    const dr = randInt(rng, 1, Math.max(2, Math.round(maxBase / 3)));
    const dc = randInt(rng, 1, Math.max(2, Math.round(maxBase / 3)));
    return Array.from(
      { length: total },
      (_, index) => base + Math.floor(index / size) * dr + (index % size) * dc,
    );
  }
  if (kind === 'product') {
    const maxFactor = Math.max(3, Math.min(9, Math.round(maxBase / 2)));
    const rowFactors = Array.from({ length: size }, () => randInt(rng, 2, maxFactor));
    const colFactors = Array.from({ length: size }, () => randInt(rng, 2, maxFactor));
    return Array.from(
      { length: total },
      (_, index) => rowFactors[Math.floor(index / size)] * colFactors[index % size],
    );
  }
  if (kind === 'rowSum') {
    const sum = randInt(rng, size * 5, size * 5 + maxBase * 2);
    const grid: number[] = [];
    for (let row = 0; row < size; row += 1) {
      const parts = new Array<number>(size).fill(1);
      let rest = sum - size;
      for (let col = 0; col < size - 1; col += 1) {
        const take = rest > 0 ? randInt(rng, 0, rest) : 0;
        parts[col] += take;
        rest -= take;
      }
      parts[size - 1] += rest;
      grid.push(...parts);
    }
    return grid;
  }
  // colSum: todas las columnas suman lo mismo.
  const sum = randInt(rng, size * 5, size * 5 + maxBase * 2);
  const grid = new Array<number>(total).fill(1);
  for (let col = 0; col < size; col += 1) {
    const parts = new Array<number>(size).fill(1);
    let rest = sum - size;
    for (let row = 0; row < size - 1; row += 1) {
      const take = rest > 0 ? randInt(rng, 0, rest) : 0;
      parts[row] += take;
      rest -= take;
    }
    parts[size - 1] += rest;
    for (let row = 0; row < size; row += 1) grid[row * size + col] = parts[row];
  }
  return grid;
}

/** Genera una matriz numérica con una casilla oculta que se deduce por su patrón. */
export function generateMatrizPuzzle(config: MatrizConfig, rng: Rng = Math.random): MatrizPuzzle {
  const kind = pick(rng, config.kinds);
  const grid = buildGrid(kind, config.size, config.maxBase, rng);
  const missingIndex = randInt(rng, 0, grid.length - 1);
  const answer = grid[missingIndex];
  const row = Math.floor(missingIndex / config.size);
  const col = missingIndex % config.size;
  let rowVisibleSum = 0;
  let colVisibleSum = 0;
  for (let i = 0; i < config.size; i += 1) {
    if (i !== col) rowVisibleSum += grid[row * config.size + i];
    if (i !== row) colVisibleSum += grid[i * config.size + col];
  }
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    rowVisibleSum,
    colVisibleSum,
    Math.round(answer * 1.5),
    Math.max(1, Math.round(answer * 0.5)),
    answer + Math.max(2, Math.round(answer * 0.15)),
    answer - Math.max(2, Math.round(answer * 0.15)),
  ].filter((value) => value >= 0 && value !== answer);
  const distractors = buildDistractors(rng, answer, candidates, {
    min: 0,
    max: Math.max(answer * 2 + 20, config.maxBase * 4),
    count: 3,
  });
  const { options, answerIndex } = buildOptions(rng, answer, distractors);
  const cells = grid.map((value, index) => (index === missingIndex ? null : value));
  return { kind, size: config.size, cells, missingIndex, answer, options, answerIndex };
}
