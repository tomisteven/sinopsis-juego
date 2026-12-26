import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { CazaConfig, CazaRule } from './logic';

const NAMES = [
  'Primera cacería',
  'Mayor o menor',
  'Múltiplos',
  'El intruso',
  'Cazador implacable',
  'Mente maestra',
];

function rulesFor(id: number): CazaRule[] {
  if (id <= 4) return ['exact'];
  if (id <= 8) return ['exact', 'max', 'min'];
  if (id <= 12) return ['exact', 'max', 'min', 'multiple'];
  if (id <= 17) return ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'];
  return ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'];
}

function buildLevels(): LevelDefinition<CazaConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const seconds = lerpInt(35, 55, t);
    const holes: 9 | 12 | 16 = baseId <= 5 ? 9 : baseId <= 14 ? 12 : 16;
    const activeCount = lerpInt(3, 7, t);
    const lifetimeMs = Math.round(lerpInt(2400, 1300, t) / 50) * 50;
    const gapMs = Math.round(lerpInt(280, 160, t) / 10) * 10;
    const parHits = lerpInt(26, 42, t);
    const maxValue = lerpInt(30, 160, t);
    const rules = rulesFor(baseId);
    const config: CazaConfig = {
      timeLimitMs: seconds * 1000,
      holes,
      activeCount,
      lifetimeMs,
      gapMs,
      parHits,
      maxValue,
      rules,
    };
    const summary = `${holes} madrigueras, ${activeCount} números a la vista y ${rules.length} tipos de objetivo. ${seconds} segundos de cacería.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [430, 640, 800]));
  });
}

export const LEVELS = buildLevels();
