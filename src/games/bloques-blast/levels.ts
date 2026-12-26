import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { BloquesConfig } from './logic';

const NAMES = [
  'Primeros bloques',
  'Encaje perfecto',
  'Líneas y más líneas',
  'Rompefilas',
  'Bloques expertos',
  'Mente de arquitecto',
];

// [tamaño, manos, líneas objetivo, colores, celdas máximas de pieza]
const PLAN: readonly [BloquesConfig['size'], number, number, number, BloquesConfig['maxCells']][] = [
  [6, 4, 2, 4, 3],
  [6, 4, 2, 4, 3],
  [6, 4, 3, 4, 3],
  [6, 5, 3, 4, 3],
  [6, 5, 3, 4, 3],
  [6, 5, 4, 4, 3],
  [6, 5, 3, 5, 4],
  [6, 5, 4, 5, 4],
  [6, 6, 4, 5, 4],
  [6, 6, 5, 5, 4],
  [7, 6, 4, 5, 4],
  [7, 6, 5, 5, 4],
  [7, 7, 5, 5, 4],
  [7, 7, 6, 5, 4],
  [7, 8, 6, 5, 4],
  [7, 8, 7, 5, 4],
  [8, 8, 6, 6, 4],
  [8, 8, 7, 6, 4],
  [8, 9, 7, 6, 4],
  [8, 9, 8, 6, 4],
  [8, 9, 8, 6, 5],
  [8, 10, 8, 6, 5],
  [8, 10, 9, 6, 5],
  [8, 10, 9, 6, 5],
  [8, 11, 10, 6, 5],
  [8, 11, 10, 6, 5],
  [8, 11, 11, 6, 5],
  [8, 12, 11, 6, 5],
  [8, 12, 12, 6, 5],
  [8, 12, 13, 6, 5],
];

function buildLevels(): LevelDefinition<BloquesConfig>[] {
  return PLAN.flatMap(([size, baseHands, baseLines, colors, maxCells], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: BloquesConfig = {
        size,
        hands: baseHands + (subIndex >= 6 ? 1 : 0),
        targetLines: baseLines + Math.floor(subIndex / 3),
        colors,
        maxCells,
        seed: 5000 + id * 29,
      };
      const summary = `Tablero ${size}×${size}: completá ${config.targetLines} líneas con ${config.hands} manos de 3 piezas y ${colors} colores.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 630, 750]));
    });
  });
}

export const LEVELS = buildLevels();
