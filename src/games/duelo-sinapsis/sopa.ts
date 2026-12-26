import { shuffle, type Rng } from '../../lib/random';
import type { DuelDifficulty } from './logic';

export interface SopaLevelConfig {
  rows: number;
  cols: number;
  wordCount: number;
  /** Tiempo para encontrar cada palabra del tablero en la modalidad por palabra (ms). */
  timePerWordMs: number;
  /** Tiempo total para encontrar todas las palabras en la modalidad tiempo completo (ms). */
  timeTotalMs: number;
  minLen: number;
  maxLen: number;
  /** Diagonal ↘ permitida. */
  diagonals: boolean;
  /** Diagonal ↗ permitida. */
  upDiagonals: boolean;
  /** Palabras al revés (direcciones invertidas). */
  reverse: boolean;
}

export const SOPA_LEVELS: Record<DuelDifficulty, SopaLevelConfig> = {
  facil: {
    rows: 12,
    cols: 12,
    wordCount: 8,
    timePerWordMs: 30_000,
    timeTotalMs: 150_000,
    minLen: 4,
    maxLen: 6,
    diagonals: true,
    upDiagonals: false,
    reverse: false,
  },
  normal: {
    rows: 14,
    cols: 14,
    wordCount: 10,
    timePerWordMs: 26_000,
    timeTotalMs: 165_000,
    minLen: 4,
    maxLen: 7,
    diagonals: true,
    upDiagonals: true,
    reverse: false,
  },
  dificil: {
    rows: 16,
    cols: 16,
    wordCount: 12,
    timePerWordMs: 22_000,
    timeTotalMs: 180_000,
    minLen: 5,
    maxLen: 8,
    diagonals: true,
    upDiagonals: true,
    reverse: true,
  },
  maestro: {
    rows: 18,
    cols: 18,
    wordCount: 14,
    timePerWordMs: 19_000,
    timeTotalMs: 195_000,
    minLen: 5,
    maxLen: 9,
    diagonals: true,
    upDiagonals: true,
    reverse: true,
  },
};

import { SOPA_WORD_BANK } from '../sopa-letras/words';
export { SOPA_WORD_BANK };

const FILL_LETTERS = 'AAAAAAEEEEEEIIIIIOOOOOUUUSSRRRNNLLCCTTDDPPMMBBGGVYQZFXJÑ';

export interface SopaWord {
  id: number;
  word: string;
}

export interface SopaPlacement {
  wordId: number;
  /** Índices (fila * columnas + columna) en el orden de las letras de la palabra. */
  cells: number[];
}

export interface SopaPuzzle {
  rows: number;
  cols: number;
  /** Letras del tablero en fila (largo rows * cols). */
  grid: string;
  words: SopaWord[];
  placements: SopaPlacement[];
  timePerWordMs: number;
  timeTotalMs: number;
}

type Direction = [number, number];

function directionsFor(config: SopaLevelConfig): Direction[] {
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
): { rows: number; cols: number; grid: string; words: SopaWord[]; placements: SopaPlacement[] } | null {
  const cells = new Map<string, string>();
  const words: SopaWord[] = [];
  const placements: SopaPlacement[] = [];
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

    // Preferir cruces con palabras ya colocadas para que la sopa quede más entretenida.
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
    words.push({ id: wordId, word });
    placements.push({ wordId, cells: wordCells });
  }

  if (words.length < config.wordCount) return null;

  let grid = '';
  for (let row = 0; row < config.rows; row += 1) {
    for (let col = 0; col < config.cols; col += 1) {
      const letter = cells.get(cellKey(row, col));
      grid += letter ?? FILL_LETTERS[Math.floor(rng() * FILL_LETTERS.length)];
    }
  }
  return { rows: config.rows, cols: config.cols, grid, words, placements };
}

/**
 * Genera una sopa de letras para el duelo: elige palabras del banco (sin repetir las ya usadas
 * en la partida), las coloca en las direcciones permitidas y rellena el resto con letras.
 */
export function generateSopaPuzzle(
  difficulty: DuelDifficulty,
  usedWords: ReadonlySet<string>,
  rng: Rng = Math.random,
): SopaPuzzle {
  const config = SOPA_LEVELS[difficulty];
  const candidates = SOPA_WORD_BANK.filter(
    (word) =>
      !usedWords.has(word) &&
      word.length >= config.minLen &&
      word.length <= config.maxLen &&
      word.length <= config.rows &&
      word.length <= config.cols,
  );
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const pool = shuffle(rng, candidates);
    const built = buildOnce(config, pool, rng);
    if (built) {
      return { ...built, timePerWordMs: config.timePerWordMs, timeTotalMs: config.timeTotalMs };
    }
  }
  // Respaldo: sin filtrar palabras ya usadas (no debería ocurrir con el banco actual).
  const fallbackPool = shuffle(
    rng,
    SOPA_WORD_BANK.filter(
      (word) => word.length >= config.minLen && word.length <= config.maxLen,
    ),
  );
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const built = buildOnce(config, fallbackPool, rng);
    if (built) {
      return { ...built, timePerWordMs: config.timePerWordMs, timeTotalMs: config.timeTotalMs };
    }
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

function sameCells(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((value, index) => value === sortedB[index]);
}

/**
 * Devuelve el id de la palabra que ocupa exactamente la línea elegida (en cualquier sentido),
 * o null si la selección no coincide con ninguna palabra del tablero.
 */
export function findWordForSelection(
  puzzle: Pick<SopaPuzzle, 'rows' | 'cols' | 'placements'>,
  start: number,
  end: number,
): number | null {
  const line = lineBetween(start, end, puzzle.rows, puzzle.cols);
  if (!line || line.length < 2) return null;
  for (const placement of puzzle.placements) {
    if (sameCells(line, placement.cells)) return placement.wordId;
  }
  return null;
}
