import type { Rng } from '../../lib/random';
import { clamp, randInt } from '../../lib/random';

export interface ReflejoConfig {
  rounds: number;
  waitMinMs: number;
  waitMaxMs: number;
  decoyChance: number;
  decoyMs: number;
}

export interface ReactionPlan {
  /** Tiempo total desde el inicio de la ronda hasta que se pone en verde. */
  waitMs: number;
  /** Momento (ms) en que aparece un cebo ámbar, o null si no hay cebo. */
  decoyAtMs: number | null;
  decoyMs: number;
}

export const FALSE_START_PENALTY = 60;
const BASELINE_MS = 200;
const SLOPE_PER_MS = 1.6;

/** Planifica una ronda: espera aleatoria y, a veces, un cebo que no es verde. */
export function planReaction(config: ReflejoConfig, rng: Rng = Math.random): ReactionPlan {
  const waitMs = randInt(rng, config.waitMinMs, config.waitMaxMs);
  const useDecoy =
    config.decoyChance > 0 &&
    config.decoyMs > 0 &&
    rng() < config.decoyChance &&
    waitMs > config.decoyMs + 600;

  if (!useDecoy) return { waitMs, decoyAtMs: null, decoyMs: 0 };

  const latestStart = Math.max(220, waitMs - config.decoyMs - 280);
  const decoyAtMs = randInt(rng, 200, latestStart);
  return { waitMs, decoyAtMs, decoyMs: config.decoyMs };
}

/** Puntos de una ronda según el tiempo de reacción: 200 ms = 1000, 825 ms = 0. */
export function reactionScore(reactionMs: number): number {
  const value = 1000 - (Math.max(0, reactionMs) - BASELINE_MS) * SLOPE_PER_MS;
  return clamp(Math.round(value), 0, 1000);
}

export interface ReflejoSummary {
  score: number;
  averageMs: number | null;
  bestMs: number | null;
  falseStarts: number;
  averageRoundScore: number;
}

/**
 * Puntuación final: media de puntos por ronda menos 60 por cada salida falsa.
 * Una salida falsa (reacción null) aporta 0 puntos a la media.
 */
export function summarizeReflejo(reactions: readonly (number | null)[]): ReflejoSummary {
  const falseStarts = reactions.filter((reaction) => reaction === null).length;
  const valid = reactions.filter((reaction): reaction is number => reaction !== null);
  const roundScores = reactions.map((reaction) =>
    reaction === null ? 0 : reactionScore(reaction),
  );
  const averageRoundScore =
    roundScores.length > 0
      ? roundScores.reduce((sum, value) => sum + value, 0) / roundScores.length
      : 0;
  const score = clamp(Math.round(averageRoundScore - falseStarts * FALSE_START_PENALTY), 0, 1000);
  return {
    score,
    averageMs:
      valid.length > 0 ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null,
    bestMs: valid.length > 0 ? Math.min(...valid) : null,
    falseStarts,
    averageRoundScore: Math.round(averageRoundScore),
  };
}

/** Marcador en directo mientras la partida está en curso. */
export function previewReflejoScore(reactions: readonly (number | null)[]): number {
  return summarizeReflejo(reactions).score;
}
