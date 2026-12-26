import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { TuberiasConfig } from './logic';

const NAMES = [
  'Primeras cañerías',
  'Codos y curvas',
  'Red de agua',
  'Circuito largo',
  'Ingeniería hídrica',
  'Gran acueducto',
];

const SIZES: readonly TuberiasConfig['size'][] = [
  4, 4, 4, 4, 4,
  5, 5, 5, 5, 5, 5,
  6, 6, 6, 6, 6, 6,
  7, 7, 7, 7, 7, 7, 7,
  8, 8, 8, 8, 8, 8,
];

function buildLevels(): LevelDefinition<TuberiasConfig>[] {
  return SIZES.flatMap((size, planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: TuberiasConfig = { size, seed: 7000 + id * 41 };
      const summary = `Conectá la entrada de agua con la salida en una grilla de ${size}×${size}. Cuantos menos giros des, más puntos ganás.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
