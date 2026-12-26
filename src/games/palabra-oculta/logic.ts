import type { Rng } from '../../lib/random';
import { clamp, shuffle } from '../../lib/random';
import { CRUCI_BASE_LEVELS } from '../crucigrama-criollo/levels';

export interface PalabraConfig {
  words: number;
  minLen: number;
  maxLen: number;
  maxErrors: number;
  timeLimitMs: number;
}

export interface PalabraWord {
  answer: string;
  clue: string;
}

/** Banco de palabras con pistas: todas las respuestas de los 30 crucigramas base. */
export const PALABRA_POOL: readonly PalabraWord[] = CRUCI_BASE_LEVELS.flatMap((level) =>
  level.config.entries.map((entry) => ({ answer: entry.answer, clue: entry.clue })),
);

/** Convierte una letra escrita (con o sin tilde) a mayúscula; conserva la Ñ. */
export function normalizeGuessLetter(raw: string): string | null {
  const first = String(raw ?? '').normalize('NFC').trim()[0];
  if (!first) return null;
  if (first === 'ñ' || first === 'Ñ') return 'Ñ';
  const base = first
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return /^[A-Z]$/.test(base) ? base : null;
}

/** Elige palabras al azar dentro del rango de longitudes del nivel. */
export function pickPalabraWords(config: PalabraConfig, rng: Rng = Math.random): PalabraWord[] {
  const candidates = PALABRA_POOL.filter(
    (entry) => entry.answer.length >= config.minLen && entry.answer.length <= config.maxLen,
  );
  const unique = [...new Map(candidates.map((entry) => [entry.answer, entry])).values()];
  return shuffle(rng, unique).slice(0, Math.min(config.words, unique.length));
}

export function isPalabraSolved(answer: string, guessed: ReadonlySet<string>): boolean {
  return [...answer].every((letter) => guessed.has(letter));
}

/** Puntúa por palabras resueltas, tiempo restante y fallos. */
export function scorePalabra(params: {
  solved: number;
  totalWords: number;
  errors: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { solved, totalWords, errors, remainingMs, timeLimitMs } = params;
  if (totalWords <= 0) return 0;
  const base = 700 * clamp(solved / totalWords, 0, 1);
  const bonus = solved >= totalWords ? 300 * clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1) : 0;
  return clamp(Math.round(base + bonus - errors * 8), 0, 1000);
}
