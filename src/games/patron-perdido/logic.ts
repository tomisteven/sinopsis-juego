import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt } from '../../lib/random';

export type PatternType =
  | 'arithmetic'
  | 'geometric'
  | 'alternating'
  | 'squares'
  | 'fibonacci'
  | 'interleaved'
  | 'quadratic';

export interface PatronConfig {
  rounds: number;
  timeLimitMs: number;
  types: PatternType[];
  maxStep: number;
}

export interface PatronPuzzle {
  fullSequence: number[];
  sequence: (number | null)[];
  missingIndex: number;
  answer: number;
  options: string[];
  answerIndex: number;
}

function buildFullSequence(type: PatternType, maxStep: number, rng: Rng): number[] {
  const step = randInt(rng, 2, Math.max(3, maxStep));
  switch (type) {
    case 'arithmetic': {
      const start = randInt(rng, 2, 20);
      return Array.from({ length: 6 }, (_, index) => start + index * step);
    }
    case 'geometric': {
      const ratio = randInt(rng, 2, 4);
      const start = randInt(rng, 1, 5);
      return Array.from({ length: 5 }, (_, index) => start * ratio ** index);
    }
    case 'alternating': {
      const start = randInt(rng, 2, 8);
      const add = randInt(rng, 2, Math.min(9, Math.max(3, maxStep)));
      const sequence = [start];
      for (let index = 1; index < 6; index += 1) {
        const previous = sequence[index - 1];
        sequence.push(index % 2 === 1 ? previous + add : previous * 2);
      }
      return sequence;
    }
    case 'squares': {
      const offset = randInt(rng, 0, 3);
      const first = randInt(rng, 1, 4);
      return Array.from({ length: 6 }, (_, index) => (first + index) ** 2 + offset);
    }
    case 'fibonacci': {
      const first = randInt(rng, 1, 5);
      const second = randInt(rng, first + 1, 9);
      const sequence = [first, second];
      while (sequence.length < 6) {
        const length = sequence.length;
        sequence.push(sequence[length - 1] + sequence[length - 2]);
      }
      return sequence;
    }
    case 'interleaved': {
      const stepA = randInt(rng, 2, Math.max(3, maxStep));
      const stepB = randInt(rng, 2, Math.max(3, maxStep));
      const startA = randInt(rng, 1, 10);
      const startB = randInt(rng, stepB * 2 + 5, stepB * 2 + 30);
      return [
        startA,
        startB,
        startA + stepA,
        startB - stepB,
        startA + 2 * stepA,
        startB - 2 * stepB,
      ];
    }
    case 'quadratic':
    default: {
      const a = randInt(rng, 1, 3);
      const b = randInt(rng, 0, 4);
      const c = randInt(rng, 0, 6);
      return Array.from({ length: 6 }, (_, index) => {
        const n = index + 1;
        return a * n * n + b * n + c;
      });
    }
  }
}

/** Crea una secuencia con un hueco y tres distractores verosímiles. */
export function generatePatronPuzzle(config: PatronConfig, rng: Rng = Math.random): PatronPuzzle {
  const type = pick(rng, config.types);
  const fullSequence = buildFullSequence(type, config.maxStep, rng);
  const missingIndex = randInt(rng, 1, fullSequence.length - 1);
  const answer = fullSequence[missingIndex];
  const prev = fullSequence[missingIndex - 1];
  const next = fullSequence[missingIndex + 1];
  const averageStep = Math.max(2, Math.round((Math.abs(next - prev) || 4) / 2));
  const sequenceTerms = new Set(fullSequence);

  const rawCandidates = [
    answer + 1,
    answer - 1,
    answer + averageStep,
    answer - averageStep,
    answer + 2,
    answer - 2,
    answer + 3,
    answer - 3,
    prev,
    next,
    answer + Math.max(2, Math.round((answer - prev) / 2)),
  ].filter((candidate) => candidate >= 0 && !sequenceTerms.has(candidate));

  const distractors = buildDistractors(rng, answer, rawCandidates, {
    min: 0,
    max: Math.max(answer * 2, answer + 24),
  });
  const { options, answerIndex } = buildOptions(rng, answer, distractors);

  return {
    fullSequence,
    sequence: fullSequence.map((value, index) => (index === missingIndex ? null : value)),
    missingIndex,
    answer,
    options,
    answerIndex,
  };
}
