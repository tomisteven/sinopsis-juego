import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { PatronConfig, PatternType } from './logic';

const NAMES = [
  'Ritmo constante',
  'Saltos raros',
  'Cuadrados y sumas',
  'Doble ritmo',
  'Caos ordenado',
  'Mente maestra',
];

function typesFor(id: number): PatternType[] {
  if (id <= 4) return ['arithmetic', 'geometric'];
  if (id <= 8) return ['arithmetic', 'geometric', 'alternating'];
  if (id <= 13) return ['arithmetic', 'geometric', 'alternating', 'fibonacci'];
  if (id <= 18) return ['geometric', 'alternating', 'squares', 'fibonacci'];
  if (id <= 24) return ['squares', 'fibonacci', 'interleaved', 'alternating', 'quadratic'];
  return ['arithmetic', 'geometric', 'alternating', 'squares', 'fibonacci', 'interleaved', 'quadratic'];
}

function buildLevels(): LevelDefinition<PatronConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(8, 22, t);
    const timeLimitMs = Math.round((50 + t * 75) / 5) * 5_000;
    const types = typesFor(baseId);
    const maxStep = lerpInt(8, 20, t);
    const config: PatronConfig = { rounds, timeLimitMs, types, maxStep };
    const summary = `${types.length} familias de patrones y saltos hasta ${maxStep}. ${rounds} secuencias en ${Math.round(timeLimitMs / 1000)} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
