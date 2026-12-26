import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  createInitialBoard,
  fusionProgress,
  hasMoves,
  isPowerOfTwo,
  lineIndices,
  maxTile,
  moveFusion,
  scoreFusion,
  slideLine,
  spawnTile,
  type FusionConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'fusion-2048')!.levels.map(
  (level) => level.config as FusionConfig,
);

describe('2048 Fusión', () => {
  it('desliza y fusiona cada pareja una sola vez', () => {
    expect(slideLine([2, 2, 2, 2]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([2, 2, 2, 2]).gained).toBe(8);
    expect(slideLine([2, 2, 2, 2]).merges).toBe(2);
    expect(slideLine([2, 2, 2, 2]).mergedPositions).toEqual([0, 1]);
    expect(slideLine([4, 4, 8, 8]).line).toEqual([8, 16, 0, 0]);
    expect(slideLine([4, 4, 8, 8]).gained).toBe(24);
    // Una ficha fusionada no vuelve a fusionarse en el mismo movimiento.
    expect(slideLine([2, 2, 4, 0]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([4, 2, 2, 0]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([0, 2, 0, 2]).line).toEqual([4, 0, 0, 0]);
    expect(slideLine([2, 4, 2, 4]).line).toEqual([2, 4, 2, 4]);
    expect(slideLine([0, 0, 0, 0])).toEqual({ line: [0, 0, 0, 0], gained: 0, merges: 0, mergedPositions: [] });
    expect(slideLine([2, 0, 0, 2]).line).toEqual([4, 0, 0, 0]);
    expect(slideLine([8, 8, 8, 8]).line).toEqual([16, 16, 0, 0]);
  });

  it('las líneas se extraen en el orden correcto para cada dirección', () => {
    expect(lineIndices(3, 'left')).toEqual([
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ]);
    expect(lineIndices(3, 'right')[0]).toEqual([2, 1, 0]);
    expect(lineIndices(3, 'up')[1]).toEqual([1, 4, 7]);
    expect(lineIndices(3, 'down')[1]).toEqual([7, 4, 1]);
  });

  it('aplica movimientos completos en las cuatro direcciones', () => {
    const board = [2, 2, 4, 0, 4, 4, 2, 0, 2];

    const left = moveFusion(board, 3, 'left');
    expect(left.moved).toBe(true);
    expect(left.board).toEqual([4, 4, 0, 8, 0, 0, 4, 0, 0]);
    expect(left.gained).toBe(16);
    expect(left.merges).toBe(3);
    expect(left.mergedIndices).toEqual([0, 3, 6]);

    const right = moveFusion(board, 3, 'right');
    expect(right.board).toEqual([0, 4, 4, 0, 0, 8, 0, 0, 4]);
    expect(right.gained).toBe(16);

    const up = moveFusion(board, 3, 'up');
    expect(up.board).toEqual([4, 2, 8, 0, 4, 2, 0, 0, 0]);
    expect(up.gained).toBe(12);
    expect(up.mergedIndices.sort((a, b) => a - b)).toEqual([0, 2]);

    const down = moveFusion(board, 3, 'down');
    expect(down.board).toEqual([0, 0, 0, 0, 2, 8, 4, 4, 2]);
    expect(down.gained).toBe(12);

    // No muta el tablero original.
    expect(board).toEqual([2, 2, 4, 0, 4, 4, 2, 0, 2]);
  });

  it('detecta movimientos sin efecto', () => {
    const board = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    expect(moveFusion(board, 4, 'left').moved).toBe(false);
    expect(moveFusion(board, 4, 'right').moved).toBe(false);
    expect(moveFusion(board, 4, 'up').moved).toBe(false);
    expect(moveFusion(board, 4, 'down').moved).toBe(false);
  });

  it('genera fichas nuevas en casillas vacías sin sobrescribir', () => {
    const board = [2, 4, 0, 0];
    const rng = mulberry32(7);
    const spawned = spawnTile(board, 0, rng);
    expect(spawned.value).toBe(2);
    expect([2, 3]).toContain(spawned.index);
    expect(spawned.board.filter((v) => v === 0)).toHaveLength(1);
    expect(spawned.board[spawned.index]).toBe(2);
    expect(board).toEqual([2, 4, 0, 0]);

    const alwaysFour = spawnTile([0, 0, 0, 0], 1, mulberry32(1));
    expect(alwaysFour.value).toBe(4);

    const full = spawnTile([2, 2, 2, 2], 0.5, mulberry32(3));
    expect(full.index).toBe(-1);
    expect(full.board).toEqual([2, 2, 2, 2]);
  });

  it('crea tableros iniciales con dos fichas y detecta bloqueos', () => {
    for (const config of configs) {
      const board = createInitialBoard(config, mulberry32(config.target + config.size));
      expect(board).toHaveLength(config.size * config.size);
      expect(board.filter((value) => value !== 0)).toHaveLength(2);
      expect(board.every((value) => value === 0 || value === 2 || value === 4)).toBe(true);
    }
    expect(hasMoves([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(false);
    expect(hasMoves([2, 4, 2, 4, 4, 4, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 4)).toBe(true);
    expect(hasMoves([2, 4, 2, 4, 2, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 0], 4)).toBe(true);
  });

  it('los niveles tienen 300 configuraciones válidas y progresivas', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].size).toBeLessThanOrEqual(4);
    expect(configs[configs.length - 1].target).toBeGreaterThanOrEqual(2048);
    for (const config of configs) {
      expect([3, 4, 5]).toContain(config.size);
      expect(isPowerOfTwo(config.target)).toBe(true);
      expect(config.parMoves).toBeGreaterThan(0);
      expect(config.parMoves).toBeLessThan(config.maxMoves);
      expect(config.fourChance).toBeGreaterThanOrEqual(0);
      expect(config.fourChance).toBeLessThanOrEqual(0.5);
    }
  });

  it('puntúa la victoria según los movimientos y da un parcial si se pierde', () => {
    const base = { maxMoves: 380, parMoves: 190, target: 2048, maxTile: 2048 };
    expect(scoreFusion({ ...base, won: true, moves: 190 })).toBe(1000);
    expect(scoreFusion({ ...base, won: true, moves: 120 })).toBe(1000);
    expect(scoreFusion({ ...base, won: true, moves: 380 })).toBe(500);
    const mid = scoreFusion({ ...base, won: true, moves: 285 });
    expect(mid).toBeGreaterThan(500);
    expect(mid).toBeLessThan(1000);
    expect(scoreFusion({ ...base, won: false, moves: 100, maxTile: 1024 })).toBeLessThan(450);
    expect(scoreFusion({ ...base, won: false, moves: 100, maxTile: 1024 })).toBeGreaterThan(0);
    expect(scoreFusion({ ...base, won: false, moves: 100, maxTile: 2048 })).toBe(450);
    expect(scoreFusion({ ...base, won: false, moves: 100, maxTile: 2 })).toBeLessThan(100);
  });

  it('calcula progreso y ficha máxima', () => {
    expect(maxTile([0, 2, 128, 8])).toBe(128);
    expect(fusionProgress(2, 2048)).toBeCloseTo(1 / 11, 5);
    expect(fusionProgress(2048, 2048)).toBe(1);
    expect(fusionProgress(4096, 2048)).toBe(1);
    expect(fusionProgress(0, 16)).toBe(0);
  });
});
