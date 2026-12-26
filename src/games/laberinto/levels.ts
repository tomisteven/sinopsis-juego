import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { LaberintoConfig } from './logic';

const NAMES = [
  'Primer pasillo',
  'Callejones',
  'Bifurcaciones',
  'Laberinto',
  'Laberinto experto',
  'Mente maestra',
];

function sizeFor(id: number): number {
  if (id <= 3) return 5;
  if (id <= 6) return 6;
  if (id <= 9) return 7;
  if (id <= 12) return 8;
  if (id <= 15) return 9;
  if (id <= 18) return 10;
  if (id <= 21) return 11;
  if (id <= 25) return 12;
  return 13;
}

function buildLevels(): LevelDefinition<LaberintoConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const size = sizeFor(baseId);
    const timeLimitMs = lerpInt(45, 150, t) * 1000;
    const seed = 1000 + id * 37;
    const config: LaberintoConfig = { size, timeLimitMs, seed };
    const summary = `Laberinto de ${size}×${size} casillas. Llegá a la meta en ${Math.round(
      timeLimitMs / 1000,
    )} segundos; cuanto menos rodeos des, más puntos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [420, 600, 760]));
  });
}

export const LEVELS = buildLevels();
