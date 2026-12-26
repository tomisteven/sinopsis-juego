import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, tieredTargets } from '../levelHelpers';
import type { DeslizanteConfig } from './logic';

const NAMES = [
  'Ocho en orden',
  'Piezas sueltas',
  'Crono de cristal',
  'El quince',
  'Quince exprés',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<DeslizanteConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const is3x3 = baseId <= 12;
    const bandStartId = is3x3 ? 1 : 121;
    const bandLength = is3x3 ? 120 : 180;
    const u = (id - bandStartId) / (bandLength - 1);
    const config: DeslizanteConfig = is3x3
      ? {
          size: 3,
          timeLimitMs: lerpInt(140, 85, u) * 1000,
          maxMoves: lerpInt(70, 50, u),
          parMoves: lerpInt(16, 34, u),
          scrambleMoves: lerpInt(8, 30, u),
          minManhattan: lerpInt(4, 13, u),
        }
      : {
          size: 4,
          timeLimitMs: lerpInt(260, 150, u) * 1000,
          maxMoves: lerpInt(130, 100, u),
          parMoves: lerpInt(42, 84, u),
          scrambleMoves: lerpInt(18, 62, u),
          minManhattan: lerpInt(12, 26, u),
        };
    const seconds = Math.round(config.timeLimitMs / 1000);
    const summary = `Puzzle ${is3x3 ? '3×3' : '4×4'} con desorden ${config.scrambleMoves}. ${seconds} segundos y hasta ${config.maxMoves} movimientos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [400, 620, 800]));
  });
}

export const LEVELS = buildLevels();
