import type { Rng } from '../../lib/random';
import { clamp } from '../../lib/random';

export interface TopoConfig {
  timeLimitMs: number;
  lifetimeMs: number;
  gapMs: number;
  maxActive: number;
  bombChance: number;
  parHits: number;
}

/** Estima cuántos topos hay que cazar para el 100 % según el ritmo de aparición. */
export function estimateParHits(
  config: Pick<TopoConfig, 'timeLimitMs' | 'lifetimeMs' | 'gapMs' | 'maxActive' | 'bombChance'>,
): number {
  const spawnRate = Math.min(1000 / Math.max(60, config.gapMs), (config.maxActive * 1000) / Math.max(200, config.lifetimeMs));
  const expectedSpawns = (config.timeLimitMs / 1000) * spawnRate;
  const expectedMoles = expectedSpawns * (1 - config.bombChance);
  return Math.max(6, Math.round(expectedMoles * 0.5));
}

/** 1000 puntos al alcanzar `parHits`; cada bomba tocada resta 40. */
export function scoreTopo(params: { hits: number; bombs: number; parHits: number }): number {
  const { hits, bombs, parHits } = params;
  if (parHits <= 0) return 0;
  return clamp(Math.round((1000 * hits) / parHits) - bombs * 40, 0, 1000);
}

/** Pausa hasta la próxima aparición, con una pequeña variación aleatoria. */
export function nextSpawnDelay(config: Pick<TopoConfig, 'gapMs'>, rng: Rng = Math.random): number {
  return Math.max(70, Math.round(config.gapMs * (0.85 + rng() * 0.3)));
}
