import { clamp, mulberry32, randInt, type Rng } from '../../lib/random';

export interface TuberiasConfig {
  size: 4 | 5 | 6 | 7 | 8;
  seed: number;
}

export interface TuberiasPuzzle {
  board: number[];
  solution: number[];
  path: number[];
  startRow: number;
  endRow: number;
  /** Giros mínimos (en sentido horario) para orientar las piezas del camino. */
  parMoves: number;
}

export const PIPE_N = 1;
export const PIPE_E = 2;
export const PIPE_S = 4;
export const PIPE_W = 8;
export const PIPE_ALL = PIPE_N | PIPE_E | PIPE_S | PIPE_W;

const DECOYS = [5, 10, 3, 6, 12, 9, 7, 14, 13, 11, 15];

/** Gira una pieza de tubería 90° en sentido horario. */
export function rotateMask(mask: number, turns = 1): number {
  let result = mask & PIPE_ALL;
  const normalized = ((turns % 4) + 4) % 4;
  for (let step = 0; step < normalized; step += 1) {
    result = ((result << 1) & PIPE_ALL) | ((result >> 3) & 1);
  }
  return result;
}

/** Giros en sentido horario (0-3) necesarios para llevar `from` hasta `target`. */
export function turnsToMatch(from: number, target: number): number {
  for (let turns = 0; turns < 4; turns += 1) {
    if (rotateMask(from, turns) === target) return turns;
  }
  return 4;
}

function directionBit(deltaRow: number, deltaCol: number): number {
  if (deltaRow === -1 && deltaCol === 0) return PIPE_N;
  if (deltaRow === 0 && deltaCol === 1) return PIPE_E;
  if (deltaRow === 1 && deltaCol === 0) return PIPE_S;
  return PIPE_W;
}

/** Crea un camino simple de zigzag que entra por la columna 0 y sale por la última. */
function buildZigzagPath(size: number, rng: Rng): { cells: [number, number][]; startRow: number; endRow: number } {
  const startRow = randInt(rng, 0, size - 1);
  const rows: number[] = [startRow];
  for (let col = 0; col < size - 1; col += 1) rows.push(randInt(rng, 0, size - 1));
  const endRow = randInt(rng, 0, size - 1);
  rows.push(endRow);

  const cells: [number, number][] = [];
  for (let col = 0; col < size; col += 1) {
    const from = rows[col];
    const to = rows[col + 1];
    const step = to >= from ? 1 : -1;
    for (let row = from; ; row += step) {
      cells.push([row, col]);
      if (row === to) break;
    }
  }
  return { cells, startRow, endRow };
}

/**
 * Genera un puzzle reproducible: construye un camino de entrada a salida, lo
 * convierte en piezas de tubería y después gira cada pieza al azar.
 */
