import type { Rng } from '../../lib/random';
import { pick, randInt, shuffle } from '../../lib/random';

export type DuelRule = 'greater' | 'smaller' | 'mixed';
export type DuelKind = 'integer' | 'decimal1' | 'decimal2' | 'big' | 'mixed';
export type DuelNumberKind = 'integer' | 'decimal1' | 'decimal2' | 'big';
export type ResolvedDuelRule = 'greater' | 'smaller';

export interface DueloConfig {
  rounds: number;
  timeLimitMs: number;
  rule: DuelRule;
  count: 2 | 3;
  kind: DuelKind;
  includeNegatives: boolean;
  maxInt: number;
}

export interface DueloQuestion {
  prompt: string;
  rule: ResolvedDuelRule;
  values: number[];
  labels: string[];
  options: string[];
  answerIndex: number;
  answerValue: number;
}

const INTEGER_FORMAT = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 0,
  useGrouping: true,
});
const DECIMAL1_FORMAT = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: true,
});
const DECIMAL2_FORMAT = new Intl.NumberFormat('es-ES', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: true,
});

const KINDS: readonly DuelNumberKind[] = ['integer', 'decimal1', 'decimal2', 'big'];

/** Formatea un número al estilo español (coma decimal, punto de millares). */
export function formatDuelNumber(value: number, kind: DuelNumberKind): string {
  const raw =
    kind === 'decimal1'
      ? DECIMAL1_FORMAT.format(value)
      : kind === 'decimal2'
        ? DECIMAL2_FORMAT.format(value)
        : INTEGER_FORMAT.format(value);
  return raw.replace('-', '−');
}

function randomNumber(
  kind: DuelNumberKind,
  maxInt: number,
  rng: Rng,
): { value: number; kind: DuelNumberKind } {
  switch (kind) {
    case 'decimal1':
      return { value: randInt(rng, 1, Math.max(10, maxInt * 10)) / 10, kind };
    case 'decimal2':
      return { value: randInt(rng, 1, Math.max(100, maxInt * 100)) / 100, kind };
    case 'big':
      return { value: randInt(rng, 1000, 99_999), kind };
    case 'integer':
    default:
      return { value: randInt(rng, 1, Math.max(10, maxInt)), kind };
  }
}

/** Genera una ronda de comparación con valores distintos y opciones formateadas. */
export function generateDuelQuestion(
  config: Pick<DueloConfig, 'rule' | 'count' | 'kind' | 'includeNegatives' | 'maxInt'>,
  rng: Rng = Math.random,
): DueloQuestion {
  const rule: ResolvedDuelRule =
    config.rule === 'mixed' ? pick(rng, ['greater', 'smaller'] as const) : config.rule;

  const picked: { value: number; kind: DuelNumberKind }[] = [];
  const usedValues = new Set<number>();
  const usedLabels = new Set<string>();
  let attempts = 0;

  while (picked.length < config.count && attempts < 500) {
    attempts += 1;
    const kind = config.kind === 'mixed' ? pick(rng, KINDS) : config.kind;
    const candidate = randomNumber(kind, config.maxInt, rng);
    if (usedValues.has(candidate.value)) continue;
    const label = formatDuelNumber(candidate.value, kind);
    if (usedLabels.has(label)) continue;
    usedValues.add(candidate.value);
    usedLabels.add(label);
    picked.push(candidate);
  }

  // Garantía de respaldo por si una configuración extrema agotara las combinaciones.
  let fallback = 1;
  while (picked.length < config.count) {
    fallback += 1;
    const candidate = { value: fallback + 1000, kind: 'big' as const };
    if (usedValues.has(candidate.value)) continue;
    usedValues.add(candidate.value);
    picked.push(candidate);
  }

  let signed = picked;
  if (config.includeNegatives) {
    const negativeCount = config.count === 2 ? 1 : randInt(rng, 1, 2);
    const indexes = shuffle(
      rng,
      picked.map((_, index) => index),
    ).slice(0, negativeCount);
    const negativeSet = new Set(indexes);
    signed = picked.map((item, index) => ({
      value: negativeSet.has(index) ? -Math.abs(item.value) : Math.abs(item.value),
      kind: item.kind,
    }));
  }

  const values = signed.map((item) => item.value);
  const labels = signed.map((item) => formatDuelNumber(item.value, item.kind));
  const answerValue = rule === 'greater' ? Math.max(...values) : Math.min(...values);
  const answerLabel = labels[values.indexOf(answerValue)];

  const options = shuffle(rng, labels);
  const answerIndex = options.indexOf(answerLabel);

  return {
    prompt: rule === 'greater' ? '¿Cuál es el mayor?' : '¿Cuál es el menor?',
    rule,
    values,
    labels,
    options,
    answerIndex,
    answerValue,
  };
}
