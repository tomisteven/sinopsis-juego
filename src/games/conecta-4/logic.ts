import { clamp, type Rng } from '../../lib/random';

export const CONECTA_EMPTY = 0;
export const CONECTA_PLAYER = 1;
export const CONECTA_CPU = 2;
export const CONECTA_LENGTH = 4;

export interface ConectaConfig {
  cols: 5 | 6 | 7;
  rows: 5 | 6 | 7;
  depth: 1 | 2 | 3 | 4;
  /** Movimientos del jugador de referencia para las tres estrellas. */
  parMoves: number;
  seed: number;
}

export interface WinnerInfo {
  player: number;
  cells: number[];
}

export function otherPlayer(player: number): number {
  return player === CONECTA_PLAYER ? CONECTA_CPU : CONECTA_PLAYER;
}

/** Suelta una ficha en la columna indicada; devuelve null si la columna está llena. */
export function dropDisc(
  board: readonly number[],
  rows: number,
  cols: number,
  col: number,
  player: number,
): { board: number[]; row: number } | null {
  if (col < 0 || col >= cols) return null;
  const next = [...board];
  for (let row = rows - 1; row >= 0; row -= 1) {
    if (next[row * cols + col] === CONECTA_EMPTY) {
      next[row * cols + col] = player;
      return { board: next, row };
    }
  }
  return null;
}

export function availableColumns(board: readonly number[], rows: number, cols: number): number[] {
  const result: number[] = [];
  for (let col = 0; col < cols; col += 1) {
    if (board[col] === CONECTA_EMPTY) result.push(col);
  }
  void rows;
  return result;
}

export function isBoardFull(board: readonly number[]): boolean {
  return board.every((value) => value !== CONECTA_EMPTY);
}

/** Busca cuatro fichas iguales en línea (horizontal, vertical o diagonal). */
export function findWinner(
  board: readonly number[],
  rows: number,
  cols: number,
  connect = CONECTA_LENGTH,
): WinnerInfo | null {
  const directions: [number, number][] = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const player = board[row * cols + col];
      if (player === CONECTA_EMPTY) continue;
      for (const [dr, dc] of directions) {
        const endRow = row + dr * (connect - 1);
        const endCol = col + dc * (connect - 1);
        if (endRow < 0 || endRow >= rows || endCol < 0 || endCol >= cols) continue;
        let matches = true;
        const cells: number[] = [];
        for (let step = 0; step < connect; step += 1) {
          const index = (row + dr * step) * cols + col + dc * step;
          if (board[index] !== player) {
            matches = false;
            break;
          }
          cells.push(index);
        }
        if (matches) return { player, cells };
      }
    }
  }
  return null;
}

/** Evalúa el tablero desde el punto de vista de la CPU. */
function evaluateBoard(board: readonly number[], rows: number, cols: number): number {
  let score = 0;
  const windows: number[][] = [];
  const addWindow = (cells: number[]) => windows.push(cells);
  // Horizontales
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col <= cols - 4; col += 1) {
      addWindow([0, 1, 2, 3].map((step) => row * cols + col + step));
    }
  }
  // Verticales
  for (let col = 0; col < cols; col += 1) {
    for (let row = 0; row <= rows - 4; row += 1) {
      addWindow([0, 1, 2, 3].map((step) => (row + step) * cols + col));
    }
  }
  // Diagonales
  for (let row = 0; row <= rows - 4; row += 1) {
    for (let col = 0; col <= cols - 4; col += 1) {
      addWindow([0, 1, 2, 3].map((step) => (row + step) * cols + col + step));
      addWindow([0, 1, 2, 3].map((step) => (row + step) * cols + col + 3 - step));
    }
  }

  for (const window of windows) {
    let cpu = 0;
    let player = 0;
    for (const index of window) {
      if (board[index] === CONECTA_CPU) cpu += 1;
      else if (board[index] === CONECTA_PLAYER) player += 1;
    }
    if (cpu === 4) score += 100_000;
    else if (cpu === 3 && player === 0) score += 60;
    else if (cpu === 2 && player === 0) score += 10;
    else if (player === 4) score -= 100_000;
    else if (player === 3 && cpu === 0) score -= 80;
    else if (player === 2 && cpu === 0) score -= 12;
  }

  // Control del centro
  const centerCol = Math.floor(cols / 2);
  for (let row = 0; row < rows; row += 1) {
    const value = board[row * cols + centerCol];
    if (value === CONECTA_CPU) score += 4;
    else if (value === CONECTA_PLAYER) score -= 4;
  }
  return score;
}

