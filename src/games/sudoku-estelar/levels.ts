import type { LevelDefinition } from '../../types/game';
import { SUBLEVELS_PER_LEVEL, makeLevel, tieredTargets } from '../levelHelpers';
import type { SudokuConfig } from './logic';

const NAMES = [
  'Mini sudoku',
  'Cuatro por cuatro',
  'Seis en fila',
  'Seis apretado',
  'Nueve planetas',
  'Sudoku maestro',
];

interface SudokuPlan {
  size: 4 | 6 | 9;
  boxRows: number;
  boxCols: number;
  givens: number;
  parSeconds: number;
  seed: number;
}

const PLAN: SudokuPlan[] = [
  // 4×4 (niveles 1-8)
  { size: 4, boxRows: 2, boxCols: 2, givens: 10, parSeconds: 50, seed: 101 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 9, parSeconds: 48, seed: 102 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 8, parSeconds: 46, seed: 103 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 8, parSeconds: 44, seed: 104 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 7, parSeconds: 42, seed: 105 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 7, parSeconds: 40, seed: 106 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 6, parSeconds: 38, seed: 107 },
  { size: 4, boxRows: 2, boxCols: 2, givens: 6, parSeconds: 36, seed: 108 },
  // 6×6 (niveles 9-18)
  { size: 6, boxRows: 2, boxCols: 3, givens: 23, parSeconds: 160, seed: 201 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 22, parSeconds: 152, seed: 202 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 21, parSeconds: 145, seed: 203 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 20, parSeconds: 138, seed: 204 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 19, parSeconds: 132, seed: 205 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 18, parSeconds: 126, seed: 206 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 17, parSeconds: 120, seed: 207 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 16, parSeconds: 115, seed: 208 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 15, parSeconds: 110, seed: 209 },
  { size: 6, boxRows: 2, boxCols: 3, givens: 14, parSeconds: 105, seed: 210 },
  // 9×9 (niveles 19-30)
  { size: 9, boxRows: 3, boxCols: 3, givens: 44, parSeconds: 540, seed: 301 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 42, parSeconds: 510, seed: 302 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 40, parSeconds: 480, seed: 303 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 38, parSeconds: 460, seed: 304 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 36, parSeconds: 440, seed: 305 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 34, parSeconds: 420, seed: 306 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 32, parSeconds: 400, seed: 307 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 31, parSeconds: 380, seed: 308 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 30, parSeconds: 360, seed: 309 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 29, parSeconds: 340, seed: 310 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 28, parSeconds: 320, seed: 311 },
  { size: 9, boxRows: 3, boxCols: 3, givens: 26, parSeconds: 300, seed: 312 },
];

const MIN_GIVENS: Record<SudokuPlan['size'], number> = { 4: 4, 6: 9, 9: 20 };

// Semillas ajustadas para que el generador logre exactamente las pistas pedidas en esas partidas.
const SEED_OVERRIDES: Record<number, number> = { 298: 31209, 300: 31218 };

function buildLevels(): LevelDefinition<SudokuConfig>[] {
  return PLAN.flatMap((plan, planIndex) => {
    const baseId = planIndex + 1;
    return Array.from({ length: SUBLEVELS_PER_LEVEL }, (_, subIndex) => {
      const sublevel = subIndex + 1;
      const id = (baseId - 1) * SUBLEVELS_PER_LEVEL + sublevel;
      // Cada partida del nivel usa una semilla propia y va quitando pistas gradualmente.
      const givens = Math.max(MIN_GIVENS[plan.size], plan.givens - Math.floor((sublevel - 1) / 3));
      const parSeconds = Math.max(20, Math.round(plan.parSeconds * (1 - (sublevel - 1) * 0.012)));
      const config: SudokuConfig = {
        size: plan.size,
        boxRows: plan.boxRows,
        boxCols: plan.boxCols,
        givens,
        parTimeMs: parSeconds * 1000,
        seed: SEED_OVERRIDES[id] ?? plan.seed * 100 + sublevel,
      };
      const summary = `Tablero ${plan.size}×${plan.size} con ${givens} casillas fijas. Tiempo de referencia: ${Math.floor(
        parSeconds / 60,
      )} min ${parSeconds % 60} s.`;
      return makeLevel(id, NAMES, config, summary, tieredTargets(id, [500, 680, 820]));
    });
  });
}

export const LEVELS = buildLevels();
