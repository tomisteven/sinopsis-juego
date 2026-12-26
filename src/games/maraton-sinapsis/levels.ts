import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, makeLevel, normalizeTargets, progressForLevel, tierForLevel } from '../levelHelpers';
import type { MarathonConfig } from './logic';

const NAMES = [
  'Calentamiento',
  'Ritmo firme',
  'Sin red',
  'Pulso de acero',
  'Presión alta',
  'Hasta que te confundas',
];

const TIER_LABEL = [
  'Nivel base (0)',
  'Nivel inicial 1',
  'Nivel inicial 2',
  'Nivel inicial 3',
  'Nivel máximo (4)',
];

function buildLevels(): LevelDefinition<MarathonConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const tier = tierForLevel(id);
    const timeScale = Number((1.5 - t * 0.72).toFixed(2));
    const config: MarathonConfig = { startTier: tier, timeScale };
    const timePercent = Math.round((timeScale - 1) * 100);
    const timeText =
      timePercent > 0
        ? `${timePercent} % más de tiempo`
        : timePercent < 0
          ? `${Math.abs(timePercent)} % menos de tiempo`
          : 'tiempo justo';
    const summary = `${TIER_LABEL[tier]} y ${timeText} (×${timeScale.toFixed(2)}). La dificultad sube cada 4 aciertos y el primer fallo termina la racha.`;
    const one = Math.round(180 + t * 220);
    const two = Math.round(320 + t * 360);
    const three = Math.round(480 + t * 500);
    return makeLevel(id, NAMES, config, summary, normalizeTargets([one, two, three]));
  });
}

export const LEVELS = buildLevels();
