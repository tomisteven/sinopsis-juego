import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { PrimosConfig, PrimosGridSize, PrimosRule } from './logic';

const NAMES = [
  'Primeros primos',
  'Múltiplos',
  'Cuadrados perfectos',
  'Pares e impares',
  'Cazador experto',
  'Mente maestra',
];

function rulesFor(id: number): PrimosRule[] {
  if (id <= 4) return ['primes'];
  if (id <= 8) return ['primes', 'multiples'];
  if (id <= 12) return ['primes', 'multiples', 'squares'];
  if (id <= 17) return ['primes', 'multiples', 'squares', 'even', 'odd'];
  return ['primes', 'multiples', 'squares', 'even', 'odd'];
}

function gridSizeFor(id: number): PrimosGridSize {
  if (id <= 4) return 9;
  if (id <= 9) return 12;
  if (id <= 16) return 16;
  if (id <= 23) return 20;
  return 25;
}

function buildLevels(): LevelDefinition<PrimosConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(6, 16, t);
    const timeLimitMs = lerpInt(50, 130, t) * 1000;
    const maxNumber = lerpInt(30, 150, t);
    const gridSize = gridSizeFor(baseId);
    const rules = rulesFor(baseId);
    const config: PrimosConfig = { rounds, timeLimitMs, maxNumber, gridSize, rules };
    const summary = `${rounds} rondas con tableros de ${gridSize} números hasta ${maxNumber} y ${rules.length} ${rules.length === 1 ? 'regla' : 'reglas'}. ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [450, 640, 800]));
  });
}

export const LEVELS = buildLevels();
