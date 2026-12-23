import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, pick, randInt, sampleUnique, shuffle } from '../../lib/random';

export type BalanzaType = 'direct' | 'double' | 'chain' | 'system' | 'multiples';

export interface BalanzaConfig {
  rounds: number;
  timeLimitMs: number;
  types: BalanzaType[];
  maxValue: number;
}

export interface BalanzaPuzzle {
  lines: string[];
  targetSymbol: string;
  answer: number;
  options: string[];
  answerIndex: number;
}

const SYMBOL_SETS: readonly (readonly string[])[] = [
  ['🍎', '🍋', '🍇', '🍒'],
  ['⭐', '🌙', '☀️', '☁️'],
  ['🔺', '🟦', '🟡', '🟢'],
  ['🍕', '🍩', '🍓', '🥑'],
];

/** Resuelve un sistema de pistas con símbolos y devuelve un acertijo con 4 opciones. */
export function generateBalanzaPuzzle(
  config: Pick<BalanzaConfig, 'types' | 'maxValue'>,
  rng: Rng = Math.random,
): BalanzaPuzzle {
  const type = pick(rng, config.types);
  const [setA, setB, setC] = sampleUnique(rng, SYMBOL_SETS, 3);
  const symbolPool = shuffle(rng, [...new Set([...setA, ...setB, ...setC])]);
  const symbols = symbolPool.slice(0, 3);
  const [A, B, C] = symbols;
  const values = sampleUnique(
    rng,
    Array.from({ length: Math.max(3, config.maxValue - 1) }, (_, index) => index + 2),
    3,
  );
  const [vA, vB, vC] = values;

  let lines: string[] = [];
  let targetSymbol = B;
  let answer = vB;
  let valuePool: number[] = [];

  switch (type) {
    case 'direct': {
      lines = [`${A} = ${vA}`, `${A} + ${B} = ${vA + vB}`];
      targetSymbol = B;
      answer = vB;
      valuePool = [vA, vA + vB, vA - vB];
      break;
    }
    case 'double': {
      lines = [`${A} + ${A} = ${vA * 2}`, `${A} + ${B} = ${vA + vB}`];
      targetSymbol = B;
      answer = vB;
      valuePool = [vA, vA + vB, vB + 1];
      break;
    }
    case 'chain': {
      lines = [
        `${A} = ${vA}`,
        `${A} + ${B} = ${vA + vB}`,
        `${B} + ${C} = ${vB + vC}`,
      ];
      targetSymbol = C;
      answer = vC;
      valuePool = [vA, vB, vA + vB + vC, vB + vC];
      break;
    }
    case 'multiples': {
      lines = [`${A} + ${A} + ${B} = ${2 * vA + vB}`, `${A} + ${B} = ${vA + vB}`];
      const askFirst = rng() < 0.5;
      targetSymbol = askFirst ? A : B;
      answer = askFirst ? vA : vB;
      valuePool = [askFirst ? vB : vA, vA + vB, 2 * vA + vB];
      break;
    }
    case 'system':
    default: {
      lines = [
        `${A} + ${B} = ${vA + vB}`,
        `${B} + ${C} = ${vB + vC}`,
        `${A} + ${C} = ${vA + vC}`,
      ];
      const targetIndex = randInt(rng, 0, 2);
      targetSymbol = symbols[targetIndex];
      answer = values[targetIndex];
      valuePool = [
        values[(targetIndex + 1) % 3],
        values[(targetIndex + 2) % 3],
        vA + vB + vC,
        Math.round((vA + vB + vC) / 2),
      ];
      break;
    }
  }

  const distractors = buildDistractors(
    rng,
    answer,
    [
      answer + 1,
      answer - 1,
      answer + 2,
      answer - 2,
      answer + 3,
      answer - 3,
      ...valuePool,
    ].filter((candidate) => candidate >= 1),
    { min: 1, max: Math.max(config.maxValue * 3, answer + 20) },
  );
  const { options, answerIndex } = buildOptions(rng, answer, distractors);

  return { lines, targetSymbol, answer, options, answerIndex };
}
