import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt } from '../../lib/random';

export type PorcentajeKind = 'percentOf' | 'discount' | 'increase' | 'reverse';

export interface PorcentajeConfig {
  rounds: number;
  timeLimitMs: number;
  maxNumber: number;
  percents: number[];
  kinds: PorcentajeKind[];
}

export interface PorcentajeQuestion {
  kind: PorcentajeKind;
  prompt: string;
  answer: number;
  options: string[];
  answerIndex: number;
}

function baseAmount(rng: Rng, maxNumber: number): number {
  const maxBlocks = Math.max(2, Math.floor(maxNumber / 20));
  return randInt(rng, 1, maxBlocks) * 20;
}

/** Genera una pregunta de porcentajes con resultado entero y cuatro opciones únicas. */
export function generatePorcentajeQuestion(
  config: Pick<PorcentajeConfig, 'maxNumber' | 'percents' | 'kinds'>,
  rng: Rng = Math.random,
): PorcentajeQuestion {
  const kind = pick(rng, config.kinds);
  const percent = pick(rng, config.percents);
  const amount = baseAmount(rng, config.maxNumber);
  let prompt = '';
  let answer = 0;
  let candidates: number[] = [];

  switch (kind) {
    case 'discount': {
      const discount = Math.round((amount * percent) / 100);
      answer = amount - discount;
      prompt = `Un producto cuesta $${amount} y tiene ${percent} % de descuento. ¿Cuánto pagás?`;
      candidates = [amount, discount, answer + 5, answer - 5, answer + 10, answer - 10, answer + 1, answer - 1];
      break;
    }
    case 'increase': {
      const extra = Math.round((amount * percent) / 100);
      answer = amount + extra;
      prompt = `Un producto cuesta $${amount} y sube ${percent} %. ¿Cuál es el nuevo precio?`;
      candidates = [amount, extra, amount - extra, answer + 5, answer - 5, answer + 10, answer - 10, answer + 1, answer - 1];
      break;
    }
    case 'reverse': {
      const part = Math.round((amount * percent) / 100);
      answer = percent;
      prompt = `¿Qué porcentaje de ${amount} es ${part}?`;
      candidates = [100 - percent, percent + 5, percent - 5, percent + 10, percent - 10, percent + 1, percent - 1, percent * 2];
      break;
    }
    case 'percentOf':
    default: {
      answer = Math.round((amount * percent) / 100);
      prompt = `¿Cuánto es el ${percent} % de ${amount}?`;
      candidates = [amount, percent, answer + 5, answer - 5, answer + 10, answer - 10, answer + 1, answer - 1, answer * 2];
      break;
    }
  }

  const distractors = buildDistractors(
    rng,
    answer,
    candidates.filter((value) => value >= 0 && value !== answer),
    { min: 0, max: Math.max(answer + 120, Math.round(answer * 2), config.maxNumber * 2), count: 3 },
  );
  const { options, answerIndex } = buildOptions(rng, answer, distractors);
  return { kind, prompt, answer, options, answerIndex };
}
