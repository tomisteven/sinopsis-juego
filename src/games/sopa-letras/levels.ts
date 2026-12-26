import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { SopaLevelConfig } from './logic';

const NAMES = [
  'Primera sopa',
  'Más palabras',
  'Diagonal',
  'Cruzadas',
  'Sopa grande',
  'Mente maestra',
];

function sizeFor(id: number): number {
  if (id <= 3) return 6;
  if (id <= 6) return 7;
  if (id <= 10) return 8;
  if (id <= 14) return 9;
  if (id <= 19) return 10;
  if (id <= 24) return 11;
  return 12;
}

function buildLevels(): LevelDefinition<SopaLevelConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const size = sizeFor(baseId);
    const wordCount = lerpInt(4, 12, t);
    const timeLimitMs = lerpInt(60, 240, t) * 1000;
    const minLen = baseId <= 15 ? 4 : 5;
    const maxLen = Math.max(minLen, lerpInt(5, 9, t));
    const diagonals = baseId > 5;
    const upDiagonals = baseId > 10;
    const reverse = baseId > 16;
    const config: SopaLevelConfig = {
      rows: size,
      cols: size,
      wordCount,
      timeLimitMs,
      minLen,
      maxLen,
      diagonals,
      upDiagonals,
      reverse,
    };
    const dirText = reverse
      ? 'en todas las direcciones, también al revés'
      : upDiagonals
        ? 'con diagonales en ambos sentidos'
        : diagonals
          ? 'con diagonales'
          : 'en horizontal y vertical';
    const summary = `Sopa de ${size}×${size} con ${wordCount} palabras de ${minLen} a ${maxLen} letras ${dirText}. ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [420, 600, 780]));
  });
}

export const LEVELS = buildLevels();
