import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import { maxScoreCamara, type CamaraConfig, type RecallMode } from './logic';

const NAMES = [
  'Primer destello',
  'Más dígitos',
  'Velocidad luz',
  'Al revés',
  'Reverso largo',
  'Cámara maestra',
];

const MODE_LABEL: Record<RecallMode, string> = {
  forward: 'en el mismo orden',
  reverse: 'en orden inverso',
  ascending: 'de menor a mayor',
  mixed: 'con reglas mezcladas',
};

function modeFor(id: number): RecallMode {
  if (id <= 5) return 'forward';
  if (id <= 10) return 'reverse';
  if (id <= 15) return 'ascending';
  return 'mixed';
}

function buildLevels(): LevelDefinition<CamaraConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(5, 8, t);
    const startDigits = lerpInt(4, 6, t);
    const showMs = Math.round((3000 - t * 1900) / 50) * 50;
    const mode = modeFor(baseId);
    const config: CamaraConfig = { rounds, startDigits, step: 1, showMs, mode };
    const summary = `${rounds} rondas desde ${startDigits} cifras (hasta ${startDigits + rounds - 1}), ${(
      showMs / 1000
    ).toFixed(2).replace('.', ',')} s para memorizar y ${MODE_LABEL[mode]}.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(maxScoreCamara(config)));
  });
}

export const LEVELS = buildLevels();
