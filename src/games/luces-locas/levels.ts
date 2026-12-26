import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { LucesConfig, LucesPattern } from './logic';

const NAMES = [
  'Primer destello',
  'Cruce de luces',
  'Tablero encendido',
  'Luces en diagonal',
  'Apagón total',
  'Mente luminosa',
];

// [tamaño, patrón, toques de desorden, margen sobre el par]
const PLAN: readonly [LucesConfig['size'], LucesPattern, number, number][] = [
  [3, 'plus', 2, 6],
  [3, 'plus', 3, 5],
  [3, 'plus', 3, 5],
  [3, 'plus', 4, 4],
  [3, 'plus', 4, 4],
  [3, 'diagonal', 2, 5],
  [3, 'diagonal', 3, 4],
  [3, 'diagonal', 4, 4],
  [3, 'diagonal', 4, 4],
  [3, 'diagonal', 5, 3],
  [4, 'plus', 4, 6],
  [4, 'plus', 5, 5],
  [4, 'plus', 5, 5],
  [4, 'plus', 6, 4],
  [4, 'plus', 6, 4],
  [4, 'plus', 7, 3],
  [4, 'diagonal', 5, 5],
  [4, 'diagonal', 6, 4],
  [4, 'diagonal', 6, 4],
  [4, 'diagonal', 7, 3],
  [4, 'diagonal', 7, 3],
  [5, 'plus', 7, 5],
  [5, 'plus', 8, 4],
  [5, 'plus', 9, 4],
  [5, 'plus', 10, 3],
  [5, 'diagonal', 8, 4],
  [5, 'diagonal', 9, 4],
  [5, 'diagonal', 10, 3],
  [5, 'diagonal', 11, 3],
  [5, 'diagonal', 12, 3],
];

function buildLevels(): LevelDefinition<LucesConfig>[] {
  return PLAN.flatMap(([size, pattern, basePresses, baseMargin], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const presses = Math.min(size * size - 1, basePresses + Math.floor(subIndex / 3));
      const margin = Math.max(2, baseMargin - Math.floor(subIndex / 5));
      const config: LucesConfig = {
        size,
        pattern,
        presses,
        maxMoves: presses + margin,
        seed: 11000 + id * 37,
      };
      const touchText =
        pattern === 'plus'
          ? 'cada toque cambia la luz y sus vecinas de arriba, abajo y costados'
          : 'cada toque cambia la luz y sus cuatro diagonales';
      const summary = `Grilla ${size}×${size}: ${touchText}. Apagá todo en ${config.maxMoves} toques o menos (par: ${presses}).`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
