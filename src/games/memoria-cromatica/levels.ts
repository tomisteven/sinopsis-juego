import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerp, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { CromaticaConfig } from './logic';

const NAMES = [
  'Primer cambio',
  'Cuatro colores',
  'Nueve casillas',
  'Tono cercano',
  'Dieciséis casillas',
  'Mente maestra',
];

function gridSizeFor(id: number): 2 | 3 | 4 {
  if (id <= 5) return 2;
  if (id <= 16) return 3;
  return 4;
}

function buildLevels(): LevelDefinition<CromaticaConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(4, 10, t);
    const gridSize = gridSizeFor(baseId);
    const showMs = Math.round(lerp(3000, 1200, t) / 50) * 50;
    const timeLimitMs = lerpInt(45, 120, t) * 1000;
    const hueShift = lerpInt(150, 28, t);
    const config: CromaticaConfig = { rounds, gridSize, showMs, timeLimitMs, hueShift };
    const summary = `${rounds} rondas en grillas de ${gridSize}×${gridSize}, ${(
      showMs / 1000
    )
      .toFixed(2)
      .replace('.', ',')} s para memorizar y cambios de ${hueShift}° de tono. ${Math.round(
      timeLimitMs / 1000,
    )} segundos en total.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [450, 640, 800]));
  });
}

export const LEVELS = buildLevels();