export function createTuberiasPuzzle(
  config: TuberiasConfig,
  rng: Rng = mulberry32(config.seed),
): TuberiasPuzzle {
  const { size } = config;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { cells, startRow, endRow } = buildZigzagPath(size, rng);
    const solution = new Array<number>(size * size).fill(0);
    const path: number[] = [];

    for (let index = 0; index < cells.length; index += 1) {
      const [row, col] = cells[index];
      const cellIndex = row * size + col;
      path.push(cellIndex);
      let mask = 0;
      if (index > 0) {
        const [prevRow, prevCol] = cells[index - 1];
        mask |= directionBit(prevRow - row, prevCol - col);
      } else {
        mask |= PIPE_W;
      }
      if (index < cells.length - 1) {
        const [nextRow, nextCol] = cells[index + 1];
        mask |= directionBit(nextRow - row, nextCol - col);
      } else {
        mask |= PIPE_E;
      }
      solution[cellIndex] = mask;
    }

    for (let index = 0; index < size * size; index += 1) {
      if (solution[index] === 0) {
        solution[index] = DECOYS[Math.floor(rng() * DECOYS.length)];
      }
    }

    const board = solution.map((mask) => rotateMask(mask, randInt(rng, 0, 3)));
    // El tablero inicial no debe estar ya resuelto.
    if (computeFlow(board, size, startRow, endRow).solved) {
      board[path[0]] = rotateMask(board[path[0]], 1);
    }
    let parMoves = 0;
    for (const cellIndex of path) {
      parMoves += turnsToMatch(board[cellIndex], solution[cellIndex]);
    }
    if (parMoves === 0) {
      board[path[0]] = rotateMask(board[path[0]], 1);
      parMoves += 1;
    }
    return { board, solution, path, startRow, endRow, parMoves };
  }

  // Respaldo: camino recto por la fila central.
  const row = Math.floor(size / 2);
  const solution = new Array<number>(size * size).fill(5);
  const path: number[] = [];
  for (let col = 0; col < size; col += 1) {
    const index = row * size + col;
    path.push(index);
    solution[index] = (col === 0 ? PIPE_W : PIPE_E) | (col === size - 1 ? PIPE_E : PIPE_E);
    if (col === 0) solution[index] = PIPE_W | PIPE_E;
    else if (col === size - 1) solution[index] = PIPE_W | PIPE_E;
    else solution[index] = PIPE_W | PIPE_E;
  }
  const board = solution.map((mask, index) => rotateMask(mask, path.includes(index) ? 1 : 0));
  const parMoves = path.filter((index) => turnsToMatch(board[index], solution[index]) > 0).length;
  return { board, solution, path, startRow: row, endRow: row, parMoves };
}

export interface PipeFlow {
  cells: number[];
  solved: boolean;
}

/** Calcula las casillas alcanzadas por el agua desde la entrada hasta la salida. */
export function computeFlow(
  board: readonly number[],
  size: number,
  startRow: number,
  endRow: number,
): PipeFlow {
  const startIndex = startRow * size;
  const endIndex = endRow * size + (size - 1);
  if (!(board[startIndex] & PIPE_W)) return { cells: [], solved: false };

  const visited = new Set<number>([startIndex]);
  const queue: number[] = [startIndex];
  const directions: { bit: number; opposite: number; dr: number; dc: number }[] = [
    { bit: PIPE_N, opposite: PIPE_S, dr: -1, dc: 0 },
    { bit: PIPE_E, opposite: PIPE_W, dr: 0, dc: 1 },
    { bit: PIPE_S, opposite: PIPE_N, dr: 1, dc: 0 },
    { bit: PIPE_W, opposite: PIPE_E, dr: 0, dc: -1 },
  ];

  while (queue.length > 0) {
    const current = queue.shift() as number;
    const row = Math.floor(current / size);
    const col = current % size;
    const mask = board[current];
    for (const direction of directions) {
      if (!(mask & direction.bit)) continue;
      const nextRow = row + direction.dr;
      const nextCol = col + direction.dc;
      if (nextRow < 0 || nextRow >= size || nextCol < 0 || nextCol >= size) continue;
      const nextIndex = nextRow * size + nextCol;
      if (visited.has(nextIndex)) continue;
      if (!(board[nextIndex] & direction.opposite)) continue;
      visited.add(nextIndex);
      queue.push(nextIndex);
    }
  }

  const solved = visited.has(endIndex) && Boolean(board[endIndex] & PIPE_E);
  return { cells: [...visited].sort((a, b) => a - b), solved };
}

export function isTuberiasSolved(
  board: readonly number[],
  size: number,
  startRow: number,
  endRow: number,
): boolean {
  return computeFlow(board, size, startRow, endRow).solved;
}

/**
 * Puntuación 0-1000: 500 base por conectar el agua + hasta 500 por eficiencia de giros.
 */
export function scoreTuberias(params: { moves: number; parMoves: number }): number {
  const par = Math.max(1, params.parMoves);
  const extraRatio = clamp(Math.max(0, params.moves - par) / par, 0, 1);
  return Math.round(clamp(1000 - 500 * extraRatio, 500, 1000));
}
