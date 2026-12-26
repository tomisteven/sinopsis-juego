import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { DuelKind, DueloConfig } from './logic';

const NAMES = [
  'Duelo sencillo',
  'Mayor o menor',
  'Bajo cero',
  'Decimales',
  'Grandes cifras',
  'Duelo maestro',
];

interface KindPlan {
  kind: DuelKind;
  includeNegatives: boolean;
  maxInt: number;
}

function kindFor(id: number): KindPlan {
  if (id <= 3) return { kind: 'integer', includeNegatives: false, maxInt: lerpInt(20, 60, (id - 1) / 2) };
  if (id <= 6) return { kind: 'decimal1', includeNegatives: false, maxInt: lerpInt(9, 16, (id - 4) / 2) };
  if (id <= 9) return { kind: 'decimal2', includeNegatives: false, maxInt: lerpInt(8, 14, (id - 7) / 2) };
  if (id <= 12) return { kind: 'big', includeNegatives: false, maxInt: 99 };
  if (id <= 15) return { kind: 'integer', includeNegatives: true, maxInt: lerpInt(30, 99, (id - 13) / 2) };
  if (id <= 18) return { kind: 'decimal1', includeNegatives: true, maxInt: lerpInt(10, 20, (id - 16) / 2) };
  if (id <= 21) return { kind: 'decimal2', includeNegatives: true, maxInt: lerpInt(8, 16, (id - 19) / 2) };
  if (id <= 24) return { kind: 'big', includeNegatives: true, maxInt: 99 };
  return { kind: 'mixed', includeNegatives: true, maxInt: lerpInt(50, 99, (id - 25) / 5) };
}

const KIND_LABEL: Record<DuelKind, string> = {
  integer: 'Números enteros',
  decimal1: 'Decimales',
  decimal2: 'Centésimas',
  big: 'Cifras gigantes',
  mixed: 'Mezcla total de formatos',
};

function buildLevels(): LevelDefinition<DueloConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(10, 24, t);
    const timeLimitMs = Math.round((38 + t * 82) / 5) * 5_000;
    const count: 2 | 3 = baseId <= 10 ? 2 : 3;
    const plan = kindFor(baseId);
    const rule = baseId <= 2 ? 'greater' : 'mixed';
    const config: DueloConfig = {
      rounds,
      timeLimitMs,
      rule,
      count,
      kind: plan.kind,
      includeNegatives: plan.includeNegatives,
      maxInt: plan.maxInt,
    };
    const summary = `${KIND_LABEL[plan.kind]}${plan.includeNegatives ? ' con negativos' : ''} y ${count} números por ronda. ${rounds} rondas en ${Math.round(timeLimitMs / 1000)} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
