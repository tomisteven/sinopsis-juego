import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  EMPTY_BLOCK,
  SHAPES,
  anchorTopLeft,
  canPlace,
  emptyBlocksBoard,
  generateHand,
  generatePlayableHand,
  hasAnyPlacement,
  pieceBounds,
  placePiece,
  scoreBloques,
  shapeById,
  type Piece,
} from './logic';

describe('Bloques Blast', () => {
  it('tiene 300 partidas (30 niveles × 10) con tableros, manos y metas crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.size).toBe(6);
    expect(LEVELS[LEVELS.length - 1].config.size).toBe(8);
    expect(LEVELS[LEVELS.length - 1].config.hands).toBeGreaterThan(LEVELS[0].config.hands);
    expect(LEVELS[LEVELS.length - 1].config.targetLines).toBeGreaterThan(
      LEVELS[0].config.targetLines,
    );
    for (const level of LEVELS) {
      expect(level.config.hands * 3).toBeGreaterThanOrEqual(level.config.targetLines);
      expect(level.config.targetLines).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
    // Las piezas de 5 casillas solo aparecen cuando el nivel lo permite.
    for (const level of LEVELS.slice(0, 60)) {
      const hand = generateHand(level.config, mulberry32(level.id));
      expect(hand.every((piece) => piece.cells.length <= level.config.maxCells)).toBe(true);
    }
  });

  it('define piezas normalizadas y calcula su anclaje', () => {
    for (const shape of SHAPES) {
      expect(shape.cells.length).toBeGreaterThan(0);
      const bounds = pieceBounds(shape);
      expect(Math.min(...shape.cells.map(([row]) => row))).toBe(0);
      expect(Math.min(...shape.cells.map(([, col]) => col))).toBe(0);
      expect(bounds.rows).toBeGreaterThan(0);
      expect(bounds.cols).toBeGreaterThan(0);
    }
    const square: Piece = { shapeId: 'cuadrado', color: 2, cells: shapeById('cuadrado').cells };
    expect(anchorTopLeft(square, 4, 4, 4)).toEqual({ row: 2, col: 2 });
    expect(anchorTopLeft(square, 0, 0, 4)).toEqual({ row: 0, col: 0 });
    expect(anchorTopLeft({ cells: [[0, 0], [0, 1]] }, 0, 0, 4)).toEqual({ row: 0, col: 0 });
  });

  it('coloca piezas, detecta encajes y limpia filas y columnas completas', () => {
    const size = 4;
    const pieces = generateHand({ maxCells: 4, colors: 4 }, mulberry32(7));
    expect(pieces).toHaveLength(3);
    expect(pieces.every((piece) => piece.color >= 0 && piece.color < 4)).toBe(true);

    const board = emptyBlocksBoard(size);
    // Llenar la primera fila salvo dos huecos y usar un dominó horizontal para completarla.
    for (let col = 0; col < 2; col += 1) board[col] = 1;
    const domino: Piece = { shapeId: 'domino-h', color: 2, cells: shapeById('domino-h').cells };
    expect(canPlace(board, size, domino, 0, 2)).toBe(true);
    expect(canPlace(board, size, domino, 0, 3)).toBe(false);
    const placed = placePiece(board, size, domino, 0, 2);
    expect(placed.linesCleared).toBe(1);
    expect(placed.pointsGained).toBe(10);
    expect(placed.board.slice(0, 4).every((value) => value === EMPTY_BLOCK)).toBe(true);
    expect(placed.clearedCells).toHaveLength(4);

    // Columna completa.
    const columnBoard = emptyBlocksBoard(size);
    for (let row = 0; row < 3; row += 1) columnBoard[row * size + 1] = 0;
    const single: Piece = { shapeId: 'punto', color: 3, cells: [[0, 0]] };
    const columnPlaced = placePiece(columnBoard, size, single, 3, 1);
    expect(columnPlaced.linesCleared).toBe(1);
    expect(columnPlaced.board.every((value) => value === EMPTY_BLOCK)).toBe(true);
  });

  it('bonifica varias líneas a la vez y detecta si quedan jugadas', () => {
    const size = 4;
    const board = emptyBlocksBoard(size);
    // Filas 0 a 2 con huecos en las columnas 0, 1 y 3 (salvo dos bloques en la columna 3);
    // la fila 3 tiene solo las dos primeras casillas ocupadas.
    for (const index of [2, 6, 7, 10, 11, 12, 13]) board[index] = index % 4;
    const domino: Piece = { shapeId: 'domino-h', color: 1, cells: shapeById('domino-h').cells };
    const result = placePiece(board, size, domino, 3, 2);
    // Se completan la fila 3 y la columna 2: dos líneas a la vez.
    expect(result.linesCleared).toBe(2);
    expect(result.pointsGained).toBe(40);
    expect(result.clearedCells).toHaveLength(7);
    expect(result.board.filter((value) => value !== EMPTY_BLOCK)).toHaveLength(2);

    const blocked = new Array<number>(16).fill(0);
    expect(hasAnyPlacement(blocked, size, [domino])).toBe(false);
    expect(hasAnyPlacement(emptyBlocksBoard(size), size, [domino])).toBe(true);
  });

  it('genera manos jugables y puntúa por objetivo y capacidad restante', () => {
    const config = { size: 6 as const, maxCells: 4 as const, colors: 5, hands: 5, targetLines: 4, seed: 1 };
    const hand = generatePlayableHand(emptyBlocksBoard(6), config, mulberry32(3));
    expect(hand).toHaveLength(3);
    expect(hasAnyPlacement(emptyBlocksBoard(6), 6, hand)).toBe(true);

    expect(
      scoreBloques({ won: true, lines: 4, targetLines: 4, remainingCapacity: 15, totalCapacity: 15 }),
    ).toBe(1000);
    expect(
      scoreBloques({ won: true, lines: 4, targetLines: 4, remainingCapacity: 0, totalCapacity: 15 }),
    ).toBe(500);
    expect(
      scoreBloques({ won: false, lines: 2, targetLines: 4, remainingCapacity: 0, totalCapacity: 15 }),
    ).toBe(225);
    expect(
      scoreBloques({ won: false, lines: 0, targetLines: 4, remainingCapacity: 0, totalCapacity: 15 }),
    ).toBe(0);
  });
});
