import type { Rng } from '../../lib/random';
import { clamp, pick, randInt, sampleUnique, shuffle } from '../../lib/random';

export type CazaRule = 'exact' | 'max' | 'min' | 'multiple' | 'onlyEven' | 'onlyOdd';

export interface CazaConfig {
  timeLimitMs: number;
  holes: 9 | 12 | 16;
  activeCount: number;
  lifetimeMs: number;
  gapMs: number;
  parHits: number;
  maxValue: number;
  rules: CazaRule[];
}

export interface CazaCard {
  hole: number;
  value: number;
}

export interface CazaRound {
  rule: CazaRule;
  challenge: string;
  cards: CazaCard[];
  targetHole: number;
  targetValue: number;
}

const MULTIPLE_DIVISORS = [2, 3, 4, 5, 6, 7, 8, 9] as const;

function range(min: number, max: number): number[] {
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, index) => min + index);
}

/**
 * Genera una ronda garantizando que EXACTAMENTE una tarjeta cumple el objetivo.
 * `cards` asigna cada número a un agujero distinto del tablero.
 */
export function generateCazaRound(config: CazaConfig, rng: Rng = Math.random): CazaRound {
  const rule = pick(rng, config.rules);
  const count = Math.min(config.activeCount, config.holes);
  const maxValue = Math.max(10, config.maxValue);
  const values: number[] = [];
  let targetIndex = 0;
  let divisor: number | undefined;

  switch (rule) {
    case 'exact': {
      const target = randInt(rng, 1, maxValue);
      const others = sampleUnique(
        rng,
        range(1, maxValue).filter((value) => value !== target),
        count - 1,
      );
      values.push(target, ...others);
      targetIndex = 0;
      break;
    }
    case 'max':
    case 'min': {
      values.push(...sampleUnique(rng, range(1, maxValue), count));
      targetIndex = values.reduce(
        (best, value, index) =>
          rule === 'max' ? (value > values[best] ? index : best) : value < values[best] ? index : best,
        0,
      );
      break;
    }
    case 'multiple': {
      const divisors = MULTIPLE_DIVISORS.filter((value) => Math.floor(maxValue / value) >= 3);
      divisor = pick(rng, divisors.length > 0 ? divisors : [2]);
      const quotient = randInt(rng, 3, Math.max(3, Math.floor(maxValue / divisor)));
      const target = divisor * quotient;
      const others = sampleUnique(
        rng,
        range(1, maxValue).filter((value) => value % (divisor as number) !== 0),
        count - 1,
      );
      values.push(target, ...others);
      targetIndex = 0;
      break;
    }
    case 'onlyEven': {
      const evenSlots = Math.floor(maxValue / 2);
      const target = randInt(rng, 1, Math.max(1, evenSlots)) * 2;
      const others = sampleUnique(
        rng,
        range(1, maxValue).filter((value) => value % 2 !== 0),
        count - 1,
      );
      values.push(target, ...others);
      targetIndex = 0;
      break;
    }
    case 'onlyOdd':
    default: {
      const oddSlots = Math.floor((maxValue + 1) / 2);
      const target = randInt(rng, 0, Math.max(0, oddSlots - 1)) * 2 + 1;
      const others = sampleUnique(
        rng,
        range(1, maxValue).filter((value) => value % 2 === 0),
        count - 1,
      );
      values.push(target, ...others);
      targetIndex = 0;
      break;
    }
  }

  // Garantiza que el objetivo no sea 0 (solo relevante en configuraciones extremas).
  const holes = sampleUnique(
    rng,
    Array.from({ length: config.holes }, (_, index) => index),
    count,
  );
  const shuffledValues = shuffle(rng, values);
  const targetValue = values[targetIndex];
  const cards: CazaCard[] = holes.map((hole, index) => ({ hole, value: shuffledValues[index] }));
  const targetHole = cards.find((card) => card.value === targetValue)?.hole ?? cards[0].hole;

  let challenge = '';
  switch (rule) {
    case 'exact':
      challenge = `Toca el ${targetValue}`;
      break;
    case 'max':
      challenge = 'Toca el número mayor';
      break;
    case 'min':
      challenge = 'Toca el número menor';
      break;
    case 'multiple':
      challenge = `Toca el múltiplo de ${divisor}`;
      break;
    case 'onlyEven':
      challenge = 'Toca el único número par';
      break;
    case 'onlyOdd':
    default:
      challenge = 'Toca el único número impar';
      break;
  }

  return { rule, challenge, cards, targetHole, targetValue };
}

/** 1000 puntos si alcanzas `parHits` aciertos; cada error resta 35 y cada acierto suma. */
export function scoreCaza(params: { hits: number; errors: number; parHits: number }): number {
  const { hits, errors, parHits } = params;
  if (parHits <= 0) return 0;
  const raw = Math.round((1000 * hits) / parHits) - errors * 35;
  return clamp(raw, 0, 1000);
}
