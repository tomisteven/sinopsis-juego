import type { AnyGameDefinition, Stars } from '../types/game';
import { getBotEntriesForGame } from '../data/bots';
import type { AppState, LeaderboardEntry, RunEntry } from './types';

function compareLeaderboardEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
  if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
  // En empate total, la partida del jugador local va primero.
  if (a.isBot !== b.isBot) return a.isBot ? 1 : -1;
  return a.id.localeCompare(b.id);
}

function toDisplayEntry(run: RunEntry, state: AppState): LeaderboardEntry {
  return {
    id: run.id,
    gameId: run.gameId,
    levelId: run.levelId,
    name: state.profile.name,
    avatar: state.profile.avatar,
    score: run.score,
    accuracy: run.accuracy,
    durationMs: run.durationMs,
    stars: run.stars,
    date: run.date,
    isBot: false,
    details: run.details,
  };
}

/**
 * Ranking combinado: partidas locales del jugador + marcas de referencia del juego.
 * `levelId` puede ser un nivel concreto o 'all' para todos los niveles.
 */
export function getLeaderboard(
  state: AppState,
  game: AnyGameDefinition,
  levelId: number | 'all',
  limit = 10,
): LeaderboardEntry[] {
  const players = state.runs
    .filter((run) => run.gameId === game.id && (levelId === 'all' || run.levelId === levelId))
    .map((run) => toDisplayEntry(run, state));

  const bots = getBotEntriesForGame(game).filter(
    (entry) => levelId === 'all' || entry.levelId === levelId,
  );

  return [...players, ...bots].sort(compareLeaderboardEntries).slice(0, limit);
}

/** Ranking global de todos los juegos (útil en el Salón de la fama). */
export function getGlobalLeaderboard(
  state: AppState,
  games: readonly AnyGameDefinition[],
  limit = 10,
): LeaderboardEntry[] {
  const entries = games.flatMap((game) => getLeaderboard(state, game, 'all', Number.POSITIVE_INFINITY));
  return entries.sort(compareLeaderboardEntries).slice(0, limit);
}

export function getRunRank(
  state: AppState,
  game: AnyGameDefinition,
  levelId: number,
  runId: string,
): { rank: number; total: number } | null {
  const entries = getLeaderboard(state, game, levelId, Number.POSITIVE_INFINITY);
  const index = entries.findIndex((entry) => entry.id === runId && !entry.isBot);
  if (index === -1) return null;
  return { rank: index + 1, total: entries.length };
}

export interface GameStats {
  plays: number;
  bestScore: number;
  stars: number;
  maxStars: number;
  levelsPlayed: number;
  levelsThreeStar: number;
  totalLevels: number;
  bestLevelId: number | null;
}

export function getGameStats(state: AppState, game: AnyGameDefinition): GameStats {
  const progress = state.progress[game.id] ?? {};
  let plays = 0;
  let bestScore = 0;
  let stars = 0;
  let levelsPlayed = 0;
  let levelsThreeStar = 0;
  let bestLevelId: number | null = null;

  for (const level of game.levels) {
    const entry = progress[level.id];
    if (!entry) continue;
    plays += entry.plays;
    stars += entry.stars;
    if (entry.plays > 0) levelsPlayed += 1;
    if (entry.stars === 3) levelsThreeStar += 1;
    if (entry.bestScore > bestScore) {
      bestScore = entry.bestScore;
      bestLevelId = level.id;
    } else if (bestLevelId === null && entry.bestScore > 0) {
      bestLevelId = level.id;
    }
  }

  return {
    plays,
    bestScore,
    stars,
    maxStars: game.levels.length * 3,
    levelsPlayed,
    levelsThreeStar,
    totalLevels: game.levels.length,
    bestLevelId,
  };
}

export function getLevelProgress(state: AppState, gameId: string, levelId: number) {
  return state.progress[gameId]?.[levelId] ?? null;
}

export interface GlobalStats {
  totalGames: number;
  totalScore: number;
  totalTimeMs: number;
  accuracy: number;
  totalStars: number;
  maxStars: number;
  playedLevels: number;
  totalLevels: number;
  threeStarLevels: number;
  bestScore: number;
}

export function getGlobalStats(state: AppState, games: readonly AnyGameDefinition[]): GlobalStats {
  let totalStars = 0;
  let maxStars = 0;
  let playedLevels = 0;
  let totalLevels = 0;
  let threeStarLevels = 0;
  let bestScore = 0;

  for (const game of games) {
    const stats = getGameStats(state, game);
    totalStars += stats.stars;
    maxStars += stats.maxStars;
    playedLevels += stats.levelsPlayed;
    totalLevels += stats.totalLevels;
    threeStarLevels += stats.levelsThreeStar;
    bestScore = Math.max(bestScore, stats.bestScore);
  }

  const { totalCorrect, totalAnswered, totalGames, totalScore, totalTimeMs } = state.stats;
  return {
    totalGames,
    totalScore,
    totalTimeMs,
    accuracy: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
    totalStars,
    maxStars,
    playedLevels,
    totalLevels,
    threeStarLevels,
    bestScore,
  };
}

/** Mejor partida local (sin contar bots) para un nivel concreto. */
export function getPersonalBest(state: AppState, gameId: string, levelId: number): {
  score: number;
  stars: Stars;
} | null {
  const entry = state.progress[gameId]?.[levelId];
  if (!entry) return null;
  return { score: entry.bestScore, stars: entry.stars };
}
