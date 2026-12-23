import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt } from '../../lib/random';

export type EquationForm = 'mul' | 'add' | 'sub' | 'paren' | 'both';

export interface EcuacionConfig {
  rounds: number;
  timeLimitMs: number;
  forms: EquationForm[];
  maxCoeff: number;
  maxX: number;
  allowNegative?: boolean;
}

export interface EcuacionQuestion {
  prompt: string;
  answer: number;
  options: string[];
  answerIndex: number;
}

function formatLinear(coefficient: number, constant: number): string {
  const term = `${coefficient}x`;
  if (constant === 0) return term;
  return constant > 0 ? `${term} + ${constant}` : `${term} − ${Math.abs(constant)}`;
}

/** Genera una ecuación lineal con solución entera y cuatro opciones. */
export function generateEcuacionQuestion(
  config: EcuacionConfig,
  rng: Rng = Math.random,
): EcuacionQuestion {
  const form = pick(rng, config.forms);
  const x = config.allowNegative
    ? randInt(rng, -config.maxX, config.maxX)
    : randInt(rng, 1, config.maxX);
  const a = randInt(rng, 2, config.maxCoeff);
  let prompt = '';

  switch (form) {
    case 'mul': {
      prompt = `${a}x = ${a * x}`;
      break;
    }
    case 'add': {
      const b = randInt(rng, 2, 14);
      prompt = `${formatLinear(a, b)} = ${a * x + b}`;
      break;
    }
    case 'sub': {
      let b = randInt(rng, 2, 14);
      if (!config.allowNegative && a * x - b < 0) {
        b = Math.max(1, a * x - randInt(rng, 0, 5));
      }
      prompt = `${formatLinear(a, -b)} = ${a * x - b}`;
      break;
    }
    case 'paren': {
      let b = randInt(rng, 1, 9);
      if (!config.allowNegative && x + b < 0) b = Math.abs(x) + randInt(rng, 1, 4);
      prompt = `${a}(x + ${b}) = ${a * (x + b)}`;
      break;
    }
    case 'both':
    default: {
      const coeffOptions = Array.from(
        { length: Math.max(1, config.maxCoeff - 1) },
        (_, index) => index + 2,
      ).filter((value) => value !== a);
      const c = coeffOptions.length > 0 ? pick(rng, coeffOptions) : a + 1;
      const b = randInt(rng, 1, 12) * (config.allowNegative && rng() < 0.35 ? -1 : 1);
      const d = (a - c) * x + b;
      prompt = `${formatLinear(a, b)} = ${formatLinear(c, d)}`;
      break;
    }
  }

  const distractors = buildDistractors(
    rng,
    x,
    [x + 1, x - 1, x + 2, x - 2, -x, x + 3, x - 3, x + a],
    {
      min: config.allowNegative ? -200 : 0,
      max: Math.max(Math.abs(x) + 15, 25),
    },
  );
  const { options, answerIndex } = buildOptions(rng, x, distractors);

  return { prompt, answer: x, options, answerIndex };
}
