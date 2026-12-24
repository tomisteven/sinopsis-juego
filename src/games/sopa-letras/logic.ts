import type { Rng } from '../../lib/random';
import { clamp, shuffle } from '../../lib/random';
import { SOPA_WORD_BANK } from './words';

export interface SopaLevelConfig {
  rows: number;
  cols: number;
  wordCount: number;
  timeLimitMs: number;
  minLen: number;
  maxLen: number;
  diagonals: boolean;
  upDiagonals: boolean;
  reverse: boolean;
}

export interface SopaWord {
  id: number;
  word: string;
  /** Índices (fila * columnas + columna) en el orden de las letras de la palabra. */
  cells: number[];
}

export interface SopaPuzzle {
  rows: number;
  cols: number;
  grid: string;
  words: SopaWord[];
  timeLimitMs: number;
}

type Direction = [number, number];

const FILL_LETTERS = 'AAAAAAEEEEEEIIIIIOOOOOUUUSSRRRNNLLCCTTDDPPMMBBGGVYQZFXJÑ';

function directionsFor(config: Pick<SopaLevelConfig, 'diagonals' | 'upDiagonals' | 'reverse'>): Direction[] {
  const dirs: Direction[] = [
    [0, 1],
    [1, 0],
  ];
  if (config.diagonals) dirs.push([1, 1]);
  if (config.upDiagonals) dirs.push([-1, 1]);
  if (config.reverse) {
    const extra: Direction[] = [
      [0, -1],
      [-1, 0],
    ];
    if (config.diagonals) extra.push([-1, -1]);
    if (config.upDiagonals) extra.push([1, -1]);
    dirs.push(...extra);
  }
  return dirs;
}

const cellKey = (row: number, col: number) => `${row},${col}`;

interface PlacementOption {
  row: number;
  col: number;
  dr: number;
  dc: number;
  overlaps: number;
}

function buildOnce(
  config: SopaLevelConfig,
  pool: readonly string[],
  rng: Rng,
): { rows: number; cols: number; grid: string; words: SopaWord[] } | null {
  const cells = new Map<string, string>();
  const words: SopaWord[] = [];
  const dirs = directionsFor(config);

  for (const word of pool) {
    if (words.length >= config.wordCount) break;
    if (word.length < config.minLen || word.length > config.maxLen) continue;
    if (word.length > config.rows || word.length > config.cols) continue;

    const options: PlacementOption[] = [];
    for (const [dr, dc] of dirs) {
      for (let row = 0; row < config.rows; row += 1) {
        for (let col = 0; col < config.cols; col += 1) {
          const endRow = row + dr * (word.length - 1);
          const endCol = col + dc * (word.length - 1);
          if (endRow < 0 || endRow >= config.rows || endCol < 0 || endCol >= config.cols) continue;
          let fits = true;
          let overlaps = 0;
          for (let i = 0; i < word.length; i += 1) {
            const existing = cells.get(cellKey(row + dr * i, col + dc * i));
            if (existing !== undefined) {
              if (existing !== word[i]) {
                fits = false;
                break;
              }
              overlaps += 1;
            }
          }
          if (fits) options.push({ row, col, dr, dc, overlaps });
        }
      }
    }
    if (options.length === 0) continue;
    const withCross = options.filter((option) => option.overlaps > 0);
    const chosenPool = withCross.length > 0 && rng() < 0.75 ? withCross : options;
    const chosen = chosenPool[Math.floor(rng() * chosenPool.length)];
    const wordId = words.length;
    const wordCells: number[] = [];
    for (let i = 0; i < word.length; i += 1) {
      const row = chosen.row + chosen.dr * i;
      const col = chosen.col + chosen.dc * i;
      cells.set(cellKey(row, col), word[i]);
      wordCells.push(row * config.cols + col);
    }
    words.push({ id: wordId, word, cells: wordCells });
  }

  if (words.length < config.wordCount) return null;

  let grid = '';
  for (let row = 0; row < config.rows; row += 1) {
    for (let col = 0; col < config.cols; col += 1) {
      const letter = cells.get(cellKey(row, col));
      grid += letter ?? FILL_LETTERS[Math.floor(rng() * FILL_LETTERS.length)];
    }
  }
  return { rows: config.rows, cols: config.cols, grid, words };
}

/** Genera una sopa de letras para el nivel indicado, sin repetir palabras ya usadas. */
export function generateSopaPuzzle(
  config: SopaLevelConfig,
  usedWords: ReadonlySet<string> = new Set(),
  rng: Rng = Math.random,
): SopaPuzzle {
  const candidates = SOPA_WORD_BANK.filter(
    (word) =>
      !usedWords.has(word) &&
      word.length >= config.minLen &&
      word.length <= config.maxLen &&
      word.length <= config.rows &&
      word.length <= config.cols,
  );
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const built = buildOnce(config, shuffle(rng, candidates), rng);
    if (built) return { ...built, timeLimitMs: config.timeLimitMs };
  }
  const fallback = SOPA_WORD_BANK.filter(
    (word) => word.length >= config.minLen && word.length <= config.maxLen,
  );
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const built = buildOnce(config, shuffle(rng, fallback), rng);
    if (built) return { ...built, timeLimitMs: config.timeLimitMs };
  }
  throw new Error('No se pudo generar la sopa de letras');
}

/** Casillas de la línea recta entre dos extremos (horizontal, vertical o diagonal). */
export function lineBetween(
  start: number,
  end: number,
  rows: number,
  cols: number,
): number[] | null {
  if (start < 0 || end < 0 || start >= rows * cols || end >= rows * cols) return null;
  const startRow = Math.floor(start / cols);
  const startCol = start % cols;
  const endRow = Math.floor(end / cols);
  const endCol = end % cols;
  if (start === end) return [start];
  const dr = endRow - startRow;
  const dc = endCol - startCol;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  const stepRow = Math.sign(dr);
  const stepCol = Math.sign(dc);
  const cells: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    cells.push((startRow + stepRow * i) * cols + (startCol + stepCol * i));
  }
  return cells;
}

/** Devuelve la palabra del tablero que ocupa exactamente esas casillas (en cualquier sentido). */
export function findWordForLine(
  puzzle: Pick<SopaPuzzle, 'words'>,
  cells: readonly number[],
): SopaWord | null {
  if (cells.length < 2) return null;
  const sorted = [...cells].sort((a, b) => a - b);
  for (const word of puzzle.words) {
    if (word.cells.length !== cells.length) continue;
    const target = [...word.cells].sort((a, b) => a - b);
    if (sorted.every((value, index) => value === target[index])) return word;
  }
  return null;
}

/** Puntúa: hasta 600 por palabras encontradas + 400 por tiempo si se encuentran todas. */
export function scoreSopa(params: {
  found: number;
  totalWords: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { found, totalWords, remainingMs, timeLimitMs } = params;
  if (totalWords <= 0) return 0;
  const base = 600 * clamp(found / totalWords, 0, 1);
  const bonus =
    found >= totalWords ? 400 * clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1) : 0;
  return clamp(Math.round(base + bonus), 0, 1000);
}
