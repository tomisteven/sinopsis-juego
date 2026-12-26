import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { ReversiConfig } from './logic';

const NAMES = [
  'Primer volteo',
  'Esquinas y bordes',
  'Tablero de estrategia',
  'Reversi clásico',
  'Duelo de fichas',
  'Gran maestro del volteo',
];

// [tamaño, profundidad de la CPU]
const PLAN: readonly [ReversiConfig['size'], ReversiConfig['depth']][] = [
  [4, 1],
  [4, 1],
  [4, 2],
  [4, 2],
  [4, 2],
  [6, 1],
  [6, 2],
  [6, 2],
  [6, 2],
  [6, 3],
  [6, 2],
  [6, 2],
  [6, 3],
  [6, 3],
  [6, 3],
  [8, 2],
  [8, 2],
  [8, 3],
  [8, 3],
  [8, 3],
  [8, 2],
  [8, 3],
  [8, 3],
  [8, 3],
  [8, 4],
  [8, 3],
  [8, 3],
  [8, 3],
  [8, 4],
  [8, 4],
];

function buildLevels(): LevelDefinition<ReversiConfig>[] {
  return PLAN.flatMap(([size, baseDepth], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: ReversiConfig = {
        size,
        depth: Math.min(4, baseDepth + (subIndex >= 7 && baseDepth < 4 ? 1 : 0)) as ReversiConfig['depth'],
        seed: 17000 + id * 53,
      };
      const summary = `Reversi en tablero ${size}×${size} contra la CPU (nivel ${config.depth}). Rodeá fichas rivales para voltearlas y terminá con más fichas que la CPU.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
