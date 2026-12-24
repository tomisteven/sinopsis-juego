import { clamp, mulberry32, type Rng } from '../../lib/random';

export type LaberintoDirection = 'up' | 'down' | 'left' | 'right';

export interface LaberintoConfig {
  size: number;
  timeLimitMs: number;
  seed: number;
}

export interface Maze {
  size: number;
  /** Muro por casilla: bits 1=Norte, 2=Este, 4=Sur, 8=Oeste (bit encendido = pared). */
  walls: number[];
  start: number;
  goal: number;
  /** Movimientos del camino más corto entre inicio y meta. */
  parMoves: number;
}

const WALL_N = 1;
const WALL_E = 2;
const WALL_S = 4;
const WALL_W = 8;

const DIR_META: Record<
  LaberintoDirection,
  { bit: number; opposite: number; dr: number; dc: number }
> = {
  up: { bit: WALL_N, opposite: WALL_S, dr: -1, dc: 0 },
  right: { bit: WALL_E, opposite: WALL_W, dr: 0, dc: 1 },
  down: { bit: WALL_S, opposite: WALL_N, dr: 1, dc: 0 },
  left: { bit: WALL_W, opposite: WALL_E, dr: 0, dc: -1 },
};

/** Recorre el laberinto desde `start` en BFS y devuelve distancias o -1 si no se llega. */
function bfsDistances(walls: readonly number[], size: number, start: number): number[] {
  const dist = new Array<number>(size * size).fill(-1);
  dist[start] = 0;
  const queue: number[] = [start];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    const row = Math.floor(current / size);
    const col = current % size;
    for (const dir of Object.keys(DIR_META) as LaberintoDirection[]) {
      const meta = DIR_META[dir];
      if (walls[current] & meta.bit) continue;
      const nr = row + meta.dr;
      const nc = col + meta.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const next = nr * size + nc;
      if (dist[next] === -1) {
        dist[next] = dist[current] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

/** Genera un laberinto perfecto (un único camino entre cualquier par de casillas) con DFS. */
export function generateMaze(
  config: Pick<LaberintoConfig, 'size' | 'seed'>,
  rngOverride?: Rng,
): Maze {
  const size = Math.max(4, Math.round(config.size));
  const rng = rngOverride ?? mulberry32(config.seed);
  const total = size * size;
  const walls = new Array<number>(total).fill(15);
  const visited = new Array<boolean>(total).fill(false);
  const stack: number[] = [0];
  visited[0] = true;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const row = Math.floor(current / size);
    const col = current % size;
    const options: { next: number; bit: number; opposite: number }[] = [];
    for (const dir of Object.keys(DIR_META) as LaberintoDirection[]) {
      const meta = DIR_META[dir];
      const nr = row + meta.dr;
      const nc = col + meta.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const next = nr * size + nc;
      if (visited[next]) continue;
      options.push({ next, bit: meta.bit, opposite: meta.opposite });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = options[Math.floor(rng() * options.length)];
    walls[current] &= ~chosen.bit;
    walls[chosen.next] &= ~chosen.opposite;
    visited[chosen.next] = true;
    stack.push(chosen.next);
  }

  const start = 0;
  const goal = total - 1;
  const parMoves = Math.max(1, bfsDistances(walls, size, start)[goal]);
  return { size, walls, start, goal, parMoves };
}

/** Casilla vecina en la dirección indicada, o null si hay pared o borde. */
export function canMove(
  maze: Pick<Maze, 'size' | 'walls'>,
  index: number,
  dir: LaberintoDirection,
): number | null {
  if (index < 0 || index >= maze.size * maze.size) return null;
  const meta = DIR_META[dir];
  if (maze.walls[index] & meta.bit) return null;
  const row = Math.floor(index / maze.size) + meta.dr;
  const col = (index % maze.size) + meta.dc;
  if (row < 0 || row >= maze.size || col < 0 || col >= maze.size) return null;
  return row * maze.size + col;
}

/** Puntúa: 600 por tiempo restante + 400 por eficiencia de movimientos frente al camino óptimo. */
export function scoreLaberinto(params: {
  moves: number;
  parMoves: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { moves, parMoves, remainingMs, timeLimitMs } = params;
  const time = clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1);
  const efficiency = clamp(parMoves / Math.max(1, moves), 0, 1);
  return clamp(Math.round(600 * time + 400 * efficiency), 0, 1000);
}

/** Puntuación parcial si se acaba el tiempo antes de llegar a la meta. */
export function partialLaberintoScore(visitedCells: number, totalCells: number): number {
  if (totalCells <= 0) return 0;
  return clamp(Math.round(150 * clamp(visitedCells / totalCells, 0, 1)), 0, 150);
}
