import type { GameResultInput, LevelDefinition, Stars } from '../types/game';
import { clamp, uid } from '../lib/random';
import { playerLevelFromXp, starsForScore, xpForRun } from '../lib/scoring';
import type { AppState, LevelProgress, RunEntry } from './types';

export interface RunSubmission {
  gameId: string;
  level: LevelDefinition<unknown>;
  result: GameResultInput;
  now?: Date;
  runId?: string;
}

export interface RunSummary {
  run: RunEntry;
  stars: Stars;
  xpGained: number;
  previousBest: number | null;
  previousStars: Stars;
  isNewBestLevel: boolean;
  isNewBestGame: boolean;
  leveledUp: boolean;
  levelBefore: number;
  levelAfter: number;
}

export function createInitialState(now: Date = new Date()): AppState {
  return {
    version: 1,
    profile: {
      name: 'Jugador',
      avatar: '🧠',
      xp: 0,
      createdAt: now.toISOString(),
    },
    progress: {},
    runs: [],
    settings: { sound: true },
    stats: {
      totalGames: 0,
      totalScore: 0,
      totalTimeMs: 0,
      totalCorrect: 0,
      totalAnswered: 0,
    },
  };
}

/** Ordena partidas de mejor a peor: puntuación, precisión, velocidad y antigüedad. */
export function compareRuns(a: RunEntry, b: RunEntry): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
  if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
  return a.date.localeCompare(b.date);
}

/** Conserva solo las mejores N partidas por juego y nivel para no crecer sin límite. */
export function pruneRuns(runs: readonly RunEntry[], perSlot = 20): RunEntry[] {
  const buckets = new Map<string, RunEntry[]>();
  for (const run of runs) {
    const key = `${run.gameId}:${run.levelId}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(run);
    else buckets.set(key, [run]);
  }
  const kept: RunEntry[] = [];
  for (const bucket of buckets.values()) {
    bucket.sort(compareRuns);
    kept.push(...bucket.slice(0, perSlot));
  }
  return kept;
}

/**
 * Aplica una partida terminada al estado: calcula estrellas y XP, actualiza
 * récords personales, estadísticas y la lista de mejores partidas.
 */
export function applyRun(
  state: AppState,
  submission: RunSubmission,
): { state: AppState; summary: RunSummary } {
  const { gameId, level, now = new Date(), runId = uid('run') } = submission;
  const raw = submission.result;
  const score = Math.round(clamp(Number.isFinite(raw.score) ? raw.score : 0, 0, 100_000));
  const accuracy = Math.round(clamp(Number.isFinite(raw.accuracy) ? raw.accuracy : 0, 0, 100));
  const correct = Math.max(0, Math.round(Number.isFinite(raw.correct) ? raw.correct : 0));
  const total = Math.max(correct, Math.round(Number.isFinite(raw.total) ? raw.total : 0));
  const durationMs = Math.max(0, Math.round(Number.isFinite(raw.durationMs) ? raw.durationMs : 0));
  const stars = starsForScore(score, level.targets);
  const xpGained = xpForRun(score, stars);
  const date = now.toISOString();

  const run: RunEntry = {
    id: runId,
    gameId,
    levelId: level.id,
    score,
    accuracy,
    correct,
    total,
    durationMs,
    stars,
    date,
    details: raw.details,
  };

  const gameProgress = state.progress[gameId] ?? {};
  const previous = gameProgress[level.id];
  const previousBest = previous ? previous.bestScore : null;
  const previousStars = previous?.stars ?? 0;
  const isNewBestLevel = previous === undefined || score > previous.bestScore;

  const previousGameBest = Object.values(gameProgress).reduce(
    (best, entry) => Math.max(best, entry.bestScore),
    0,
  );
  const isNewBestGame = score > previousGameBest;

  const updatedLevel: LevelProgress = isNewBestLevel
    ? {
        bestScore: score,
        stars: (Math.max(previousStars, stars) as Stars),
        accuracy,
        durationMs,
        plays: (previous?.plays ?? 0) + 1,
        completedAt: date,
      }
    : {
        ...(previous as LevelProgress),
        stars: (Math.max(previousStars, stars) as Stars),
        plays: (previous?.plays ?? 0) + 1,
      };

  const nextXp = state.profile.xp + xpGained;
  const levelBefore = playerLevelFromXp(state.profile.xp).level;
  const levelAfter = playerLevelFromXp(nextXp).level;

  const nextState: AppState = {
    ...state,
    profile: { ...state.profile, xp: nextXp },
    progress: {
      ...state.progress,
      [gameId]: { ...gameProgress, [level.id]: updatedLevel },
    },
    runs: pruneRuns([...state.runs, run]),
    stats: {
      totalGames: state.stats.totalGames + 1,
      totalScore: state.stats.totalScore + score,
      totalTimeMs: state.stats.totalTimeMs + durationMs,
      totalCorrect: state.stats.totalCorrect + correct,
      totalAnswered: state.stats.totalAnswered + total,
    },
  };

  return {
    state: nextState,
    summary: {
      run,
      stars,
      xpGained,
      previousBest,
      previousStars,
      isNewBestLevel,
      isNewBestGame,
      leveledUp: levelAfter > levelBefore,
      levelBefore,
      levelAfter,
    },
  };
}
