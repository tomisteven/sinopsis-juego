import type { LevelDefinition } from '../../types/game';
import { lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { SumaExactaConfig } from './logic';

const NAMES = [
  'Primer blanco',
  'Tres en cuenta',
  'Cuadrado perfecto',
  'Suma fina',
  'Constelación',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<SumaExactaConfig>[] {
  return Array.from({ length: 30 }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const rounds = lerpInt(4, 10, t);
    const timeLimitMs = Math.round((60 + t * 120) / 5) * 5_000;
    const gridSize: 3 | 4 | 5 = id <= 7 ? 3 : id <= 19 ? 4 : 5;
    const maxValue = lerpInt(9, 60, t);
    const solutionTiles: 2 | 3 | 4 = id <= 5 ? 2 : id <= 22 ? 3 : 4;
    const config: SumaExactaConfig = { rounds, timeLimitMs, gridSize, maxValue, solutionTiles };
    const summary = `Cuadrícula ${gridSize}×${gridSize}, fichas hasta ${maxValue} y objetivos de ${solutionTiles} números. ${rounds} rondas en ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 125));
  });
}

export const LEVELS = buildLevels();
