import { clamp } from '../../lib/random';

export interface NonogramConfig {
  size: 5 | 6 | 8 | 10;
  /** Filas del dibujo oculto: '1' relleno, '0' vacío. */
  pattern: string[];
  parTimeMs: number;
}

export interface NonogramClues {
  rows: number[][];
  cols: number[][];
}

export interface NonogramData {
  grid: number[];
  clues: NonogramClues;
  config: NonogramConfig;
}

/** Convierte el patrón de texto en una rejilla plana de 0/1. */
export function patternToGrid(pattern: readonly string[], size: number): number[] {
  const grid: number[] = [];
  for (let row = 0; row < size; row += 1) {
    const line = pattern[row] ?? '';
    for (let col = 0; col < size; col += 1) {
      grid.push(line[col] === '1' ? 1 : 0);
    }
  }
  return grid;
}

/** Longitudes de las rachas de celdas rellenas. Una línea vacía devuelve []. */
export function runLengths(line: readonly number[]): number[] {
  const runs: number[] = [];
  let current = 0;
  for (const value of line) {
    if (value === 1) {
      current += 1;
    } else if (current > 0) {
      runs.push(current);
      current = 0;
    }
  }
  if (current > 0) runs.push(current);
  return runs;
}

/** Pistas para mostrar en pantalla: una línea vacía se muestra como [0]. */
export function displayClues(clues: readonly number[]): number[] {
  return clues.length > 0 ? [...clues] : [0];
}

export function getCluesFromGrid(grid: readonly number[], size: number): NonogramClues {
  const rows: number[][] = [];
  const cols: number[][] = [];
  for (let row = 0; row < size; row += 1) {
    rows.push(runLengths(grid.slice(row * size, row * size + size)));
  }
  for (let col = 0; col < size; col += 1) {
    const column: number[] = [];
    for (let row = 0; row < size; row += 1) column.push(grid[row * size + col]);
    cols.push(runLengths(column));
  }
  return { rows, cols };
}

