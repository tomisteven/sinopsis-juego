import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { PorcentajeConfig, PorcentajeKind } from './logic';

const NAMES = [
  'Primer descuento',
  'Porcentajes simples',
  'Ofertas',
  'Aumentos',
  'Porcentaje inverso',
  'Mente maestra',
];

const SIMPLE_PERCENTS = [10, 25, 50];
const MEDIUM_PERCENTS = [5, 10, 20, 25, 50];
const HARD_PERCENTS = [5, 10, 15, 20, 25, 30, 40, 50, 75];
const EXPERT_PERCENTS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75];

function kindsFor(id: number): PorcentajeKind[] {
  if (id <= 4) return ['percentOf'];
  if (id <= 8) return ['percentOf', 'discount'];
  if (id <= 13) return ['percentOf', 'discount', 'increase'];
  if (id <= 18) return ['percentOf', 'discount', 'increase', 'reverse'];
  return ['percentOf', 'discount', 'increase', 'reverse'];
}

function percentsFor(id: number): number[] {
  if (id <= 4) return SIMPLE_PERCENTS;
  if (id <= 8) return MEDIUM_PERCENTS;
  if (id <= 15) return MEDIUM_PERCENTS;
  if (id <= 23) return HARD_PERCENTS;
  return EXPERT_PERCENTS;
}

function buildLevels(): LevelDefinition<PorcentajeConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(10, 24, t);
    const timeLimitMs = Math.round((50 + t * 80) / 5) * 5_000;
    const maxNumber = lerpInt(100, 800, t);
    const percents = percentsFor(baseId);
    const kinds = kindsFor(baseId);
    const config: PorcentajeConfig = { rounds, timeLimitMs, maxNumber, percents, kinds };
    const summary = `${rounds} preguntas de porcentajes hasta ${maxNumber} (descuentos, aumentos y porcentaje inverso). ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
