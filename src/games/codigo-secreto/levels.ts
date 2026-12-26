import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { CodigoConfig } from './logic';

const NAMES = [
  'Candado pequeño',
  'Más dígitos',
  'Cuatro posiciones',
  'Caja fuerte',
  'Bóveda maestra',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<CodigoConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const length: 3 | 4 = baseId <= 12 ? 3 : 4;
    const maxDigit = Math.min(9, 6 + Math.floor((baseId - 1) / 5));
    const attempts = Math.max(7, 10 - Math.floor((baseId - 1) / 7));
    const timeLimitMs = lerpInt(120, 210, t) * 1000;
    const config: CodigoConfig = { length, maxDigit, attempts, timeLimitMs };
    const summary = `Código de ${length} dígitos del 1 al ${maxDigit}, ${attempts} intentos y ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [420, 640, 820]));
  });
}

export const LEVELS = buildLevels();
