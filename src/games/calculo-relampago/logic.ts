import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt, shuffle } from '../../lib/random';

export type CalculoOperation = 'sum' | 'sub' | 'mul' | 'div' | 'twoStepAdd' | 'twoStepSub';

export interface CalculoConfig {
  rounds: number;
  timeLimitMs: number;
  operations: CalculoOperation[];
  maxOperand: number;
  maxFactor: number;
  allowNegative?: boolean;
}

export interface CalculoQuestion {
  prompt: string;
  answer: number;
  options: string[];
  answerIndex: number;
}

export function generateCalculoQuestion(
  config: CalculoConfig,
  rng: Rng = Math.random,
): CalculoQuestion {
  const operation = pick(rng, config.operations);
  let prompt = '';
  let answer = 0;
  let hint = 0;

  switch (operation) {
    case 'sum': {
      const a = randInt(rng, 2, config.maxOperand);
      const b = randInt(rng, 2, config.maxOperand);
      prompt = `${a} + ${b}`;
      answer = a + b;
      hint = a;
      break;
    }
    case 'sub': {
      const a = randInt(rng, 2, config.maxOperand);
      const b = randInt(rng, 2, config.maxOperand);
      if (config.allowNegative) {
        prompt = `${a} − ${b}`;
        answer = a - b;
      } else {
        const high = Math.max(a, b);
        const low = Math.min(a, b);
        prompt = `${high} − ${low}`;
        answer = high - low;
      }
      hint = a;
      break;
    }
    case 'mul': {
      const a = randInt(rng, 2, config.maxFactor);
      const b = randInt(rng, 2, Math.min(10, config.maxFactor));
      prompt = `${a} × ${b}`;
      answer = a * b;
      hint = a;
      break;
    }
    case 'div': {
      const divisor = randInt(rng, 2, 9);
      const quotient = randInt(rng, 2, config.maxFactor);
      const dividend = divisor * quotient;
      prompt = `${dividend} ÷ ${divisor}`;
      answer = quotient;
      hint = divisor;
      break;
    }
    case 'twoStepAdd': {
      const a = randInt(rng, 2, Math.min(9, config.maxFactor));
      const b = randInt(rng, 2, Math.min(9, config.maxFactor));
      const c = randInt(rng, 2, Math.min(config.maxOperand, 40));
      prompt = `${a} × ${b} + ${c}`;
      answer = a * b + c;
      hint = a * b;
      break;
    }
    case 'twoStepSub':
    default: {
      const a = randInt(rng, 3, Math.min(9, config.maxFactor));
      const b = randInt(rng, 3, Math.min(9, config.maxFactor));
      const product = a * b;
      const c = randInt(rng, 2, Math.min(product - 1, config.allowNegative ? 60 : product));
      prompt = `${a} × ${b} − ${c}`;
      answer = product - c;
      hint = product;
      break;
    }
  }

  const distractors = buildDistractors(
    rng,
    answer,
    [answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10, hint, answer + hint],
    { min: config.allowNegative ? -200 : 0, max: Math.max(answer + 30, 60) },
  );
  const { options, answerIndex } = buildOptions(rng, answer, distractors);

  return { prompt, answer, options, answerIndex };
}

/** Mezcla operaciones para que las rondas no salgan agrupadas por tipo. */
export function shuffleOperations(operations: readonly CalculoOperation[], rng: Rng): CalculoOperation[] {
  return shuffle(rng, operations);
}
