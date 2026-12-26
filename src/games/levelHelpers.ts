import type { Difficulty, LevelDefinition } from '../types/game';

/** Cada juego tiene 30 niveles y cada nivel se divide en 10 partidas (subniveles). */
export const BASE_LEVEL_COUNT = 30;
export const SUBLEVELS_PER_LEVEL = 10;
/** Total de niveles/partidas jugables del catálogo por juego: 30 × 10 = 300. */
export const LEVEL_COUNT = BASE_LEVEL_COUNT * SUBLEVELS_PER_LEVEL;

export type LevelTier = 0 | 1 | 2 | 3 | 4;

export const DIFFICULTY_BY_TIER: readonly Difficulty[] = [
  'Fácil',
  'Medio',
  'Difícil',
  'Experto',
  'Maestro',
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V'] as const;

/** Nivel "grupo" (1..30) al que pertenece una partida (id 1..300). */
export function baseLevelOf(levelId: number): number {
  const safe = Math.max(1, Math.floor(levelId));
  return Math.min(BASE_LEVEL_COUNT, Math.floor((safe - 1) / SUBLEVELS_PER_LEVEL) + 1);
}

/** Partida dentro del nivel (1..10). */
export function sublevelOf(levelId: number): number {
  const safe = Math.max(1, Math.floor(levelId));
  return ((safe - 1) % SUBLEVELS_PER_LEVEL) + 1;
}

/** Etiqueta compacta de una partida: nivel 1 partida 3 → "1.3". */
export function levelLabel(levelId: number): string {
  return `${baseLevelOf(levelId)}.${sublevelOf(levelId)}`;
}

/**
 * 6 niveles (60 partidas) por dificultad:
 * niveles 1-6 Fácil, 7-12 Medio, 13-18 Difícil, 19-24 Experto y 25-30 Maestro.
 */
export function tierForLevel(levelId: number): LevelTier {
  const base = baseLevelOf(levelId);
  return Math.min(4, Math.floor(((base - 1) / BASE_LEVEL_COUNT) * 5)) as LevelTier;
}

export function difficultyForLevel(levelId: number): Difficulty {
  return DIFFICULTY_BY_TIER[tierForLevel(levelId)];
}

/** Progreso global 0..1 a lo largo de todas las partidas (0 en la 1, 1 en la 300). */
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
 * Crea una partida con nombre de nivel único a partir de 6 nombres base y el número romano
 * de la dificultad. Todas las partidas de un mismo nivel comparten nombre; se distinguen
 * por su id (1..300) y su etiqueta "nivel.partida" (p. ej. 3.7).
 */
export function makeLevel<T>(
  id: number,
  baseNames: readonly string[],
  config: T,
  summary: string,
  targets: readonly [number, number, number],
): LevelDefinition<T> {
  const tier = tierForLevel(id);
  const base = baseLevelOf(id);
  const stage = baseNames[(base - 1) % baseNames.length] ?? baseNames[0] ?? 'Nivel';
  return {
    id,
    name: `${stage} ${ROMAN[tier]}`,
    difficulty: DIFFICULTY_BY_TIER[tier],
    summary,
    config,
    targets: normalizeTargets(targets),
  };
}
