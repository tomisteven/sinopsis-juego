import type { Rng } from '../../lib/random';
import { randInt, sampleUnique } from '../../lib/random';

export interface SumaExactaConfig {
  rounds: number;
  timeLimitMs: number;
  gridSize: 3 | 4 | 5;
  maxValue: number;
  solutionTiles: 2 | 3 | 4;
}

export interface SumaBoard {
  target: number;
  tiles: number[];
  solutionIndices: number[];
}

/**
 * Genera un tablero con al menos una solución exacta: elige `solutionTiles`
 * fichas, su suma es el objetivo y rellena el resto con distractores.
 */
export function generateSumaBoard(
  config: Pick<SumaExactaConfig, 'gridSize' | 'maxValue' | 'solutionTiles'>,
  rng: Rng = Math.random,
): SumaBoard {
  const totalTiles = config.gridSize * config.gridSize;
  const solutionIndices = sampleUnique(
    rng,
    Array.from({ length: totalTiles }, (_, index) => index),
    config.solutionTiles,
  );
  const tiles = new Array<number>(totalTiles);
  const solutionSet = new Set(solutionIndices);
  let target = 0;

  for (const index of solutionIndices) {
    // Valores pequeños para que las soluciones sean variadas y no siempre triviales.
    const value = randInt(rng, 1, Math.max(2, Math.floor(config.maxValue * 0.7)));
    tiles[index] = value;
    target += value;
  }

  for (let index = 0; index < totalTiles; index += 1) {
    if (solutionSet.has(index)) continue;
    let value = randInt(rng, 1, config.maxValue);
    let guard = 0;
    while (value === target && guard < 30) {
      value = randInt(rng, 1, config.maxValue);
      guard += 1;
    }
    tiles[index] = value;
  }

  return { target, tiles, solutionIndices };
}

/** Comprueba si existe algún subconjunto de fichas que sume el objetivo. */
export function hasExactSum(tiles: readonly number[], target: number): boolean {
  const reachable = new Set<number>([0]);
  for (const tile of tiles) {
    for (const sum of [...reachable]) {
      const next = sum + tile;
      if (next === target) return true;
      if (next < target) reachable.add(next);
    }
  }
  return reachable.has(target);
}
