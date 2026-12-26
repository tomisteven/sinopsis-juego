import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { FrascosConfig } from './logic';

const NAMES = [
  'Tres colores',
  'Cuatro frascos',
  'Mezcla fresca',
  'Cinco sabores',
  'Desorden total',
  'Laboratorio de frascos',
];

// [colores, capacidad, frascos vacíos, movimientos de desorden, margen sobre el par]
const PLAN: readonly [number, 4 | 5, number, number, number][] = [
  [3, 4, 2, 5, 6],
  [3, 4, 2, 6, 6],
  [3, 4, 2, 6, 5],
  [4, 4, 2, 7, 6],
  [4, 4, 2, 7, 5],
  [4, 4, 2, 8, 5],
  [5, 4, 2, 8, 5],
  [5, 4, 2, 9, 5],
  [5, 4, 2, 9, 4],
  [5, 4, 2, 10, 4],
  [5, 4, 2, 10, 4],
  [5, 4, 2, 11, 4],
  [6, 4, 2, 11, 4],
  [6, 4, 2, 11, 4],
  [6, 4, 2, 12, 4],
  [6, 4, 2, 12, 3],
  [6, 4, 2, 13, 3],
  [6, 4, 2, 13, 3],
  [7, 5, 2, 12, 4],
  [7, 5, 2, 13, 4],
  [7, 5, 2, 13, 4],
  [7, 5, 2, 14, 3],
  [7, 5, 2, 14, 3],
  [7, 5, 2, 15, 3],
  [8, 5, 2, 14, 4],
  [8, 5, 2, 15, 4],
  [8, 5, 2, 15, 3],
  [8, 5, 2, 16, 3],
  [8, 5, 2, 17, 3],
  [8, 5, 2, 18, 3],
];

function buildLevels(): LevelDefinition<FrascosConfig>[] {
  return PLAN.flatMap(([colors, capacity, emptyJars, basePar, baseMargin], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const parMoves = basePar + Math.floor(subIndex / 2);
      const margin = Math.max(3, baseMargin - Math.floor(subIndex / 4));
      const config: FrascosConfig = {
        colors,
        capacity,
        emptyJars,
        scrambleMoves: parMoves,
        maxMoves: parMoves + margin,
        seed: 9000 + id * 31,
      };
      const summary = `Ordená ${colors} colores en frascos de ${capacity}: ${colors + emptyJars} frascos en total y hasta ${config.maxMoves} movimientos.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
