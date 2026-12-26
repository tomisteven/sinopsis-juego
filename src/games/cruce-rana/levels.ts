import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { RanaConfig } from './logic';

const NAMES = [
  'Primer salto',
  'Calle concurrida',
  'Avenida veloz',
  'Tráfico pesado',
  'Autopista',
  'Cruce imposible',
];

// [carriles, tick base ms, segundos totales, autos por carril, camiones, carriles lentos]
const PLAN: readonly [number, number, number, number, number, number][] = [
  [4, 720, 26, 1, 0, 0.5],
  [4, 700, 26, 1, 0, 0.45],
  [4, 680, 25, 1, 0.05, 0.4],
  [4, 660, 25, 1, 0.05, 0.4],
  [4, 640, 24, 2, 0.05, 0.45],
  [5, 650, 28, 1, 0.1, 0.35],
  [5, 630, 28, 1, 0.1, 0.3],
  [5, 610, 27, 2, 0.1, 0.35],
  [5, 590, 27, 2, 0.15, 0.3],
  [5, 570, 26, 2, 0.15, 0.25],
  [6, 560, 32, 2, 0.2, 0.25],
  [6, 540, 32, 2, 0.2, 0.2],
  [6, 520, 31, 2, 0.22, 0.2],
  [6, 500, 30, 2, 0.25, 0.15],
  [6, 490, 30, 2, 0.25, 0.15],
  [7, 480, 36, 2, 0.3, 0.15],
  [7, 470, 35, 2, 0.3, 0.15],
  [7, 460, 35, 2, 0.32, 0.1],
  [7, 450, 34, 2, 0.35, 0.1],
  [7, 440, 34, 3, 0.35, 0.1],
  [8, 420, 40, 2, 0.35, 0.1],
  [8, 410, 39, 2, 0.38, 0.08],
  [8, 400, 39, 3, 0.38, 0.08],
  [8, 390, 38, 3, 0.4, 0.05],
  [8, 385, 38, 3, 0.4, 0.05],
  [9, 380, 46, 3, 0.4, 0.05],
  [9, 370, 45, 3, 0.42, 0.05],
  [9, 360, 45, 3, 0.45, 0],
  [9, 340, 44, 3, 0.45, 0],
  [9, 330, 44, 3, 0.5, 0],
];

function buildLevels(): LevelDefinition<RanaConfig>[] {
  return PLAN.flatMap(([lanes, baseTick, seconds, carsPerLane, truckChance, slowChance], planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      const config: RanaConfig = {
        lanes,
        cols: 9,
        tickMs: Math.max(280, baseTick - Math.floor(subIndex / 3) * 10),
        timeLimitMs: seconds * 1000,
        carsPerLane,
        truckChance: Math.min(0.6, Number((truckChance + subIndex * 0.01).toFixed(2))),
        slowLaneChance: Math.max(0, Number((slowChance - subIndex * 0.01).toFixed(2))),
        seed: 19000 + id * 59,
      };
      const summary = `Cruzá ${lanes} carriles de tráfico y llegá a los nenúfares en ${seconds} segundos. Los autos avanzan cada ${(config.tickMs / 1000).toFixed(2)} s.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
    });
  });
}

export const LEVELS = buildLevels();
