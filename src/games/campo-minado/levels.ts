import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { MinasConfig } from './logic';

const NAMES = [
  'Campo chico',
  'Primeras minas',
  'Zona peligrosa',
  'Barrido completo',
  'Campo experto',
  'Buscaminas maestro',
];

// [filas, columnas, minas, segundos de referencia para 3★]
const PLAN: readonly [number, number, number, number][] = [
  [5, 5, 3, 25],
  [5, 5, 4, 28],
  [5, 6, 4, 30],
  [6, 6, 5, 35],
  [6, 6, 6, 38],
  [6, 7, 6, 42],
  [6, 7, 7, 45],
  [7, 7, 7, 50],
  [7, 7, 8, 54],
  [7, 8, 8, 58],
  [7, 8, 9, 62],
  [8, 8, 9, 66],
  [8, 8, 10, 70],
  [8, 8, 11, 74],
  [8, 9, 10, 78],
  [8, 9, 11, 82],
  [8, 9, 12, 86],
  [9, 9, 11, 90],
  [9, 9, 12, 94],
  [9, 9, 13, 98],
  [9, 9, 14, 102],
  [9, 10, 13, 106],
  [9, 10, 14, 110],
  [9, 10, 15, 114],
  [10, 10, 14, 118],
  [10, 10, 15, 122],
  [10, 10, 16, 126],
  [10, 10, 17, 130],
  [10, 10, 18, 135],
  [10, 10, 20, 140],
];

function buildLevels(): LevelDefinition<MinasConfig>[] {
  return PLAN.flatMap(([rows, cols, baseMines, baseParSeconds], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const maxMines = rows * cols - 16;
      const mines = Math.min(maxMines, baseMines + Math.floor(subIndex / 3));
      const parSeconds = Math.max(18, baseParSeconds - subIndex);
      const config: MinasConfig = {
        rows,
        cols,
        mines,
        seed: 13000 + id * 43,
        parMs: parSeconds * 1000,
      };
      const summary = `Tablero ${rows}×${cols} con ${mines} minas: descubrí las ${rows * cols - mines} casillas seguras sin pisar ninguna.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
