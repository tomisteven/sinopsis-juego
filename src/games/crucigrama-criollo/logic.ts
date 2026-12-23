import { clamp } from '../../lib/random';

export type CruciDirection = 'across' | 'down';

export interface CruciEntry {
  number: number;
  row: number;
  col: number;
  dir: CruciDirection;
  answer: string;
  clue: string;
}

export interface CruciConfig {
  /** Filas del tablero: letras en mayúscula (incluida Ñ) y '#' para las casillas bloqueadas. */
  rows: string[];
  entries: CruciEntry[];
  /** Índices (row * cols + col) de las casillas que ya vienen reveladas. */
  givens: number[];
  /** Tiempo de referencia para el bonus de velocidad. */
  parTimeMs: number;
}

export interface CruciCell {
  index: number;
  row: number;
  col: number;
  block: boolean;
  letter: string;
  given: boolean;
  number: number | null;
  acrossEntry: number | null;
  downEntry: number | null;
}

export interface CruciBoard {
  rows: number;
  cols: number;
  cells: CruciCell[];
  entries: CruciEntry[];
  entryCells: number[][];
  editableCells: number[];
  acrossEntries: number[];
  downEntries: number[];
}

export interface CruciLetters {
  letters: string[];
  revealed: boolean[];
}

export const HINT_PENALTY = 55;
export const ERROR_PENALTY = 25;

/** Convierte una letra escrita (con o sin tilde) a la letra del tablero. */
export function normalizeLetter(raw: string): string | null {
  if (!raw) return null;
  const first = raw[0];
  if (first === 'ñ' || first === 'Ñ') return 'Ñ';
  const base = first
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  return /^[A-Z]$/.test(base) ? base : null;
}

/** Construye el tablero y todas las relaciones casilla-palabra a partir de la configuración. */
export function buildBoard(config: CruciConfig): CruciBoard {
  const rows = config.rows.length;
  const cols = Math.max(...config.rows.map((row) => row.length));
  const givenSet = new Set(config.givens);
  const cells: CruciCell[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;
      const char = config.rows[row][col] ?? '#';
      const block = char === '#';
      cells.push({
        index,
        row,
        col,
        block,
        letter: block ? '' : char,
        given: !block && givenSet.has(index),
        number: null,
        acrossEntry: null,
        downEntry: null,
      });
    }
  }

  const entryCells: number[][] = [];
  const acrossEntries: number[] = [];
  const downEntries: number[] = [];

  config.entries.forEach((entry, entryIndex) => {
    const indices: number[] = [];
    for (let i = 0; i < entry.answer.length; i += 1) {
      const row = entry.row + (entry.dir === 'down' ? i : 0);
      const col = entry.col + (entry.dir === 'across' ? i : 0);
      if (row < 0 || row >= rows || col < 0 || col >= cols) {
        throw new Error(`La palabra ${entry.answer} se sale del tablero`);
      }
      const index = row * cols + col;
      indices.push(index);
      const cell = cells[index];
      if (cell.block) throw new Error(`La palabra ${entry.answer} pisa una casilla bloqueada`);
      if (entry.dir === 'across') cell.acrossEntry = entryIndex;
      else cell.downEntry = entryIndex;
    }
    entryCells.push(indices);
    const startCell = cells[indices[0]];
    if (startCell.number === null) startCell.number = entry.number;
    if (entry.dir === 'across') acrossEntries.push(entryIndex);
    else downEntries.push(entryIndex);
  });

  const editableCells = cells.filter((cell) => !cell.block && !cell.given).map((cell) => cell.index);

  return {
    rows,
    cols,
    cells,
    entries: config.entries,
    entryCells,
    editableCells,
    acrossEntries,
    downEntries,
  };
}

/** Letras iniciales: las casillas reveladas ya traen su letra y las demás quedan vacías. */
export function createInitialLetters(board: CruciBoard): CruciLetters {
  return {
    letters: board.cells.map((cell) => (cell.given ? cell.letter : '')),
    revealed: board.cells.map((cell) => cell.given),
  };
}

export function isEditableCell(
  board: CruciBoard,
  revealed: readonly boolean[],
  index: number,
): boolean {
  const cell = board.cells[index];
  return Boolean(cell && !cell.block && !revealed[index]);
}

export function firstEditableInEntry(
  board: CruciBoard,
  revealed: readonly boolean[],
  entryIndex: number,
): number {
  if (entryIndex < 0) return -1;
  for (const index of board.entryCells[entryIndex] ?? []) {
    if (isEditableCell(board, revealed, index)) return index;
  }
  return -1;
}

/** Primera casilla editable y vacía de una palabra (o -1 si ya está completa). */
export function firstEmptyInEntry(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  entryIndex: number,
): number {
  return nextEmptyInEntry(board, letters, revealed, entryIndex, -1);
}

/** Siguiente casilla editable y vacía dentro de una palabra, dando la vuelta. */
export function nextEmptyInEntry(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  entryIndex: number,
  fromIndex: number,
): number {
  const cells = board.entryCells[entryIndex];
  if (!cells) return -1;
  const position = cells.indexOf(fromIndex);
  for (let step = 1; step <= cells.length; step += 1) {
    const index = cells[(position + step + cells.length) % cells.length];
    if (isEditableCell(board, revealed, index) && letters[index] === '') return index;
  }
  return -1;
}

export function entryHasEmptyCell(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  entryIndex: number,
): boolean {
  return firstEmptyInEntry(board, letters, revealed, entryIndex) !== -1;
}

