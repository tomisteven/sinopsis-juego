import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { TablaConfig } from './logic';

const NAMES = [
  'Tres por tres',
  'Cuatro por cuatro',
  'Tabla exprés',
  'Veinticinco',
  'Cuenta atrás',
  'Mente maestra',
];

// [tamaño, orden, segundos]: dificultad creciente y partidas cada vez más largas.
const PLAN: readonly [3 | 4 | 5, 'asc' | 'desc', number][] = [
  [3, 'asc', 48],
  [3, 'asc', 42],
  [3, 'asc', 36],
  [3, 'desc', 42],
  [3, 'desc', 36],
  [4, 'asc', 85],
  [4, 'asc', 78],
  [4, 'asc', 70],
  [4, 'asc', 62],
  [4, 'desc', 80],
  [4, 'desc', 72],
  [4, 'desc', 64],
  [4, 'desc', 56],
  [5, 'asc', 150],
  [5, 'asc', 140],
  [5, 'asc', 130],
  [5, 'asc', 120],
  [5, 'asc', 110],
  [5, 'desc', 160],
  [5, 'desc', 148],
  [5, 'desc', 136],
  [5, 'desc', 124],
  [5, 'desc', 112],
  [5, 'desc', 100],
  [5, 'desc', 94],
  [5, 'desc', 88],
  [5, 'desc', 82],
  [5, 'desc', 76],
  [5, 'desc', 70],
  [5, 'desc', 64],
];

function buildLevels(): LevelDefinition<TablaConfig>[] {
  return PLAN.flatMap(([size, order, seconds], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      // Cada partida del nivel recorta segundos para apretar el ritmo.
      const adjustedSeconds = Math.max(20, seconds - (sublevel - 1) * 2);
      const config: TablaConfig = { size, order, timeLimitMs: adjustedSeconds * 1000 };
      const total = size * size;
      const orderText =
        order === 'asc' ? `del 1 al ${total} en orden ascendente` : `del ${total} al 1 en orden inverso`;
      const summary = `Tabla ${size}×${size}: ${orderText}. ${adjustedSeconds} segundos para completarla sin fallos.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [420, 640, 800]));
    });
  });
}

export const LEVELS = buildLevels();
