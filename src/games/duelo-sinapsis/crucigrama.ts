import { shuffle, type Rng } from '../../lib/random';
import { CRUCI_BASE_LEVELS } from '../crucigrama-criollo/levels';
import type { DuelDifficulty } from './logic';

export interface CruciDuelLevelConfig {
  rounds: number;
  timeLimitMs: number;
  minLen: number;
  maxLen: number;
  /** Cómo se revelan letras de ayuda al inicio de cada pista. */
  revealMode: 'two' | 'first' | 'inner' | 'none';
}

export const CRUCI_DUEL_LEVELS: Record<DuelDifficulty, CruciDuelLevelConfig> = {
  facil: { rounds: 6, timeLimitMs: 12_000, minLen: 4, maxLen: 6, revealMode: 'two' },
  normal: { rounds: 8, timeLimitMs: 10_000, minLen: 5, maxLen: 8, revealMode: 'first' },
  dificil: { rounds: 8, timeLimitMs: 8000, minLen: 6, maxLen: 10, revealMode: 'inner' },
  maestro: { rounds: 10, timeLimitMs: 7000, minLen: 8, maxLen: 12, revealMode: 'none' },
};

export interface CruciDuelEntry {
  answer: string;
  clue: string;
  sourceLevel: number;
}

/** Todas las palabras y pistas de los 30 crucigramas base de Sinapsis. */
export const CRUCI_DUEL_POOL: readonly CruciDuelEntry[] = CRUCI_BASE_LEVELS.flatMap((level) =>
  level.config.entries.map((entry) => ({
    answer: entry.answer,
    clue: entry.clue,
    sourceLevel: level.id,
  })),
);

export interface CruciDuelRound {
  /** Palabra a adivinar, en mayúsculas y sin tildes (la Ñ es una letra propia). */
  answer: string;
  /** Pista de crucigrama. */
  clue: string;
  /** Posiciones (0..largo-1) que ya vienen reveladas. */
  revealIndices: number[];
  timeLimitMs: number;
}

function pickRevealIndices(
  answer: string,
  mode: CruciDuelLevelConfig['revealMode'],
  rng: Rng,
): number[] {
  const length = answer.length;
  if (length <= 1 || mode === 'none') return [];
  if (mode === 'first') return [0];
  if (mode === 'inner') return [1 + Math.floor(rng() * (length - 1))];
  // 'two': primera letra + otra al azar (nunca la misma).
  let other = 1 + Math.floor(rng() * (length - 1));
  if (other >= length) other = length - 1;
  return [0, other].sort((a, b) => a - b);
}

/** Arma las pistas de crucigrama de una partida para el nivel elegido, sin repetir palabras. */
export function buildCrucigramaRounds(difficulty: DuelDifficulty, rng: Rng): CruciDuelRound[] {
  const config = CRUCI_DUEL_LEVELS[difficulty];
  const pool = shuffle(
    rng,
    CRUCI_DUEL_POOL.filter(
      (entry) => entry.answer.length >= config.minLen && entry.answer.length <= config.maxLen,
    ),
  );
  return pool.slice(0, config.rounds).map((entry) => ({
    answer: entry.answer,
    clue: entry.clue,
    revealIndices: pickRevealIndices(entry.answer, config.revealMode, rng),
    timeLimitMs: config.timeLimitMs,
  }));
}
