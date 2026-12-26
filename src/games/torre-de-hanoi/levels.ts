import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, SUBLEVELS_PER_LEVEL, baseLevelOf, lerp, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import { minHanoiMoves, type HanoiConfig } from './logic';

const NAMES = [
  'Tres discos',
  'Cuatro discos',
  'Cinco discos',
  'Seis discos',
  'Siete discos',
  'Mente maestra',
];

const BANDS: readonly [number, number, number][] = [
  [1, 4, 3],
  [5, 9, 4],
  [10, 16, 5],
  [17, 24, 6],
  [25, 30, 7],
];

function bandFor(id: number): [number, number, number] {
  return BANDS.find(([start, end]) => id >= start && id <= end) ?? BANDS[BANDS.length - 1];
}

function buildLevels(): LevelDefinition<HanoiConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const [start, end, disks] = bandFor(baseId);
    const bandStartId = (start - 1) * SUBLEVELS_PER_LEVEL + 1;
    const bandEndId = end * SUBLEVELS_PER_LEVEL;
    const u = bandEndId === bandStartId ? 1 : (id - bandStartId) / (bandEndId - bandStartId);
    const minMoves = minHanoiMoves(disks);
    const slack = Math.max(3, Math.round(minMoves * lerp(0.9, 0.45, u)));
    const maxMoves = minMoves + slack;
    const timeLimitMs = Math.round(45 + disks * 22 + t * 100) * 1000;
    const config: HanoiConfig = { disks, maxMoves, timeLimitMs };
    const summary = `${disks} discos, ${minMoves} movimientos mínimos y hasta ${maxMoves} movimientos. ${Math.round(
      timeLimitMs / 1000,
    )} segundos para llevar la torre al tercer poste.`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [450, 640, 800]));
  });
}

export const LEVELS = buildLevels();
