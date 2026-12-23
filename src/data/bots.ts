import type { AnyGameDefinition, LevelDefinition } from '../types/game';
import { starsForScore } from '../lib/scoring';
import { clamp, hashString, mulberry32 } from '../lib/random';
import type { LeaderboardEntry } from '../store/types';

/**
 * Marcas de referencia ("rivales CPU") para que cada ranking tenga competitividad
 * desde la primera partida. Son deterministas: no cambian entre sesiones.
 */
interface BotProfile {
  name: string;
  avatar: string;
  skill: number;
}

export const BOT_ROSTER: readonly BotProfile[] = [
  { name: 'Nova', avatar: '🦊', skill: 1.0 },
  { name: 'Kai', avatar: '🐙', skill: 0.86 },
  { name: 'Lía', avatar: '🦉', skill: 0.72 },
  { name: 'Milo', avatar: '🤖', skill: 0.56 },
  { name: 'Zoe', avatar: '🐼', skill: 0.38 },
];

const BOT_BASE_DATE = Date.UTC(2026, 0, 5, 18, 0, 0);
const botCache = new WeakMap<object, LeaderboardEntry[]>();

export function buildBotEntries(
  gameId: string,
  level: LevelDefinition<unknown>,
): LeaderboardEntry[] {
  return BOT_ROSTER.map((bot, index) => {
    const seed = hashString(`${gameId}:${level.id}:${bot.name}`);
    const rng = mulberry32(seed);
    const jitter = (rng() - 0.5) * 0.055;
    const factor = 0.63 + 0.38 * bot.skill + jitter;
    const score = Math.max(10, Math.min(1000, Math.round(level.targets[2] * factor)));
    const accuracy = Math.round(clamp(68 + bot.skill * 30 + (rng() - 0.5) * 7, 55, 99));
    const durationMs = Math.round(clamp(level.targets[2] / 12 + (1 - bot.skill) * 40 + rng() * 12, 14, 180) * 1000);
    return {
      id: `bot:${gameId}:${level.id}:${index}`,
      gameId,
      levelId: level.id,
      name: bot.name,
      avatar: bot.avatar,
      score,
      accuracy,
      durationMs,
      stars: starsForScore(score, level.targets),
      date: new Date(BOT_BASE_DATE + index * 86_400_000).toISOString(),
      isBot: true,
    };
  });
}

/** Devuelve (y memoiza) todas las marcas de referencia de un juego, nivel a nivel. */
export function getBotEntriesForGame(game: AnyGameDefinition): LeaderboardEntry[] {
  const cached = botCache.get(game);
  if (cached) return cached;
  const entries = game.levels.flatMap((level) => buildBotEntries(game.id, level));
  botCache.set(game, entries);
  return entries;
}
