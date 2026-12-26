import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { ConectaConfig } from './logic';

const NAMES = [
  'Tablero de barrio',
  'Cuatro en línea',
  'Duelo de estrategia',
  'Mente de ajedrecista',
  'Tablero experto',
  'Gran maestro',
];

// [columnas, filas, profundidad de la CPU, movimientos par del jugador]
const PLAN: readonly [ConectaConfig['cols'], ConectaConfig['rows'], ConectaConfig['depth'], number][] = [
  [5, 5, 1, 7],
  [5, 5, 1, 7],
  [5, 5, 2, 8],
  [5, 5, 2, 8],
  [5, 5, 2, 8],
  [6, 5, 2, 8],
  [6, 5, 2, 8],
  [6, 5, 3, 9],
  [6, 5, 3, 9],
  [6, 5, 3, 9],
  [6, 6, 2, 8],
  [6, 6, 3, 9],
  [6, 6, 3, 9],
  [6, 6, 3, 10],
  [6, 6, 4, 10],
  [7, 6, 3, 9],
  [7, 6, 3, 9],
  [7, 6, 4, 10],
  [7, 6, 4, 10],
  [7, 6, 4, 10],
  [7, 6, 3, 9],
  [7, 6, 4, 10],
  [7, 6, 4, 10],
  [7, 6, 4, 10],
  [7, 6, 4, 10],
  [7, 7, 3, 10],
  [7, 7, 4, 10],
  [7, 7, 4, 11],
  [7, 7, 4, 11],
  [7, 7, 4, 11],
];

function buildLevels(): LevelDefinition<ConectaConfig>[] {
  return PLAN.flatMap(([cols, rows, baseDepth, basePar], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: ConectaConfig = {
        cols,
        rows,
        depth: Math.min(4, baseDepth + (subIndex >= 7 && baseDepth < 4 ? 1 : 0)) as ConectaConfig['depth'],
        parMoves: Math.max(5, basePar - Math.floor(subIndex / 3)),
        seed: 15000 + id * 47,
      };
      const summary = `Tablero ${cols}×${rows} contra la CPU (nivel ${config.depth}). Conectá cuatro fichas antes que ella; si ganás en ${config.parMoves} jugadas o menos, sumás más puntos.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
