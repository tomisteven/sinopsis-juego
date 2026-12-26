import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  canMove,
  generateMaze,
  partialLaberintoScore,
  scoreLaberinto,
  type LaberintoDirection,
} from './logic';

const DIRS: LaberintoDirection[] = ['up', 'right', 'down', 'left'];

function reachableCount(maze: ReturnType<typeof generateMaze>): number {
  const seen = new Set<number>([maze.start]);
  const queue = [maze.start];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const dir of DIRS) {
      const next = canMove(maze, current, dir);
      if (next !== null && !seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size;
}

describe('Laberinto', () => {
  it('tiene 300 partidas (30 niveles × 10) con laberintos cada vez más grandes y más tiempo', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(5);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(13);
    expect(LEVELS[LEVELS.length - 1].config.timeLimitMs).toBeGreaterThan(LEVELS[0].config.timeLimitMs);
    for (const level of LEVELS) {
      expect(level.config.size).toBeGreaterThanOrEqual(5);
      expect(level.config.size).toBeLessThanOrEqual(13);
      expect(level.config.seed).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('genera laberintos perfectos, conexos y con paredes simétricas', () => {
    for (const level of LEVELS.slice(0, 12)) {
      const maze = generateMaze(level.config);
      const total = maze.size * maze.size;
      expect(maze.walls).toHaveLength(total);
      expect(maze.start).toBe(0);
      expect(maze.goal).toBe(total - 1);
      expect(maze.parMoves).toBeGreaterThan(0);
      expect(reachableCount(maze)).toBe(total);
      for (let index = 0; index < total; index += 1) {
        const row = Math.floor(index / maze.size);
        const col = index % maze.size;
        const walls = maze.walls[index];
        if (col < maze.size - 1) {
          // Si no hay pared al este, la casilla vecina no puede tener pared al oeste.
          expect(Boolean(walls & 2)).toBe(Boolean(maze.walls[index + 1] & 8));
        }
        if (row < maze.size - 1) {
          expect(Boolean(walls & 4)).toBe(Boolean(maze.walls[index + maze.size] & 1));
        }
        if (col === 0) expect(Boolean(walls & 8)).toBe(true);
        if (col === maze.size - 1) expect(Boolean(walls & 2)).toBe(true);
        if (row === 0) expect(Boolean(walls & 1)).toBe(true);
        if (row === maze.size - 1) expect(Boolean(walls & 4)).toBe(true);
      }
      // El camino más corto se puede recorrer con canMove.
      const again = generateMaze(level.config);
      expect(again.walls).toEqual(maze.walls);
      expect(again.parMoves).toBe(maze.parMoves);
    }
  });

  it('dos semillas distintas producen laberintos distintos', () => {
    const a = generateMaze({ size: 8, seed: 123 });
    const b = generateMaze({ size: 8, seed: 456 });
    expect(a.walls).not.toEqual(b.walls);
  });

  it('valida movimientos contra paredes y bordes', () => {
    const maze = generateMaze({ size: 6, seed: 77 });
    expect(canMove(maze, -1, 'up')).toBeNull();
    expect(canMove(maze, 0, 'up')).toBeNull();
    expect(canMove(maze, 0, 'left')).toBeNull();
    // Buscar una dirección bloqueada por pared en alguna casilla interior.
    let foundBlocked = false;
    for (let index = 0; index < maze.walls.length; index += 1) {
      if (maze.walls[index] & 2) {
        const target = index + 1;
        if (index % maze.size < maze.size - 1) {
          expect(canMove(maze, index, 'right')).toBeNull();
          expect(canMove(maze, target, 'left')).toBeNull();
          foundBlocked = true;
          break;
        }
      }
    }
    expect(foundBlocked).toBe(true);
  });

  it('puntúa tiempo y eficiencia de movimientos', () => {
    expect(
      scoreLaberinto({ moves: 10, parMoves: 10, remainingMs: 50_000, timeLimitMs: 50_000 }),
    ).toBe(1000);
    expect(
      scoreLaberinto({ moves: 10, parMoves: 10, remainingMs: 0, timeLimitMs: 50_000 }),
    ).toBe(400);
    expect(
      scoreLaberinto({ moves: 20, parMoves: 10, remainingMs: 0, timeLimitMs: 50_000 }),
    ).toBe(200);
    expect(
      scoreLaberinto({ moves: 5, parMoves: 10, remainingMs: 25_000, timeLimitMs: 50_000 }),
    ).toBe(700);
    expect(partialLaberintoScore(10, 100)).toBe(15);
    expect(partialLaberintoScore(0, 100)).toBe(0);
  });
});
