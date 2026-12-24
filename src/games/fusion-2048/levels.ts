import type { LevelDefinition } from '../../types/game';
import { makeLevel, tieredTargets } from '../levelHelpers';
import type { FusionConfig } from './logic';

const NAMES = [
  'Chispa',
  'Treinta y dos',
  'Sesenta y cuatro',
  'Ciento veintiocho',
  'Dos mil cuarenta y ocho',
  'Fusión definitiva',
];

// [tamaño, meta, movimientos máximos, movimientos par, probabilidad de 4]
const PLAN: readonly [3 | 4 | 5, number, number, number, number][] = [
  [3, 16, 80, 18, 0.08],
  [3, 16, 72, 17, 0.1],
  [3, 32, 90, 26, 0.1],
  [3, 32, 82, 25, 0.12],
  [3, 64, 100, 34, 0.1],
  [3, 64, 92, 33, 0.12],
  [3, 128, 120, 44, 0.12],
  [4, 64, 140, 42, 0.1],
  [4, 64, 130, 41, 0.12],
  [4, 128, 160, 55, 0.1],
  [4, 128, 150, 54, 0.12],
  [4, 256, 180, 72, 0.1],
  [4, 256, 170, 71, 0.12],
  [4, 256, 160, 70, 0.15],
  [4, 512, 210, 92, 0.1],
  [4, 512, 195, 91, 0.12],
  [4, 512, 180, 90, 0.15],
  [4, 1024, 240, 118, 0.1],
  [4, 1024, 225, 116, 0.12],
  [4, 1024, 210, 114, 0.15],
  [4, 2048, 300, 150, 0.1],
  [4, 2048, 280, 148, 0.12],
  [4, 2048, 260, 146, 0.15],
  [5, 1024, 260, 150, 0.15],
  [5, 2048, 330, 200, 0.15],
  [5, 2048, 310, 195, 0.18],
  [5, 2048, 290, 190, 0.2],
  [5, 4096, 440, 280, 0.18],
  [5, 4096, 420, 270, 0.2],
  [5, 4096, 400, 260, 0.25],
];

function buildLevels(): LevelDefinition<FusionConfig>[] {
  return PLAN.map(([size, target, maxMoves, parMoves, fourChance], index) => {
    const id = index + 1;
    const config: FusionConfig = { size, target, maxMoves, parMoves, fourChance };
    const summary = `Tablero ${size}×${size} con meta ${target} y ${maxMoves} movimientos de margen.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [440, 640, 810]));
  });
}

export const LEVELS = buildLevels();
