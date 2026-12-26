import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { PalabraConfig } from './logic';

const NAMES = [
  'Primera palabra',
  'Dos palabras',
  'Palabras largas',
  'Letras tramposas',
  'Sin margen',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<PalabraConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const words = lerpInt(1, 5, t);
    const minLen = baseId <= 12 ? 4 : baseId <= 22 ? 5 : 6;
    const maxLen = Math.max(minLen, lerpInt(6, 12, t));
    const maxErrors = lerpInt(7, 4, t);
    const timeLimitMs = lerpInt(60, 200, t) * 1000;
    const config: PalabraConfig = { words, minLen, maxLen, maxErrors, timeLimitMs };
    const summary = `${words} ${words === 1 ? 'palabra' : 'palabras'} de ${minLen} a ${maxLen} letras, ${maxErrors} fallos permitidos y ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [420, 620, 800]));
  });
}

export const LEVELS = buildLevels();
