import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, lerp, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { MemoriaConfig } from './logic';

const NAMES = [
  'Primer destello',
  'Ocho pares',
  'Crono ajustado',
  'Diez destellos',
  'Doce parejas',
  'Mente fotográfica',
];

function buildLevels(): LevelDefinition<MemoriaConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const pairs = lerpInt(4, 15, t);
    const columns: 4 | 5 | 6 = pairs <= 6 ? 4 : pairs <= 10 ? 5 : 6;
    const timeLimitMs = lerpInt(55, 180, t) * 1000;
    const maxMoves = pairs + Math.round(pairs * lerp(1.6, 1.25, t)) + 2;
    const config: MemoriaConfig = { pairs, columns, timeLimitMs, maxMoves };
    const summary = `${pairs} parejas (${pairs * 2} cartas), ${Math.round(
      timeLimitMs / 1000,
    )} segundos y hasta ${maxMoves} movimientos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [430, 620, 790]));
  });
}

export const LEVELS = buildLevels();
