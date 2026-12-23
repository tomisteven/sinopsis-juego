import type { GameResultDetails, Stars } from '../types/game';

export interface Profile {
  name: string;
  avatar: string;
  xp: number;
  createdAt: string;
}

export interface LevelProgress {
  bestScore: number;
  stars: Stars;
  accuracy: number;
  durationMs: number;
  plays: number;
  completedAt: string;
}

export interface RunEntry {
  id: string;
  gameId: string;
  levelId: number;
  score: number;
  accuracy: number;
  correct: number;
  total: number;
  durationMs: number;
  stars: Stars;
  date: string;
  details?: GameResultDetails[];
}

export interface AggregateStats {
  totalGames: number;
  totalScore: number;
  totalTimeMs: number;
  totalCorrect: number;
  totalAnswered: number;
}

export interface Settings {
  sound: boolean;
}

export interface AppState {
  version: 1;
  profile: Profile;
  progress: Record<string, Record<number, LevelProgress>>;
  runs: RunEntry[];
  settings: Settings;
  stats: AggregateStats;
}

/** Entrada lista para pintar en cualquier ranking (jugador o marca de referencia). */
export interface LeaderboardEntry {
  id: string;
  gameId: string;
  levelId: number;
  name: string;
  avatar: string;
  score: number;
  accuracy: number;
  durationMs: number;
  stars: Stars;
  date: string;
  isBot: boolean;
  details?: GameResultDetails[];
}
