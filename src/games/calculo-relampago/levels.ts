import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { CalculoConfig, CalculoOperation } from './logic';

const NAMES = [
  'Calentamiento',
  'Tablas',
  'Mente ágil',
  'Velocidad punta',
  'Doble paso',
  'Modo maestro',
];

function operationsFor(id: number): CalculoOperation[] {
  if (id <= 4) return ['sum', 'sub'];
  if (id <= 8) return ['sum', 'sub', 'mul'];
  if (id <= 14) return ['sum', 'sub', 'mul', 'div'];
  if (id <= 21) return ['sum', 'sub', 'mul', 'div', 'twoStepAdd'];
  return ['sum', 'sub', 'mul', 'div', 'twoStepAdd', 'twoStepSub'];
}

function operationsLabel(operations: CalculoOperation[]): string {
  if (operations.length === 2) return 'Sumas y restas';
  if (!operations.includes('div')) return 'Sumas, restas y multiplicaciones';
  if (operations.length === 4) return 'Las cuatro operaciones';
  return 'Operaciones combinadas de dos pasos';
}

function buildLevels(): LevelDefinition<CalculoConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const operations = operationsFor(baseId);
    const rounds = lerpInt(10, 24, t);
    const timeLimitMs = Math.round((50 + t * 90) / 5) * 5_000;
    const maxOperand = lerpInt(20, 100, t);
    const maxFactor = lerpInt(10, 20, t);
    const allowNegative = baseId >= 22;
    const config: CalculoConfig = {
      rounds,
      timeLimitMs,
      operations,
      maxOperand,
      maxFactor,
      ...(allowNegative ? { allowNegative: true } : {}),
    };
    const summary = `${operationsLabel(operations)} hasta ${maxOperand}${
      allowNegative ? ', con resultados negativos' : ''
    }. ${rounds} preguntas en ${Math.round(timeLimitMs / 1000)} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
