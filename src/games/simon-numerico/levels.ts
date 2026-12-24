import type { LevelDefinition } from '../../types/game';
import { lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import { maxScoreSimon, type SimonConfig } from './logic';

const NAMES = [
  'Cuatro luces',
  'Más rápido',
  'Seis paneles',
  'Ritmo exigente',
  'Sinapsis total',
  'Mente maestra',
];

function buildLevels(): LevelDefinition<SimonConfig>[] {
  return Array.from({ length: 30 }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const pads: 4 | 6 = id <= 5 ? 4 : 6;
    const startLength = id <= 12 ? 3 : id <= 24 ? 4 : 5;
    const rounds = lerpInt(5, 10, t);
    const flashMs = Math.round(lerpInt(520, 240, t) / 10) * 10;
    const gapMs = Math.round(lerpInt(260, 95, t) / 5) * 5;
    const config: SimonConfig = { pads, startLength, rounds, flashMs, gapMs };
    const summary = `${pads} paneles, ${rounds} rondas desde ${startLength} pasos y destellos de ${flashMs} ms cada ${gapMs} ms.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(maxScoreSimon(config)));
  });
}

export const LEVELS = buildLevels();
