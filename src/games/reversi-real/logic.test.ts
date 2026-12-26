import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  REVERSI_CPU,
  REVERSI_EMPTY,
  REVERSI_PLAYER,
  applyReversiMove,
  chooseReversiMove,
  countReversiDiscs,
  createReversiBoard,
  flipsForMove,
  getLegalMoves,
  nextReversiTurn,
  scoreReversi,
} from './logic';

describe('Reversi Real', () => {
  it('tiene 300 partidas (30 niveles × 10) con tableros y CPU progresivos', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(4);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(8);
    expect(LEVELS[LEVELS.length - 1].config.depth).toBe(4);
    for (const level of LEVELS) {
      expect([4, 6, 8]).toContain(level.config.size);
      expect(level.config.depth).toBeGreaterThanOrEqual(1);
      expect(level.config.depth).toBeLessThanOrEqual(4);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('arma el tablero inicial con cuatro fichas y las jugadas legales correctas', () => {
    const board = createReversiBoard(4);
    expect(countReversiDiscs(board)).toEqual({ player: 2, cpu: 2, empty: 12 });
    const legal = getLegalMoves(board, 4, REVERSI_PLAYER);
    expect(legal.map((move) => move.index).sort((a, b) => a - b)).toEqual([2, 7, 8, 13]);
    expect(getLegalMoves(board, 4, REVERSI_CPU).map((move) => move.index).sort((a, b) => a - b)).toEqual([
      1, 4, 11, 14,
    ]);

    // En (1,3) se coloca una ficha y se da vuelta la ficha rival de (1,2).
    expect(flipsForMove(board, 4, 7, REVERSI_PLAYER)).toEqual([6]);
    const played = applyReversiMove(board, 4, 7, REVERSI_PLAYER);
    expect(played.valid).toBe(true);
    expect(played.board[7]).toBe(REVERSI_PLAYER);
    expect(played.board[6]).toBe(REVERSI_PLAYER);
    expect(countReversiDiscs(played.board)).toEqual({ player: 4, cpu: 1, empty: 11 });
    expect(board[6]).toBe(REVERSI_CPU);

    // Una casilla ocupada o sin volteo no es una jugada válida.
    expect(applyReversiMove(board, 4, 0, REVERSI_PLAYER).valid).toBe(false);
    expect(applyReversiMove(board, 4, 6, REVERSI_PLAYER).valid).toBe(false);
  });

  it('calcula el turno siguiente, los pases y el final de la partida', () => {
    const board = createReversiBoard(4);
    const played = applyReversiMove(board, 4, 7, REVERSI_PLAYER).board;
    const next = nextReversiTurn(played, 4, REVERSI_PLAYER);
    expect(next.turn).toBe(REVERSI_CPU);
    expect(next.passed).toBe(false);

    // Tablero lleno de fichas del jugador: nadie tiene jugadas.
    const full = new Array<number>(16).fill(REVERSI_PLAYER);
    expect(nextReversiTurn(full, 4, REVERSI_PLAYER)).toEqual({ turn: null, passed: false });

    // Tablero con una sola ficha rival encerrable: hay jugada para el jugador.
    const custom = new Array<number>(16).fill(REVERSI_EMPTY);
    custom[0] = REVERSI_PLAYER;
    custom[1] = REVERSI_CPU;
    expect(flipsForMove(custom, 4, 2, REVERSI_PLAYER)).toEqual([1]);
  });

  it('la CPU elige jugadas legales y puntúa por diferencia de fichas', () => {
    const config = { size: 4 as const, depth: 2 as const };
    let board = createReversiBoard(4);
    const moves = getLegalMoves(board, 4, REVERSI_PLAYER);
    board = applyReversiMove(board, 4, moves[0].index, REVERSI_PLAYER).board;
    const cpuIndex = chooseReversiMove(board, config, mulberry32(5));
    expect(cpuIndex).not.toBeNull();
    expect(getLegalMoves(board, 4, REVERSI_CPU).some((move) => move.index === cpuIndex)).toBe(true);
    expect(chooseReversiMove(new Array<number>(16).fill(REVERSI_PLAYER), config)).toBeNull();

    // La CPU prefiere una esquina cuando puede voltear fichas y quedar libre de riesgo.
    const cornerBoard = new Array<number>(16).fill(REVERSI_EMPTY);
    cornerBoard[1] = REVERSI_PLAYER;
    cornerBoard[2] = REVERSI_CPU;
    const cornerMove = chooseReversiMove(cornerBoard, { size: 4, depth: 2 }, mulberry32(9));
    expect(cornerMove).toBe(0);

    expect(scoreReversi({ won: true, playerDiscs: 48, cpuDiscs: 16 })).toBe(1000);
    expect(scoreReversi({ won: true, playerDiscs: 40, cpuDiscs: 24 })).toBe(750);
    expect(scoreReversi({ won: true, playerDiscs: 33, cpuDiscs: 31 })).toBeLessThan(700);
    expect(scoreReversi({ won: true, playerDiscs: 33, cpuDiscs: 31 })).toBeGreaterThanOrEqual(500);
    expect(scoreReversi({ won: false, playerDiscs: 0, cpuDiscs: 10 })).toBe(0);
    expect(scoreReversi({ won: false, playerDiscs: 30, cpuDiscs: 34 })).toBeGreaterThan(300);
    expect(scoreReversi({ won: false, playerDiscs: 30, cpuDiscs: 34 })).toBeLessThan(450);
  });
});