function minimax(
  board: readonly number[],
  rows: number,
  cols: number,
  depth: number,
  maximizing: boolean,
  alpha: number,
  beta: number,
): number {
  const winner = findWinner(board, rows, cols);
  if (winner) return winner.player === CONECTA_CPU ? 100_000 + depth : -(100_000 + depth);
  if (depth === 0 || isBoardFull(board)) return evaluateBoard(board, rows, cols);

  const order = availableColumns(board, rows, cols).sort(
    (a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2),
  );

  if (maximizing) {
    let best = -Infinity;
    for (const col of order) {
      const dropped = dropDisc(board, rows, cols, col, CONECTA_CPU);
      if (!dropped) continue;
      const value = minimax(dropped.board, rows, cols, depth - 1, false, alpha, beta);
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const col of order) {
    const dropped = dropDisc(board, rows, cols, col, CONECTA_PLAYER);
    if (!dropped) continue;
    const value = minimax(dropped.board, rows, cols, depth - 1, true, alpha, beta);
    best = Math.min(best, value);
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

/** Elige la columna de la CPU: gana si puede, bloquea amenazas y si no busca con minimax. */
export function chooseCpuMove(
  board: readonly number[],
  config: Pick<ConectaConfig, 'rows' | 'cols' | 'depth'>,
  rng: Rng = Math.random,
): number | null {
  const { rows, cols, depth } = config;
  const legal = availableColumns(board, rows, cols);
  if (legal.length === 0) return null;

  // 1) Ganar en el acto.
  for (const col of legal) {
    const dropped = dropDisc(board, rows, cols, col, CONECTA_CPU);
    if (dropped && findWinner(dropped.board, rows, cols)?.player === CONECTA_CPU) return col;
  }
  // 2) Bloquear una victoria inmediata del jugador.
  for (const col of legal) {
    const dropped = dropDisc(board, rows, cols, col, CONECTA_PLAYER);
    if (dropped && findWinner(dropped.board, rows, cols)?.player === CONECTA_PLAYER) return col;
  }

  // 3) Minimax con orden de columnas centradas y desempate aleatorio leve.
  let bestScore = -Infinity;
  let bestColumns: number[] = [];
  const ordered = [...legal].sort(
    (a, b) => Math.abs(a - (cols - 1) / 2) - Math.abs(b - (cols - 1) / 2),
  );
  for (const col of ordered) {
    const dropped = dropDisc(board, rows, cols, col, CONECTA_CPU);
    if (!dropped) continue;
    const score = minimax(dropped.board, rows, cols, Math.max(0, depth - 1), false, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      bestColumns = [col];
    } else if (score === bestScore) {
      bestColumns.push(col);
    }
  }
  if (bestColumns.length === 0) return legal[0];
  return bestColumns[Math.floor(rng() * bestColumns.length)];
}

/** Puntuación 0-1000: 500 base por ganar + hasta 500 por ganar rápido. */
export function scoreConecta(params: {
  won: boolean;
  playerMoves: number;
  parMoves: number;
}): number {
  const { won, playerMoves, parMoves } = params;
  const par = Math.max(1, parMoves);
  if (won) {
    const efficiency = clamp((par * 3 - playerMoves) / (par * 2), 0, 1);
    return Math.round(clamp(500 + 500 * efficiency, 500, 1000));
  }
  return Math.round(clamp(450 * clamp(playerMoves / (par + 2), 0, 0.9), 0, 449));
}
