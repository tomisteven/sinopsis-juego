import { GAMES } from '../games/registry';
import type { AnyGameDefinition, LevelDefinition } from '../types/game';
import { localDayKey } from './format';
import { hashString, mulberry32 } from './random';

export interface DailyChallenge {
  dayKey: string;
  game: AnyGameDefinition;
  level: LevelDefinition<unknown>;
}

/**
 * Reto del día determinista: mismo día local → mismo juego y nivel para todos.
 * Al añadir juegos o niveles nuevos, el reto se recalcula automáticamente.
 */
export function getDailyChallenge(date: Date = new Date()): DailyChallenge {
  const dayKey = localDayKey(date);
  const rng = mulberry32(hashString(`sinapsis-daily:${dayKey}`));
  const game = GAMES[Math.floor(rng() * GAMES.length)] ?? GAMES[0];
  const level = game.levels[Math.floor(rng() * game.levels.length)] ?? game.levels[0];
  return { dayKey, game, level };
}
