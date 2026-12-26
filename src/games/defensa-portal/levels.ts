import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { DefensaConfig, DefensaMapIndex } from './logic';

const NAMES = [
  'Primer portal',
  'Guardianes del bosque',
  'Torres y oleadas',
  'Asedio al portal',
  'Defensa experta',
  'Último bastión',
];

// [mapa, oleadas, enemigos por oleada, vida base, velocidad, oro inicial, vidas]
const PLAN: readonly [DefensaMapIndex, number, number, number, number, number, number][] = [
  [0, 3, 3, 16, 0.9, 190, 8],
  [1, 3, 3, 17, 0.9, 180, 8],
  [2, 3, 3, 18, 0.95, 190, 8],
  [0, 3, 4, 18, 0.95, 180, 8],
  [1, 3, 4, 20, 1.0, 190, 8],
  [2, 4, 3, 22, 1.0, 200, 8],
  [0, 4, 4, 24, 1.0, 190, 8],
  [1, 4, 4, 26, 1.05, 200, 8],
  [2, 4, 4, 28, 1.05, 210, 8],
  [0, 4, 4, 30, 1.1, 200, 8],
  [1, 5, 4, 32, 1.1, 210, 9],
  [2, 5, 4, 34, 1.1, 220, 9],
  [0, 5, 4, 36, 1.15, 210, 9],
  [1, 5, 4, 38, 1.15, 220, 9],
  [2, 5, 5, 38, 1.2, 230, 9],
  [0, 5, 4, 40, 1.2, 220, 9],
  [1, 5, 5, 42, 1.2, 230, 9],
  [2, 5, 5, 44, 1.25, 240, 9],
  [0, 5, 5, 46, 1.25, 230, 9],
  [1, 5, 5, 48, 1.3, 240, 9],
  [2, 6, 5, 50, 1.3, 250, 10],
  [0, 6, 5, 52, 1.3, 240, 10],
  [1, 6, 5, 54, 1.35, 250, 10],
  [2, 6, 5, 56, 1.35, 250, 10],
  [0, 6, 5, 58, 1.4, 250, 10],
  [1, 6, 6, 60, 1.4, 260, 10],
  [2, 6, 6, 62, 1.4, 260, 10],
  [0, 7, 5, 64, 1.45, 260, 10],
  [1, 7, 6, 66, 1.5, 270, 10],
  [2, 7, 6, 70, 1.5, 280, 10],
];

function buildLevels(): LevelDefinition<DefensaConfig>[] {
  return PLAN.flatMap(
    ([map, waves, enemiesPerWave, baseHp, baseSpeed, baseGold, lives], planIndex) => {
      const baseId = planIndex + 1;
      return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
        const sublevel = subIndex + 1;
        const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
        const config: DefensaConfig = {
          map,
          waves,
          enemiesPerWave,
          enemyHp: Math.round(baseHp * (1 + subIndex * 0.025)),
          enemySpeed: Number((baseSpeed + subIndex * 0.01).toFixed(2)),
          gold: baseGold + subIndex * 2,
          lives,
          seed: 21000 + id * 61,
        };
        const summary = `Mapa ${config.map + 1}: resistí ${waves} oleadas de ${enemiesPerWave} enemigos con ${lives} vidas y ${config.gold} de oro inicial.`;
        return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 700, 860]));
      });
    },
  );
}

export const LEVELS = buildLevels();
