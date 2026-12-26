import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  CONECTA_CPU,
  CONECTA_EMPTY,
  CONECTA_PLAYER,
  availableColumns,
  chooseCpuMove,
  dropDisc,
  findWinner,
  isBoardFull,
  scoreConecta,
} from './logic';

function empty(rows: number, cols: number): number[] {
  return new Array<number>(rows * cols).fill(CONECTA_EMPTY);
}

describe('Conecta 4', () => {
  it('tiene 300 partidas (30 niveles × 10) con tableros y CPU progresivos', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.depth).toBe(1);
    expect(LEVELS[LEVELS.length - 1].config.depth).toBe(4);
    expect(LEVELS[LEVELS.length - 1].config.cols).toBe(7);
    for (const level of LEVELS) {
      expect(level.config.depth).toBeGreaterThanOrEqual(1);
      expect(level.config.depth).toBeLessThanOrEqual(4);
      expect(level.config.parMoves).toBeGreaterThanOrEqual(5);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('las fichas caen por gravedad y las columnas llenas se bloquean', () => {
    const rows = 4;
    const cols = 4;
    let board = empty(rows, cols);
    const first = dropDisc(board, rows, cols, 1, CONECTA_PLAYER);
    expect(first).not.toBeNull();
    board = first!.board;
    expect(first!.row).toBe(3);
    expect(board[3 * cols + 1]).toBe(CONECTA_PLAYER);

    const second = dropDisc(board, rows, cols, 1, CONECTA_CPU);
    expect(second!.row).toBe(2);
    expect(dropDisc(board, rows, cols, 9, CONECTA_PLAYER)).toBeNull();

    let fullColumn = board;
    for (let i = 0; i < 4; i += 1) {
      const dropped = dropDisc(fullColumn, rows, cols, 0, CONECTA_PLAYER);
      if (dropped) fullColumn = dropped.board;
    }
    expect(dropDisc(fullColumn, rows, cols, 0, CONECTA_PLAYER)).toBeNull();
    expect(availableColumns(fullColumn, rows, cols)).toEqual([1, 2, 3]);
  });

  it('detecta cuatro en línea horizontal, vertical y en diagonal', () => {
    const rows = 5;
    const cols = 5;
    const horizontal = empty(rows, cols);
    for (let col = 0; col < 4; col += 1) horizontal[4 * cols + col] = CONECTA_PLAYER;
    expect(findWinner(horizontal, rows, cols)).toEqual({
      player: CONECTA_PLAYER,
      cells: [20, 21, 22, 23],
    });

    const vertical = empty(rows, cols);
    for (let row = 1; row < 5; row += 1) vertical[row * cols + 2] = CONECTA_CPU;
    expect(findWinner(vertical, rows, cols)?.player).toBe(CONECTA_CPU);

    const diagonal = empty(rows, cols);
    for (let step = 0; step < 4; step += 1) diagonal[(4 - step) * cols + step] = CONECTA_PLAYER;
    const win = findWinner(diagonal, rows, cols);
    expect(win?.player).toBe(CONECTA_PLAYER);
    expect(win?.cells).toEqual([8, 12, 16, 20]);

    const antiDiagonal = empty(rows, cols);
    for (let step = 0; step < 4; step += 1) antiDiagonal[(1 + step) * cols + step] = CONECTA_CPU;
    expect(findWinner(antiDiagonal, rows, cols)?.player).toBe(CONECTA_CPU);

    expect(findWinner(empty(rows, cols), rows, cols)).toBeNull();
  });

  it('la CPU gana si puede y bloquea la victoria inmediata del jugador', () => {
    const config = { rows: 6, cols: 7, depth: 2 } as const;
    const board = empty(6, 7);
    // CPU tiene tres en la fila inferior y puede completar en la columna 3.
    for (let col = 0; col < 3; col += 1) board[5 * 7 + col] = CONECTA_CPU;
    board[5 * 7 + 6] = CONECTA_PLAYER;
    const winningMove = chooseCpuMove(board, config, mulberry32(1));
    expect(winningMove).toBe(3);

    // El jugador tiene tres en la fila inferior y la CPU debe bloquear en la columna 3.
    const threat = empty(6, 7);
    for (let col = 0; col < 3; col += 1) threat[5 * 7 + col] = CONECTA_PLAYER;
    threat[5 * 7 + 6] = CONECTA_CPU;
    expect(chooseCpuMove(threat, config, mulberry32(2))).toBe(3);
  });

  it('elige jugadas legales, detecta empate y puntúa', () => {
    const config = { rows: 6, cols: 7, depth: 3 } as const;
    const board = empty(6, 7);
    for (let i = 0; i < 12; i += 1) {
      const move = chooseCpuMove(board, config, mulberry32(100 + i));
      expect(move).not.toBeNull();
      expect(move!).toBeGreaterThanOrEqual(0);
      expect(move!).toBeLessThan(7);
      expect(board[move!]).toBe(CONECTA_EMPTY);
      // Simular una jugada para cambiar el tablero en la siguiente iteración.
      const dropped = dropDisc(board, 6, 7, move!, i % 2 === 0 ? CONECTA_CPU : CONECTA_PLAYER);
      if (dropped) for (let k = 0; k < board.length; k += 1) board[k] = dropped.board[k];
    }
    expect(isBoardFull(new Array<number>(6).fill(CONECTA_PLAYER))).toBe(true);
    expect(availableColumns(new Array<number>(6).fill(CONECTA_PLAYER), 1, 6)).toEqual([]);
    expect(chooseCpuMove(new Array<number>(6).fill(CONECTA_PLAYER), config)).toBeNull();

    expect(scoreConecta({ won: true, playerMoves: 8, parMoves: 10 })).toBe(1000);
    expect(scoreConecta({ won: true, playerMoves: 30, parMoves: 10 })).toBe(500);
    expect(scoreConecta({ won: true, playerMoves: 20, parMoves: 10 })).toBe(750);
    expect(scoreConecta({ won: false, playerMoves: 5, parMoves: 10 })).toBeLessThan(450);
    expect(scoreConecta({ won: false, playerMoves: 0, parMoves: 10 })).toBe(0);
  });
});
