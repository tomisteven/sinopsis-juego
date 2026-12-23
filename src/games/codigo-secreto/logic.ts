import type { Rng } from '../../lib/random';
import { sampleUnique } from '../../lib/random';

export interface CodigoConfig {
  length: 3 | 4;
  maxDigit: number;
  attempts: number;
  timeLimitMs: number;
}

export type GuessMark = 'exact' | 'misplaced' | 'absent';

export interface GuessEvaluation {
  exact: number;
  misplaced: number;
  absent: number;
  marks: GuessMark[];
}

/** Elige un código de dígitos únicos (sin ceros) dentro de 1..maxDigit. */
export function generateSecret(
  config: Pick<CodigoConfig, 'length' | 'maxDigit'>,
  rng: Rng = Math.random,
): number[] {
  const digits = Array.from({ length: config.maxDigit }, (_, index) => index + 1);
  return sampleUnique(rng, digits, config.length);
}

/**
 * Evalúa un intento frente al código secreto.
 * Los códigos no repiten dígitos, así que cada dígito es exacto, está en otra
 * posición o no pertenece al código.
 */
export function evaluateGuess(secret: readonly number[], guess: readonly number[]): GuessEvaluation {
  let exact = 0;
  let misplaced = 0;
  const marks: GuessMark[] = guess.map((digit, index) => {
    if (secret[index] === digit) {
      exact += 1;
      return 'exact';
    }
    if (secret.includes(digit)) {
      misplaced += 1;
      return 'misplaced';
    }
    return 'absent';
  });

  return {
    exact,
    misplaced,
    absent: guess.length - exact - misplaced,
    marks,
  };
}

/** Puntuación al abrir la caja fuerte: base + intentos ahorrados + tiempo restante. */
export function scoreCodigoSolve(
  attempts: number,
  attemptsUsed: number,
  remainingRatio: number,
): number {
  const savedAttempts = Math.max(0, attempts - attemptsUsed);
  const timeBonus = Math.round(100 * Math.max(0, Math.min(1, remainingRatio)));
  return 400 + savedAttempts * 100 + timeBonus;
}
