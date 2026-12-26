import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  createHanoiPegs,
  isHanoiSolved,
  minHanoiMoves,
  moveHanoi,
  partialHanoiScore,
  scoreHanoi,
} from './logic';

function solve(disks: number, from: number, to: number, aux: number, pegs: number[][]): number[][] {
  if (disks === 0) return pegs;
  let next = solve(disks - 1, from, aux, to, pegs);
  const moved = moveHanoi(next, from, to);
  expect(moved).not.toBeNull();
  next = moved!;
  return solve(disks - 1, aux, to, from, next);
}

describe('Torre de Hanoi', () => {
  it('calcula los movimientos mínimos y el estado inicial', () => {
    expect(minHanoiMoves(1)).toBe(1);
    expect(minHanoiMoves(3)).toBe(7);
    expect(minHanoiMoves(7)).toBe(127);
    const pegs = createHanoiPegs(4);
    expect(pegs).toEqual([[4, 3, 2, 1], [], []]);
    expect(isHanoiSolved(pegs, 4)).toBe(false);
    expect(isHanoiSolved([[], [], [4, 3, 2, 1]], 4)).toBe(true);
  });

  it('valida movimientos y permite resolver la torre con el mínimo', () => {
    let pegs = createHanoiPegs(3);
    expect(moveHanoi(pegs, 0, 0)).toBeNull();
    expect(moveHanoi(pegs, 1, 2)).toBeNull();
    expect(moveHanoi(pegs, 0, 5)).toBeNull();
    pegs = moveHanoi(pegs, 0, 1)!;
    expect(pegs).toEqual([[3, 2], [1], []]);
    // Un disco grande no puede ir sobre uno chico.
    pegs = moveHanoi(pegs, 1, 0)!;
    expect(pegs).toEqual([[3, 2, 1], [], []]);
    pegs = moveHanoi(pegs, 0, 2)!;
    expect(pegs).toEqual([[3, 2], [], [1]]);
    expect(moveHanoi(pegs, 0, 2)).toBeNull();

    for (const disks of [3, 4, 5]) {
      const solved = solve(disks, 0, 2, 1, createHanoiPegs(disks));
      expect(isHanoiSolved(solved, disks)).toBe(true);
      expect(solved[2]).toEqual(Array.from({ length: disks }, (_, index) => disks - index));
    }
  });

  it('puntúa eficiencia de movimientos y tiempo restante', () => {
    const base = { minMoves: 7, maxMoves: 13, timeLimitMs: 60_000 };
    expect(scoreHanoi({ ...base, moves: 7, remainingMs: 60_000 })).toBe(1000);
    expect(scoreHanoi({ ...base, moves: 7, remainingMs: 0 })).toBe(550);
    expect(scoreHanoi({ ...base, moves: 13, remainingMs: 0 })).toBe(0);
    expect(scoreHanoi({ ...base, moves: 10, remainingMs: 30_000 })).toBe(275 + 225);
    expect(partialHanoiScore(3, 5)).toBe(120);
    expect(partialHanoiScore(0, 5)).toBe(0);
  });

  it('tiene 300 partidas (30 niveles × 10) con más discos, movimientos y tiempo', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.disks).toBe(3);
    expect(LEVELS[LEVELS.length - 1].config.disks).toBe(7);
    expect(LEVELS[LEVELS.length - 1].config.timeLimitMs).toBeGreaterThan(LEVELS[0].config.timeLimitMs);
    for (const level of LEVELS) {
      const { disks, maxMoves, timeLimitMs } = level.config;
      expect(maxMoves).toBeGreaterThan(minHanoiMoves(disks));
      expect(timeLimitMs).toBeGreaterThan(30_000);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });
});