/** Palabra que se está resolviendo en una casilla y dirección, con cambio a la otra si hace falta. */
export function activeEntryFor(board: CruciBoard, cellIndex: number, direction: CruciDirection): number {
  const cell = board.cells[cellIndex];
  if (!cell || cell.block) return -1;
  if (direction === 'across') return cell.acrossEntry ?? cell.downEntry ?? -1;
  return cell.downEntry ?? cell.acrossEntry ?? -1;
}

/** Casilla editable más cercana de una palabra: prioriza la primera vacía. */
export function preferredCellInEntry(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  entryIndex: number,
): number {
  const empty = firstEmptyInEntry(board, letters, revealed, entryIndex);
  if (empty !== -1) return empty;
  return firstEditableInEntry(board, revealed, entryIndex);
}

/** Busca la próxima palabra (en orden de pistas) que todavía tenga casillas vacías. */
export function nextEntryWithEmpty(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  currentEntry: number,
  step = 1,
): number {
  const total = board.entries.length;
  if (total === 0) return -1;
  const start = currentEntry < 0 ? (step > 0 ? -1 : 0) : currentEntry;
  for (let offset = 1; offset <= total; offset += 1) {
    const entryIndex = (start + offset * step + total * 4) % total;
    if (entryHasEmptyCell(board, letters, revealed, entryIndex)) return entryIndex;
  }
  return -1;
}

/** Próxima casilla editable al desplazarse en línea recta (salta casillas reveladas). */
export function moveInDirection(
  board: CruciBoard,
  revealed: readonly boolean[],
  fromIndex: number,
  rowStep: number,
  colStep: number,
): number {
  const cell = board.cells[fromIndex];
  if (!cell) return fromIndex;
  const limit = Math.max(board.rows, board.cols);
  for (let step = 1; step <= limit; step += 1) {
    const row = cell.row + rowStep * step;
    const col = cell.col + colStep * step;
    if (row < 0 || row >= board.rows || col < 0 || col >= board.cols) break;
    const index = row * board.cols + col;
    if (board.cells[index].block) break;
    if (isEditableCell(board, revealed, index)) return index;
  }
  return fromIndex;
}

/** Casilla editable anterior dentro de una palabra (para Retroceso). */
export function previousEditableInEntry(
  board: CruciBoard,
  revealed: readonly boolean[],
  entryIndex: number,
  fromIndex: number,
): number {
  const cells = board.entryCells[entryIndex];
  if (!cells) return -1;
  const position = cells.indexOf(fromIndex);
  for (let i = (position === -1 ? cells.length : position) - 1; i >= 0; i -= 1) {
    if (isEditableCell(board, revealed, cells[i])) return cells[i];
  }
  return -1;
}

export function countFilledCells(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
): number {
  let filled = 0;
  for (const index of board.editableCells) {
    if (!revealed[index] && letters[index] !== '') filled += 1;
  }
  return filled;
}

export function countEmptyCells(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
): number {
  let empty = 0;
  for (const index of board.editableCells) {
    if (!revealed[index] && letters[index] === '') empty += 1;
  }
  return empty;
}

export function isPuzzleFilled(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
): boolean {
  return countEmptyCells(board, letters, revealed) === 0;
}

/** Todas las casillas del tablero (incluidas las reveladas) coinciden con la solución. */
export function isPuzzleSolved(board: CruciBoard, letters: readonly string[]): boolean {
  for (const cell of board.cells) {
    if (cell.block) continue;
    if (letters[cell.index] !== cell.letter) return false;
  }
  return true;
}

/** Casillas editables con una letra incorrecta (las vacías no cuentan). */
export function wrongCells(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
): number[] {
  const wrong: number[] = [];
  for (const index of board.editableCells) {
    if (revealed[index]) continue;
    const value = letters[index];
    if (value !== '' && value !== board.cells[index].letter) wrong.push(index);
  }
  return wrong;
}

/**
 * Elige la casilla que revela una pista: primero la casilla activa si está vacía o mal,
 * después otra casilla pendiente de la misma palabra y, por último, cualquiera del tablero.
 */
export function pickHintCell(
  board: CruciBoard,
  letters: readonly string[],
  revealed: readonly boolean[],
  preferredCell: number,
  entryIndex: number,
): number {
  const needsHelp = (index: number) =>
    isEditableCell(board, revealed, index) && letters[index] !== board.cells[index].letter;

  if (preferredCell >= 0 && needsHelp(preferredCell)) return preferredCell;

  if (entryIndex >= 0) {
    for (const index of board.entryCells[entryIndex] ?? []) {
      if (needsHelp(index) && letters[index] === '') return index;
    }
    for (const index of board.entryCells[entryIndex] ?? []) {
      if (needsHelp(index)) return index;
    }
  }

  for (const index of board.editableCells) {
    if (needsHelp(index) && letters[index] === '') return index;
  }
  for (const index of board.editableCells) {
    if (needsHelp(index)) return index;
  }
  return -1;
}

export interface CruciScoreInput {
  elapsedMs: number;
  parTimeMs: number;
  hintsUsed: number;
  errors: number;
}

/**
 * Puntuación sobre 1000: base 700 + hasta 300 por velocidad (según parTimeMs),
 * menos 55 por cada pista y 25 por cada comprobación con fallos. Mínimo 100.
 */
export function scoreCruci({ elapsedMs, parTimeMs, hintsUsed, errors }: CruciScoreInput): number {
  const par = Math.max(1, parTimeMs);
  const timeRatio = clamp(1 - Math.max(0, elapsedMs) / par, 0, 1);
  const raw =
    700 +
    Math.round(300 * timeRatio) -
    Math.max(0, Math.round(hintsUsed)) * HINT_PENALTY -
    Math.max(0, Math.round(errors)) * ERROR_PENALTY;
  return clamp(Math.round(raw), 100, 1000);
}
