import type { Stars } from '../types/game';

/** Devuelve 0-3 estrellas según los umbrales [1★, 2★, 3★] del nivel. */
export function starsForScore(score: number, targets: readonly [number, number, number]): Stars {
  if (score <= 0) return 0;
  if (score >= targets[2]) return 3;
  if (score >= targets[1]) return 2;
  if (score >= targets[0]) return 1;
  return 0;
}

/** XP obtenida al terminar una partida: puntuación + bonus por estrellas. */
export function xpForRun(score: number, stars: Stars): number {
  const safeScore = Math.max(0, Math.round(score));
  return Math.round(safeScore / 10) + stars * 15;
}

export interface PlayerLevelInfo {
  level: number;
  title: string;
  /** XP acumulada dentro del nivel actual. */
  currentXp: number;
  /** XP necesaria para subir al siguiente nivel. */
  neededXp: number;
  progress: number;
}

export function xpNeededForLevel(level: number): number {
  const base = 400 + (level - 1) * 100;
  return Math.round(base / 10) * 10;
}

const TITLES: { min: number; title: string }[] = [
  { min: 12, title: 'Mente Maestra' },
  { min: 9, title: 'Genio' },
  { min: 7, title: 'Mente ágil' },
  { min: 5, title: 'Estratega' },
  { min: 3, title: 'Aprendiz' },
  { min: 1, title: 'Curioso' },
];

export function titleForLevel(level: number): string {
  return TITLES.find((entry) => level >= entry.min)?.title ?? 'Curioso';
}

/** Calcula nivel, título y progreso a partir de la XP total acumulada. */
export function playerLevelFromXp(totalXp: number): PlayerLevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = xpNeededForLevel(level);

  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level += 1;
    needed = xpNeededForLevel(level);
  }

  return {
    level,
    title: titleForLevel(level),
    currentXp: remaining,
    neededXp: needed,
    progress: Math.min(1, remaining / needed),
  };
}

/** Media de una lista; devuelve 0 si está vacía. */
export function average(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
