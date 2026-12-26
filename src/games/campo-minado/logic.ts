import { clamp, mulberry32, shuffle, type Rng } from '../../lib/random';

export interface MinasConfig {
  rows: number;
  cols: number;
  mines: number;
  seed: number;
  /** Tiempo de referencia (ms) para conseguir las tres estrellas. */
  parMs: number;
}

export interface MinasState {
  rows: number;
  cols: number;
  mines: number;
  mine: boolean[];
  adjacent: number[];
  revealed: boolean[];
  flagged: boolean[];
  started: boolean;
  exploded: number | null;
  revealedSafe: number;
  totalSafe: number;
  status: 'playing' | 'won' | 'lost';
}

export function createMinasState(config: Pick<MinasConfig, 'rows' | 'cols' | 'mines'>): MinasState {
  const total = config.rows * config.cols;
  return {
    rows: config.rows,
    cols: config.cols,
    mines: config.mines,
    mine: new Array<boolean>(total).fill(false),
    adjacent: new Array<number>(total).fill(0),
    revealed: new Array<boolean>(total).fill(false),
    flagged: new Array<boolean>(total).fill(false),
    started: false,
    exploded: null,
    revealedSafe: 0,
    totalSafe: total - config.mines,
    status: 'playing',
  };
}

export function neighborsOf(index: number, rows: number, cols: number): number[] {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const result: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (nextRow >= 0 && nextRow < rows && nextCol >= 0 && nextCol < cols) {
        result.push(nextRow * cols + nextCol);
      }
    }
  }
  return result;
}

/** Coloca las minas dejando libre la primera casilla tocada y sus vecinas si es posible. */
export function placeMines(
  config: Pick<MinasConfig, 'rows' | 'cols' | 'mines' | 'seed'>,
  safeIndex: number,
  rng: Rng = mulberry32(config.seed),
): { mine: boolean[]; adjacent: number[] } {
  const total = config.rows * config.cols;
  const safeZone = new Set<number>([safeIndex, ...neighborsOf(safeIndex, config.rows, config.cols)]);
  let candidates = Array.from({ length: total }, (_, index) => index).filter(
    (index) => !safeZone.has(index),
  );
  if (candidates.length < config.mines) {
    candidates = Array.from({ length: total }, (_, index) => index).filter(
      (index) => index !== safeIndex,
    );
  }
  const chosen = new Set(shuffle(rng, candidates).slice(0, config.mines));
  const mine = Array.from({ length: total }, (_, index) => chosen.has(index));
  const adjacent = new Array<number>(total).fill(0);
  for (let index = 0; index < total; index += 1) {
    if (mine[index]) continue;
    let count = 0;
    for (const neighbor of neighborsOf(index, config.rows, config.cols)) {
      if (mine[neighbor]) count += 1;
    }
    adjacent[index] = count;
  }
  return { mine, adjacent };
}

/** Descubre una casilla. La primera vez coloca las minas de forma segura. */
export function revealCell(
  state: MinasState,
  index: number,
  config: Pick<MinasConfig, 'rows' | 'cols' | 'mines' | 'seed'>,
): MinasState {
  if (state.status !== 'playing') return state;
  if (index < 0 || index >= state.rows * state.cols) return state;
  if (state.revealed[index] || state.flagged[index]) return state;

  let current = state;
  if (!state.started) {
    const placed = placeMines(config, index);
    current = {
      ...state,
      mine: placed.mine,
      adjacent: placed.adjacent,
      started: true,
    };
  }

  if (current.mine[index]) {
    const revealed = [...current.revealed];
    for (let i = 0; i < revealed.length; i += 1) {
      if (current.mine[i]) revealed[i] = true;
    }
    revealed[index] = true;
    return {
      ...current,
      revealed,
      exploded: index,
      status: 'lost',
    };
  }

  const revealed = [...current.revealed];
  const queue = [index];
  let newlyRevealed = 0;
  revealed[index] = true;
  while (queue.length > 0) {
    const cell = queue.shift() as number;
    newlyRevealed += 1;
    if (current.adjacent[cell] !== 0) continue;
    for (const neighbor of neighborsOf(cell, current.rows, current.cols)) {
      if (revealed[neighbor] || current.flagged[neighbor] || current.mine[neighbor]) continue;
      revealed[neighbor] = true;
      queue.push(neighbor);
    }
  }

  const revealedSafe = current.revealedSafe + newlyRevealed;
  const won = revealedSafe >= current.totalSafe;
  return {
    ...current,
    revealed,
    revealedSafe,
    status: won ? 'won' : 'playing',
  };
}

export function toggleFlag(state: MinasState, index: number): MinasState {
  if (state.status !== 'playing') return state;
  if (index < 0 || index >= state.rows * state.cols) return state;
  if (state.revealed[index]) return state;
  const flagged = [...state.flagged];
  flagged[index] = !flagged[index];
  return { ...state, flagged };
}

export function remainingMines(state: MinasState): number {
  const flags = state.flagged.reduce((sum, value) => sum + (value ? 1 : 0), 0);
  return state.mines - flags;
}

/** Puntuación 0-1000: 500 base por despejar el campo + hasta 500 según la velocidad. */
export function scoreMinas(params: {
  won: boolean;
  elapsedMs: number;
  parMs: number;
  revealedSafe: number;
  totalSafe: number;
}): number {
  const { won, elapsedMs, parMs, revealedSafe, totalSafe } = params;
  if (won) {
    const penalty = clamp((elapsedMs - parMs) / Math.max(1, parMs * 2), 0, 1);
    return Math.round(clamp(1000 - 500 * penalty, 500, 1000));
  }
  return Math.round(clamp(450 * (revealedSafe / Math.max(1, totalSafe)), 0, 449));
}
