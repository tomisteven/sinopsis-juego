import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerp, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import { estimateParHits, type TopoConfig } from './logic';

const NAMES = [
  'Primer topo',
  'Más rápido',
  'Bombas',
  'Doble topo',
  'Fiebre de topos',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<TopoConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const timeLimitMs = lerpInt(30, 60, t) * 1000;
    const lifetimeMs = Math.round(lerp(1600, 700, t) / 50) * 50;
    const gapMs = Math.round(lerp(700, 190, t) / 10) * 10;
    const maxActive = lerpInt(1, 3, t);
    const bombChance = baseId <= 4 ? 0 : Number(lerp(0.08, 0.24, (baseId - 5) / 25).toFixed(2));
    const base = { timeLimitMs, lifetimeMs, gapMs, maxActive, bombChance };
    const parHits = estimateParHits(base);
    const config: TopoConfig = { ...base, parHits };
    const summary = `${Math.round(timeLimitMs / 1000)} segundos con topos que duran ${(
      lifetimeMs / 1000
    )
      .toFixed(2)
      .replace('.', ',')} s y hasta ${maxActive} a la vez${bombChance > 0 ? `; ${Math.round(bombChance * 100)} % son bombas` : ', sin bombas'}. Meta: ${parHits} topos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [450, 640, 800]));
  });
}

export const LEVELS = buildLevels();
