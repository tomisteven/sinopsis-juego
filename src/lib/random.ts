export type Rng = () => number;

/** Generador pseudoaleatorio determinista (Mulberry32). */
export function mulberry32(seed: number): Rng {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash FNV-1a de 32 bits para semillas estables a partir de texto. */
export function hashString(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Entero aleatorio inclusivo en [min, max]. */
export function randInt(rng: Rng, min: number, max: number): number {
  if (max < min) return min;
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

export function sampleUnique<T>(rng: Rng, items: readonly T[], count: number): T[] {
  return shuffle(rng, items).slice(0, Math.max(0, Math.min(count, items.length)));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function uid(prefix = 'run'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Inserta tres distractores únicos y verdes a partir de una respuesta.
 * `candidates` permite sugerir errores típicos (respuesta ± 1, otro valor...).
 */
export function buildDistractors(
  rng: Rng,
  answer: number,
  candidates: readonly number[],
  options: { count?: number; min?: number; max?: number; integer?: boolean } = {},
): number[] {
  const { count = 3, min = 0, max = answer + 20, integer = true } = options;
  const chosen = new Set<number>();
  const normalize = (value: number) => (integer ? Math.round(value) : Number(value.toFixed(2)));
  const isValid = (value: number) =>
    Number.isFinite(value) && value >= min && value <= max && value !== answer && !chosen.has(value);

  for (const candidate of candidates) {
    if (chosen.size >= count) break;
    const value = normalize(candidate);
    if (isValid(value)) chosen.add(value);
  }

  let attempts = 0;
  while (chosen.size < count && attempts < 300) {
    attempts += 1;
    const magnitude = Math.max(2, Math.round(Math.abs(answer) * 0.15));
    const spread = attempts < 80 ? 8 : Math.max(20, magnitude * 4);
    const value = normalize(answer + randInt(rng, -spread, spread));
    if (isValid(value)) chosen.add(value);
  }

  // Último recurso: desplazamientos consecutivos para garantizar siempre `count` opciones.
  let offset = 1;
  while (chosen.size < count) {
    const candidate = answer + offset;
    if (isValid(candidate)) chosen.add(candidate);
    offset = offset > 0 ? -offset : -offset + 1;
    if (offset > 5000) break;
  }

  return [...chosen];
}

/** Mezcla la respuesta correcta con sus distractores y devuelve el índice correcto. */
export function buildOptions(
  rng: Rng,
  answer: number | string,
  distractors: readonly (number | string)[],
): { options: string[]; answerIndex: number } {
  const items = [answer, ...distractors].map((item) => String(item));
  const shuffled = shuffle(rng, items);
  return { options: shuffled, answerIndex: shuffled.indexOf(String(answer)) };
}
