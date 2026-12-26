import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { DulceConfig } from './logic';

const NAMES = [
  'Caramelos sueltos',
  'Dulcería',
  'Explosión dulce',
  'Cascada de azúcar',
  'Fábrica de golosinas',
  'Reino caramelo',
];

// [tamaño, colores, movimientos, puntos objetivo]
const PLAN: readonly [DulceConfig['size'], DulceConfig['colors'], number, number][] = [
  [5, 4, 16, 300],
  [5, 4, 16, 320],
  [5, 4, 15, 340],
  [5, 4, 15, 360],
  [5, 4, 14, 370],
  [5, 4, 14, 380],
  [6, 4, 17, 400],
  [6, 4, 17, 420],
  [6, 5, 18, 440],
  [6, 5, 18, 460],
  [6, 5, 17, 470],
  [6, 5, 17, 480],
  [6, 5, 18, 500],
  [6, 5, 18, 520],
  [6, 5, 17, 530],
  [6, 5, 17, 540],
  [7, 5, 19, 560],
  [7, 5, 19, 580],
  [7, 5, 18, 600],
  [7, 5, 18, 620],
  [7, 5, 19, 640],
  [7, 5, 19, 660],
  [7, 5, 18, 680],
  [7, 5, 18, 700],
  [8, 6, 20, 720],
  [8, 6, 21, 750],
  [8, 6, 20, 770],
  [8, 6, 21, 800],
  [8, 6, 22, 840],
  [8, 6, 23, 880],
];

function buildLevels(): LevelDefinition<DulceConfig>[] {
  return PLAN.flatMap(([size, colors, baseMoves, baseTarget], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: DulceConfig = {
        size,
        colors,
        moves: Math.max(10, baseMoves - (sublevel >= 8 ? 1 : sublevel >= 10 ? 2 : 0)),
        targetPoints: baseTarget + subIndex * 8,
      };
      const summary = `Tablero ${size}×${size} con ${colors} tipos de caramelo: conseguí ${config.targetPoints} puntos en ${config.moves} movimientos.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 630, 750]));
    });
  });
}

export const LEVELS = buildLevels();
