import { clamp, type Rng } from '../../lib/random';

export const REVERSI_EMPTY = 0;
export const REVERSI_PLAYER = 1;
export const REVERSI_CPU = 2;

export interface ReversiConfig {
  size: 4 | 6 | 8;
  depth: 1 | 2 | 3 | 4;
  seed: number;
}

export interface ReversiMove {
  index: number;
  flips: number[];
}

const DIRECTIONS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function otherReversiPlayer(player: number): number {
  return player === REVERSI_PLAYER ? REVERSI_CPU : REVERSI_PLAYER;
}

/** Tablero inicial reglamentario: cuatro fichas en el centro. */
export function createReversiBoard(size: number): number[] {
  const board = new Array<number>(size * size).fill(REVERSI_EMPTY);
  const a = size / 2 - 1;
  const b = size / 2;
  board[a * size + a] = REVERSI_PLAYER;
  board[a * size + b] = REVERSI_CPU;
  board[b * size + a] = REVERSI_CPU;
  board[b * size + b] = REVERSI_PLAYER;
  return board;
}

/** Fichas que se darían vuelta si `player` coloca una ficha en `index`. */
export function flipsForMove(
  board: readonly number[],
  size: number,
  index: number,
  player: number,
): number[] {
  if (index < 0 || index >= size * size || board[index] !== REVERSI_EMPTY) return [];
  const row = Math.floor(index / size);
  const col = index % size;
  const opponent = otherReversiPlayer(player);
  const flips: number[] = [];

  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === opponent) {
      line.push(r * size + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < size && c >= 0 && c < size && board[r * size + c] === player) {
      flips.push(...line);
    }
  }
  return flips;
}

export function getLegalMoves(
  board: readonly number[],
  size: number,
  player: number,
): ReversiMove[] {
  const moves: ReversiMove[] = [];
  for (let index = 0; index < board.length; index += 1) {
    const flips = flipsForMove(board, size, index, player);
    if (flips.length > 0) moves.push({ index, flips });
  }
  return moves;
}

export function applyReversiMove(
  board: readonly number[],
  size: number,
  index: number,
  player: number,
): { board: number[]; flipped: number[]; valid: boolean } {
  const flips = flipsForMove(board, size, index, player);
  if (flips.length === 0) return { board: [...board], flipped: [], valid: false };
  const next = [...board];
  next[index] = player;
  for (const flip of flips) next[flip] = player;
  return { board: next, flipped: flips, valid: true };
}

export function countReversiDiscs(board: readonly number[]): {
  player: number;
  cpu: number;
  empty: number;
} {
  let player = 0;
  let cpu = 0;
  let empty = 0;
  for (const value of board) {
    if (value === REVERSI_PLAYER) player += 1;
    else if (value === REVERSI_CPU) cpu += 1;
    else empty += 1;
  }
  return { player, cpu, empty };
}

/** Turno siguiente después de mover `mover`: si el rival no puede jugar, repite `mover`. */
export function nextReversiTurn(
  board: readonly number[],
  size: number,
  mover: number,
): { turn: number | null; passed: boolean } {
  const rival = otherReversiPlayer(mover);
  if (getLegalMoves(board, size, rival).length > 0) return { turn: rival, passed: false };
  if (getLegalMoves(board, size, mover).length > 0) return { turn: mover, passed: true };
  return { turn: null, passed: false };
}

function positionalWeight(size: number, row: number, col: number): number {
  const isCorner = (row === 0 || row === size - 1) && (col === 0 || col === size - 1);
  if (isCorner) return 120;
  const isEdge = row === 0 || row === size - 1 || col === 0 || col === size - 1;
  if (isEdge) return 15;
  const nearCornerRow = row === 1 || row === size - 2;
  const nearCornerCol = col === 1 || col === size - 2;
  if (nearCornerRow && nearCornerCol) return -30;
  return 0;
}

function evaluateReversi(board: readonly number[], size: number): number {
  let score = 0;
  for (let index = 0; index < board.length; index += 1) {
    const value = board[index];
    if (value === REVERSI_EMPTY) continue;
    const row = Math.floor(index / size);
    const col = index % size;
    const weight = positionalWeight(size, row, col);
    score += value === REVERSI_CPU ? weight : -weight;
  }
  const { player, cpu } = countReversiDiscs(board);
  score += (cpu - player) * 2;
  const cpuMoves = getLegalMoves(board, size, REVERSI_CPU).length;
  const playerMoves = getLegalMoves(board, size, REVERSI_PLAYER).length;
  score += (cpuMoves - playerMoves) * 8;
  return score;
}

function terminalScore(board: readonly number[]): number {
  const { player, cpu } = countReversiDiscs(board);
  if (cpu > player) return 100_000 + (cpu - player);
  if (player > cpu) return -(100_000 + (player - cpu));
  return 0;
}

function searchReversi(
  board: readonly number[],
  size: number,
  depth: number,
  turn: number,
  alpha: number,
  beta: number,
): number {
  const moves = getLegalMoves(board, size, turn);
  if (moves.length === 0) {
    const other = otherReversiPlayer(turn);
    if (getLegalMoves(board, size, other).length === 0 || depth <= 0) {
      return depth <= 0 && getLegalMoves(board, size, other).length > 0
        ? evaluateReversi(board, size)
        : terminalScore(board);
    }
    return searchReversi(board, size, depth - 1, other, alpha, beta);
  }
  if (depth <= 0) return evaluateReversi(board, size);

  if (turn === REVERSI_CPU) {
    let best = -Infinity;
    for (const move of moves) {
      const next = applyReversiMove(board, size, move.index, turn).board;
      const value = searchReversi(next, size, depth - 1, REVERSI_PLAYER, alpha, beta);
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const next = applyReversiMove(board, size, move.index, turn).board;
    const value = searchReversi(next, size, depth - 1, REVERSI_CPU, alpha, beta);
    best = Math.min(best, value);
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/** Elige una jugada válida para la CPU; con depth 1 usa solo la evaluación posicional. */
export function chooseReversiMove(
  board: readonly number[],
  config: Pick<ReversiConfig, 'size' | 'depth'>,
  rng: Rng = Math.random,
): number | null {
  const moves = getLegalMoves(board, config.size, REVERSI_CPU);
  if (moves.length === 0) return null;

  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  for (const move of moves) {
    const next = applyReversiMove(board, config.size, move.index, REVERSI_CPU).board;
    const score = searchReversi(
      next,
      config.size,
      Math.max(0, config.depth - 1),
      REVERSI_PLAYER,
      -Infinity,
      Infinity,
    );
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move.index];
    } else if (score === bestScore) {
      bestMoves.push(move.index);
    }
  }
  return bestMoves[Math.floor(rng() * bestMoves.length)];
}

/**
 * Puntuación 0-1000: 500 base por ganar + hasta 500 según la diferencia de fichas.
 * Si pierde o empata, queda una puntuación parcial según su proporción del tablero.
 */
export function scoreReversi(params: {
  won: boolean;
  playerDiscs: number;
  cpuDiscs: number;
}): number {
  const total = Math.max(1, params.playerDiscs + params.cpuDiscs);
  const share = params.playerDiscs / total;
  if (params.won) {
    const efficiency = clamp((share - 0.5) / 0.25, 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * clamp(share / 0.5, 0, 0.9), 0, 449));
}
