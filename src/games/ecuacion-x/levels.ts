import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { EcuacionConfig, EquationForm } from './logic';

const NAMES = [
  'Primeros despejes',
  'Sumar y restar',
  'Paréntesis',
  'Bajo cero',
  'Álgebra total',
  'Mente maestra',
];

function formsFor(id: number): EquationForm[] {
  if (id <= 4) return ['mul', 'add'];
  if (id <= 8) return ['add', 'sub'];
  if (id <= 13) return ['add', 'sub', 'mul'];
  if (id <= 18) return ['add', 'sub', 'paren'];
  if (id <= 23) return ['paren', 'both', 'sub', 'add'];
  return ['both', 'paren', 'add', 'sub'];
}

function buildLevels(): LevelDefinition<EcuacionConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(10, 24, t);
    const timeLimitMs = Math.round((50 + t * 80) / 5) * 5_000;
    const forms = formsFor(baseId);
    const maxCoeff = lerpInt(6, 20, t);
    const maxX = lerpInt(10, 30, t);
    const allowNegative = baseId >= 20;
    const config: EcuacionConfig = {
      rounds,
      timeLimitMs,
      forms,
      maxCoeff,
      maxX,
      ...(allowNegative ? { allowNegative: true } : {}),
    };
    const summary = `${forms.length >= 4 ? 'Paréntesis, x a ambos lados y ' : ''}coeficientes hasta ${maxCoeff} y soluciones hasta ${maxX}${
      allowNegative ? ', también negativas' : ''
    }. ${rounds} ecuaciones en ${Math.round(timeLimitMs / 1000)} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
