import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import { estimateParHits, nextSpawnDelay, scoreTopo } from './logic';

describe('Topo Loco', () => {
  it('tiene 300 partidas (30 niveles × 10) con ritmo creciente y meta calculada', () => {
    expect(LEVELS).toHaveLength(300);
    const first = LEVELS[0].config;
    const last = LEVELS[LEVELS.length - 1].config;
    expect(last.timeLimitMs).toBeGreaterThan(first.timeLimitMs);
    expect(last.lifetimeMs).toBeLessThan(first.lifetimeMs);
    expect(last.gapMs).toBeLessThan(first.gapMs);
    expect(last.maxActive).toBeGreaterThan(first.maxActive);
    expect(last.bombChance).toBeGreaterThan(first.bombChance);
    for (const level of LEVELS) {
      const { parHits, ...rest } = level.config;
      expect(parHits).toBe(estimateParHits(rest));
      expect(parHits).toBeGreaterThanOrEqual(6);
      expect(level.config.bombChance).toBeGreaterThanOrEqual(0);
      expect(level.config.bombChance).toBeLessThanOrEqual(0.3);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('puntúa por topos cazados y resta por bombas', () => {
    expect(scoreTopo({ hits: 20, bombs: 0, parHits: 20 })).toBe(1000);
    expect(scoreTopo({ hits: 10, bombs: 0, parHits: 20 })).toBe(500);
    expect(scoreTopo({ hits: 10, bombs: 2, parHits: 20 })).toBe(420);
    expect(scoreTopo({ hits: 40, bombs: 0, parHits: 20 })).toBe(1000);
    expect(scoreTopo({ hits: 0, bombs: 3, parHits: 20 })).toBe(0);
    expect(scoreTopo({ hits: 5, bombs: 0, parHits: 0 })).toBe(0);
  });

  it('calcula pausas de aparición dentro de un rango razonable', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const delay = nextSpawnDelay({ gapMs: 400 }, () => seed / 51);
      expect(delay).toBeGreaterThanOrEqual(340);
      expect(delay).toBeLessThanOrEqual(460);
    }
    expect(nextSpawnDelay({ gapMs: 10 }, () => 0)).toBe(70);
  });
});
