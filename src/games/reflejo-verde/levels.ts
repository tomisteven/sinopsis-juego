import type { LevelDefinition } from '../../types/game';
import { lerp, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { ReflejoConfig } from './logic';

const NAMES = [
  'Instinto',
  'Nervios firmes',
  'El cebo',
  'Reflejos de acero',
  'Relámpago',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<ReflejoConfig>[] {
  return Array.from({ length: 30 }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const rounds = lerpInt(4, 12, t);
    const waitMinMs = Math.round(lerpInt(1200, 550, t) / 10) * 10;
    const waitMaxMs = Math.round(lerpInt(2800, 2200, t) / 10) * 10;
    const withDecoys = id >= 6;
    const decoyProgress = withDecoys ? (id - 6) / 24 : 0;
    const decoyChance = withDecoys ? Number(lerp(0.25, 0.75, decoyProgress).toFixed(2)) : 0;
    const decoyMs = withDecoys ? Math.round(lerpInt(420, 250, decoyProgress) / 10) * 10 : 0;
    const config: ReflejoConfig = { rounds, waitMinMs, waitMaxMs, decoyChance, decoyMs };
    const summary = `${rounds} rondas con esperas de ${(waitMinMs / 1000).toFixed(2).replace('.', ',')} a ${(waitMaxMs / 1000)
      .toFixed(2)
      .replace('.', ',')} s${
      withDecoys ? ` y cebos trampa de ${decoyMs} ms` : ', sin trampas'
    }.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [320, 560, 760]));
  });
}

export const LEVELS = buildLevels();