function arraysEqual(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function lineMatchesClues(line: readonly number[], clues: readonly number[]): boolean {
  return arraysEqual(runLengths(line), clues);
}

export interface BoardCheck {
  rowOk: boolean[];
  colOk: boolean[];
  allDecided: boolean;
  solved: boolean;
}

/** Comprueba el estado del tablero (0 = sin decidir, 1 = relleno, 2 = X). */
export function checkBoard(
  cells: readonly number[],
  size: number,
  clues: NonogramClues,
): BoardCheck {
  const filled = cells.map((value) => (value === 1 ? 1 : 0));
  const rowOk = clues.rows.map((clue, row) =>
    lineMatchesClues(filled.slice(row * size, row * size + size), clue),
  );
  const colOk = clues.cols.map((clue, col) => {
    const column: number[] = [];
    for (let row = 0; row < size; row += 1) column.push(filled[row * size + col]);
    return lineMatchesClues(column, clue);
  });
  const allDecided = cells.every((value) => value !== 0);
  return {
    rowOk,
    colOk,
    allDecided,
    solved: allDecided && rowOk.every(Boolean) && colOk.every(Boolean),
  };
}

const dataCache = new WeakMap<NonogramConfig, NonogramData>();

/** Datos (rejilla y pistas) memoizados por configuración de nivel. */
export function getNonogramData(config: NonogramConfig): NonogramData {
  const cached = dataCache.get(config);
  if (cached) return cached;
  const grid = patternToGrid(config.pattern, config.size);
  const data: NonogramData = { grid, clues: getCluesFromGrid(grid, config.size), config };
  dataCache.set(config, data);
  return data;
}

/* --------------------------------------------------------------------------
   Utilidades de resolución (usadas en tests para garantizar solución única)
   -------------------------------------------------------------------------- */

/** Todas las líneas binarias de longitud `size` que cumplen las pistas. */
export function generateLinePatterns(clues: readonly number[], size: number): number[][] {
  const runs = clues.filter((value) => value > 0);
  const patterns: number[][] = [];
  const line = new Array<number>(size).fill(0);

  if (runs.length === 0) return [[...line]];

  const build = (clueIndex: number, minStart: number) => {
    if (clueIndex === runs.length) {
      patterns.push([...line]);
      return;
    }
    const run = runs[clueIndex];
    let tail = 0;
    for (let index = clueIndex + 1; index < runs.length; index += 1) tail += runs[index] + 1;
    const maxStart = size - run - tail;
    for (let start = minStart; start <= maxStart; start += 1) {
      for (let offset = 0; offset < run; offset += 1) line[start + offset] = 1;
      build(clueIndex + 1, start + run + 1);
      for (let offset = 0; offset < run; offset += 1) line[start + offset] = 0;
    }
  };

  build(0, 0);
  return patterns;
}

/** ¿Se puede completar una columna cuyo prefijo ya está decidido? */
export function columnCanComplete(
  prefix: readonly number[],
  clues: readonly number[],
  size: number,
): boolean {
  const runs = clues.filter((value) => value > 0);
  const memo = new Map<string, boolean>();

  const rec = (position: number, clueIndex: number, runLength: number): boolean => {
    if (position === size) {
      if (runLength > 0) return clueIndex === runs.length - 1 && runs[clueIndex] === runLength;
      return clueIndex === runs.length;
    }
    const forced = position < prefix.length ? prefix[position] : -1;
    const cacheable = position >= prefix.length;
    const key = `${position}|${clueIndex}|${runLength}`;
    if (cacheable) {
      const cached = memo.get(key);
      if (cached !== undefined) return cached;
    }

    let ok = false;
    if (forced !== 1) {
      if (runLength > 0) {
        if (clueIndex < runs.length && runs[clueIndex] === runLength) {
          ok = rec(position + 1, clueIndex + 1, 0);
        }
      } else {
        ok = rec(position + 1, clueIndex, 0);
      }
    }
    if (!ok && forced !== 0) {
      if (clueIndex < runs.length && runLength + 1 <= runs[clueIndex]) {
        ok = rec(position + 1, clueIndex, runLength + 1);
      }
    }
    if (cacheable) memo.set(key, ok);
    return ok;
  };

  return rec(0, 0, 0);
}

/** Cuenta soluciones (hasta `limit`) de un nonograma y devuelve la primera. */
export function solveNonogram(
  clues: NonogramClues,
  size: number,
  limit = 2,
): { count: number; firstSolution: number[] | null } {
  const rowPatterns = clues.rows.map((clue) => generateLinePatterns(clue, size));
  if (rowPatterns.some((patterns) => patterns.length === 0)) {
    return { count: 0, firstSolution: null };
  }

  const columnPrefixes: number[][] = Array.from({ length: size }, () => []);
  const chosenRows: number[][] = [];
  let count = 0;
  let firstSolution: number[] | null = null;

  const dfs = (row: number) => {
    if (count >= limit) return;
    if (row === size) {
      count += 1;
      if (!firstSolution) firstSolution = chosenRows.flat();
      return;
    }
    for (const pattern of rowPatterns[row]) {
      let feasible = true;
      for (let col = 0; col < size; col += 1) {
        columnPrefixes[col].push(pattern[col]);
      }
      for (let col = 0; col < size; col += 1) {
        if (!columnCanComplete(columnPrefixes[col], clues.cols[col], size)) {
          feasible = false;
          break;
        }
      }
      if (feasible) {
        chosenRows.push(pattern);
        dfs(row + 1);
        chosenRows.pop();
      }
      for (let col = 0; col < size; col += 1) columnPrefixes[col].pop();
      if (count >= limit) return;
    }
  };

  dfs(0);
  return { count, firstSolution };
}

/**
 * Puntuación al resolver el nonograma:
 * 500 base + bonificación por velocidad (hasta 500) − 40 por comprobación fallida.
 */
export function scoreNonogram(params: {
  elapsedMs: number;
  parTimeMs: number;
  mistakes: number;
}): number {
  const { elapsedMs, parTimeMs, mistakes } = params;
  const speed = parTimeMs / Math.max(1, elapsedMs);
  const timeBonus = 350 * clamp(speed, 0, 1) + 150 * clamp(speed - 1, 0, 1);
  return clamp(Math.round(500 + timeBonus - mistakes * 40), 0, 1000);
}
