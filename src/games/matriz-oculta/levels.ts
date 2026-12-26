import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, baseLevelOf, lerpInt, makeLevel, progressForLevel, targetsForMax } from '../levelHelpers';
import type { MatrizConfig, MatrizKind } from './logic';

const NAMES = [
  'Primera matriz',
  'Filas y columnas',
  'Suma constante',
  'Productos',
  'Mezcla total',
  'Mente maestra',
];

function kindsFor(id: number): MatrizKind[] {
  if (id <= 3) return ['linear'];
  if (id <= 6) return ['linear', 'rowSum'];
  if (id <= 10) return ['linear', 'rowSum', 'colSum'];
  if (id <= 15) return ['linear', 'product', 'rowSum'];
  return ['linear', 'product', 'rowSum', 'colSum'];
}

function sizeFor(id: number): 2 | 3 | 4 {
  if (id <= 5) return 2;
  if (id <= 20) return 3;
  return 4;
}

function buildLevels(): LevelDefinition<MatrizConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const baseId = baseLevelOf(id);
    const t = progressForLevel(id);
    const rounds = lerpInt(8, 22, t);
    const timeLimitMs = Math.round((50 + t * 70) / 5) * 5_000;
    const size = sizeFor(baseId);
    const kinds = kindsFor(baseId);
    const maxBase = lerpInt(6, 20, t);
    const config: MatrizConfig = { rounds, timeLimitMs, size, kinds, maxBase };
    const summary = `Matriz ${size}×${size} con ${kinds.length} ${kinds.length === 1 ? 'tipo' : 'tipos'} de patrón y números hasta ${maxBase * 4}. ${rounds} rondas en ${Math.round(
      timeLimitMs / 1000,
    )} segundos.`;
    return makeLevel(id, NAMES, config, summary, targetsForMax(rounds * 75));
  });
}

export const LEVELS = buildLevels();
