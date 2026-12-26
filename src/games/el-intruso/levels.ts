import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { IntrusoConfig, IntrusoGridSize, IntrusoPairSet } from './logic';

const NAMES = [
  'Primer vistazo',
  'Formas',
  'Números tramposos',
  'Letras gemelas',
  'Grilla gigante',
  'Mente maestra',
];

function gridSizeFor(id: number): IntrusoGridSize {
  if (id <= 3) return 4;
  if (id <= 6) return 6;
  if (id <= 10) return 9;
  if (id <= 14) return 12;
  if (id <= 18) return 16;
  if (id <= 22) return 20;
  if (id <= 25) return 25;
  if (id <= 28) return 30;
  return 36;
}

function pairSetsFor(id: number): IntrusoPairSet[] {
  if (id <= 5) return ['shapes'];
  if (id <= 10) return ['shapes', 'numbers'];
  if (id <= 15) return ['shapes', 'numbers', 'letters'];
  return ['shapes', 'numbers', 'letters'];
}

function buildLevels(): LevelDefinition<IntrusoConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(4, 10, t);
    const timeLimitMs = lerpInt(40, 110, t) * 1000;
    const gridSize = gridSizeFor(baseId);
    const pairSets = pairSetsFor(baseId);
    const config: IntrusoConfig = { rounds, timeLimitMs, gridSize, pairSets };
    const summary = `${rounds} rondas con grillas de ${gridSize} fichas y ${pairSets.length} ${pairSets.length === 1 ? 'familia' : 'familias'} de símbolos. ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [450, 640, 800]));
  });
}

export const LEVELS = buildLevels();
