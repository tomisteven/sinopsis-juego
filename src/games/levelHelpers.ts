import type { Difficulty, LevelDefinition } from '../types/game';

/** Todos los juegos del catálogo tienen exactamente esta cantidad de niveles. */
export const LEVEL_COUNT = 30;

export type LevelTier = 0 | 1 | 2 | 3 | 4;

export const DIFFICULTY_BY_TIER: readonly Difficulty[] = [
  'Fácil',
  'Medio',
  'Difícil',
  'Experto',
  'Maestro',
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const;

/** 6 niveles por dificultad: 1-6 Fácil, 7-12 Medio, 13-18 Difícil, 19-24 Experto, 25-30 Maestro. */
export function tierForLevel(levelId: number, total = LEVEL_COUNT): LevelTier {
  const index = Math.max(0, Math.min(total - 1, levelId - 1));
  return Math.min(4, Math.floor((index / total) * 5)) as LevelTier;
}

export function difficultyForLevel(levelId: number, total = LEVEL_COUNT): Difficulty {
  return DIFFICULTY_BY_TIER[tierForLevel(levelId, total)];
}

/** Progreso global 0..1 a lo largo de todos los niveles (0 en el nivel 1, 1 en el último). */
export function progressForLevel(levelId: number, total = LEVEL_COUNT): number {
  return total <= 1 ? 0 : (levelId - 1) / (total - 1);
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function lerpInt(from: number, to: number, t: number): number {
  return Math.round(lerp(from, to, t));
}

export function normalizeTargets(
  targets: readonly [number, number, number],
): [number, number, number] {
  const clampValue = (value: number) => Math.max(1, Math.min(1000, Math.round(value)));
  let one = clampValue(targets[0]);
  let two = clampValue(targets[1]);
  let three = clampValue(targets[2]);
  if (two <= one) two = one + 1;
  if (three <= two) three = two + 1;
  // Si los tres quedaron pegados al tope de 1000, se corre todo hacia abajo manteniendo el orden.
  if (three > 1000) {
    three = 1000;
    if (two >= three) two = three - 1;
    if (one >= two) one = two - 1;
  }
  return [one, two, three];
}

/** Umbrales de estrellas a partir de la puntuación máxima teórica (siempre crecientes y ≤ 1000). */
export function targetsForMax(maxScore: number): [number, number, number] {
  const one = Math.max(1, Math.min(780, Math.round(maxScore * 0.5)));
  const two = Math.max(one + 40, Math.min(880, Math.round(maxScore * 0.72)));
  const three = Math.max(two + 40, Math.min(1000, Math.round(maxScore * 0.9)));
  return normalizeTargets([one, two, three]);
}

/** Umbrales que suben un poco con la dificultad para juegos con puntuación tope 1000. */
export function tieredTargets(
  levelId: number,
  base: readonly [number, number, number],
): [number, number, number] {
  const tier = tierForLevel(levelId);
  return normalizeTargets([
    base[0] + tier * 12,
    base[1] + tier * 14,
    base[2] + tier * 16,
  ]);
}

/**
 * Crea un nivel con nombre único a partir de 6 nombres base y el número romano de la dificultad.
 * Ej.: nivel 1 → "Calentamiento I"; nivel 30 → "Leyenda V".
 */
export function makeLevel<T>(
  id: number,
  baseNames: readonly string[],
  config: T,
  summary: string,
  targets: readonly [number, number, number],
): LevelDefinition<T> {
  const tier = tierForLevel(id);
  const stage = baseNames[(id - 1) % baseNames.length] ?? baseNames[0] ?? 'Nivel';
  return {
    id,
    name: `${stage} ${ROMAN[tier]}`,
    difficulty: DIFFICULTY_BY_TIER[tier],
    summary,
    config,
    targets: normalizeTargets(targets),
  };
}
