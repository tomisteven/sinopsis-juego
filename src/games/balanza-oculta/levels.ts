import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { BalanzaConfig, BalanzaType } from './logic';

const NAMES = [
  'Peso ligero',
  'Cadena de pistas',
  'Sistema perfecto',
  'Mente algebraica',
  'La gran balanza',
  'Mente maestra',
];

function typesFor(id: number): BalanzaType[] {
  if (id <= 4) return ['direct', 'double'];
  if (id <= 8) return ['direct', 'double', 'chain'];
  if (id <= 13) return ['direct', 'double', 'chain', 'multiples'];
  if (id <= 18) return ['double', 'chain', 'multiples', 'system'];
  return ['direct', 'double', 'chain', 'system', 'multiples'];
}

function buildLevels(): LevelDefinition<BalanzaConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(8, 22, t);
    const timeLimitMs = Math.round((55 + t * 95) / 5) * 5_000;
    const types = typesFor(baseId);
    const maxValue = lerpInt(12, 36, t);
    const config: BalanzaConfig = { rounds, timeLimitMs, types, maxValue };
    const summary = `${types.length} tipos de acertijos con valores hasta ${maxValue}. ${rounds} rondas en ${Math.round(timeLimitMs / 1000)} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
