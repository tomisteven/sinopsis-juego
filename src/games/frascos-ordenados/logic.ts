import { clamp, mulberry32, type Rng } from '../../lib/random';

export interface FrascosConfig {
  colors: number;
  capacity: 4 | 5;
  emptyJars: number;
  scrambleMoves: number;
  maxMoves: number;
  seed: number;
}

export interface FrascosPuzzle {
  jars: number[][];
  /** Movimientos [origen, destino] que resuelven el frasco en orden. */
  solution: [number, number][];
}

export function cloneJars(jars: readonly (readonly number[])[]): number[][] {
  return jars.map((jar) => [...jar]);
}

/** Un frasco está listo cuando está lleno y todas sus fichas son del mismo color. */
export function isJarReady(jar: readonly number[], capacity: number): boolean {
  return jar.length === capacity && jar.every((color) => color === jar[0]);
}

export function isSolved(jars: readonly (readonly number[])[], capacity: number): boolean {
  return jars.every((jar) => jar.length === 0 || isJarReady(jar, capacity));
}

export function countReadyJars(jars: readonly (readonly number[])[], capacity: number): number {
  return jars.filter((jar) => isJarReady(jar, capacity)).length;
}

/** Se puede mover la ficha superior a cualquier otro frasco que tenga lugar. */
export function canMoveTop(
  jars: readonly (readonly number[])[],
  from: number,
  to: number,
  capacity: number,
): boolean {
  if (from === to) return false;
  if (from < 0 || to < 0 || from >= jars.length || to >= jars.length) return false;
  if (jars[from].length === 0) return false;
  return jars[to].length < capacity;
}

/** Mueve la ficha superior de un frasco a otro. Si el movimiento no es válido, no cambia nada. */
export function pourTop(
  jars: readonly (readonly number[])[],
  from: number,
  to: number,
  capacity: number,
): number[][] {
  const next = cloneJars(jars);
  if (!canMoveTop(next, from, to, capacity)) return next;
  const color = next[from].pop() as number;
  next[to].push(color);
  return next;
}

export function mixedJarCount(jars: readonly (readonly number[])[]): number {
  return jars.filter(
    (jar) => jar.length > 0 && !jar.every((color) => color === jar[0]),
  ).length;
}

/**
 * Genera un puzzle reproducible: parte de los frascos resueltos y desordena con
 * movimientos de una ficha. La secuencia inversa siempre resuelve el puzzle.
 */
export function createFrascosPuzzle(
  config: Pick<FrascosConfig, 'colors' | 'capacity' | 'emptyJars' | 'scrambleMoves' | 'seed'>,
  rng: Rng = mulberry32(config.seed),
): FrascosPuzzle {
  const totalJars = config.colors + config.emptyJars;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const jars: number[][] = [];
    for (let color = 0; color < config.colors; color += 1) {
      jars.push(new Array<number>(config.capacity).fill(color));
    }
    for (let index = 0; index < config.emptyJars; index += 1) jars.push([]);

    const scramble: [number, number][] = [];
    for (let step = 0; step < config.scrambleMoves; step += 1) {
      const sources: number[] = [];
      for (let i = 0; i < totalJars; i += 1) if (jars[i].length > 0) sources.push(i);
      const from = sources[Math.floor(rng() * sources.length)];
      const targets: number[] = [];
      for (let i = 0; i < totalJars; i += 1) {
        if (i !== from && jars[i].length < config.capacity) targets.push(i);
      }
      if (targets.length === 0) break;
      const to = targets[Math.floor(rng() * targets.length)];
      const color = jars[from].pop() as number;
      jars[to].push(color);
      scramble.push([from, to]);
    }

    if (
      scramble.length === config.scrambleMoves &&
      !isSolved(jars, config.capacity) &&
      mixedJarCount(jars) >= Math.min(2, config.colors - 1)
    ) {
      const solution = [...scramble].reverse().map(([from, to]) => [to, from] as [number, number]);
      return { jars, solution };
    }
  }

  // Respaldo: tres movimientos con un frasco vacío que garantizan una mezcla soluble.
  const fallbackJars: number[][] = [];
  for (let color = 0; color < config.colors; color += 1) {
    fallbackJars.push(new Array<number>(config.capacity).fill(color));
  }
  for (let index = 0; index < config.emptyJars; index += 1) fallbackJars.push([]);
  const emptyIndex = config.colors;
  const fallbackScramble: [number, number][] = [
    [0, emptyIndex],
    [1, 0],
    [emptyIndex, 1],
  ];
  for (const [from, to] of fallbackScramble) {
    const color = fallbackJars[from].pop() as number;
    fallbackJars[to].push(color);
  }
  const fallbackSolution = [...fallbackScramble]
    .reverse()
    .map(([from, to]) => [to, from] as [number, number]);
  return { jars: fallbackJars, solution: fallbackSolution };
}

/** Aplica una solución de movimientos y devuelve el resultado. */
export function applySolution(
  jars: readonly (readonly number[])[],
  capacity: number,
  solution: readonly [number, number][],
): number[][] {
  let current = cloneJars(jars);
  for (const [from, to] of solution) current = pourTop(current, from, to, capacity);
  return current;
}

/**
 * Puntuación 0-1000: 500 base por ordenar todo + hasta 500 por resolverlo sin pasarse del par.
 */
export function scoreFrascos(params: {
  won: boolean;
  moves: number;
  parMoves: number;
  maxMoves: number;
  solvedJars: number;
  colors: number;
}): number {
  const { won, moves, parMoves, maxMoves, solvedJars, colors } = params;
  if (won) {
    const span = Math.max(1, maxMoves - parMoves);
    const efficiency = clamp((maxMoves - moves) / span, 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * (solvedJars / Math.max(1, colors)), 0, 449));
}
