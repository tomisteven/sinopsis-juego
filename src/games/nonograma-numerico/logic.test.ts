import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import {
  checkBoard,
  columnCanComplete,
  displayClues,
  generateLinePatterns,
  getCluesFromGrid,
  getNonogramData,
  lineMatchesClues,
  patternToGrid,
  runLengths,
  scoreNonogram,
  solveNonogram,
  type NonogramConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'nonograma-numerico')!.levels.map(
  (level) => level.config as NonogramConfig,
);

describe('Nonograma Numérico', () => {
  it('hay 300 partidas (30 niveles × 10) con patrones horizontalmente simétricos, longitudes correctas y pistas válidas', () => {
    expect(configs).toHaveLength(300);
    expect(configs.map((config) => config.size)).toEqual([
      ...Array.from({ length: 50 }, () => 5),
      ...Array.from({ length: 60 }, () => 6),
      ...Array.from({ length: 90 }, () => 8),
      ...Array.from({ length: 100 }, () => 10),
    ]);
    for (const config of configs) {
      expect(config.pattern).toHaveLength(config.size);
      for (const row of config.pattern) {
        expect(row).toHaveLength(config.size);
        expect(/^[01]+$/.test(row)).toBe(true);
      }
      // Simetría horizontal: los patrones son visualmente equilibrados.
      for (const row of config.pattern) {
        expect(row).toBe([...row].reverse().join(''));
      }
      expect(config.pattern.join('')).toContain('1');
      expect(config.parTimeMs).toBeGreaterThan(20_000);
    }
  });

  it('cada nivel tiene solución única y coincide con su patrón', () => {
    // Se resuelven los 300 tableros en producción; en el test se muestrea uno de cada 5 + el último.
    const sample = configs.filter((_, index) => index % 5 === 0 || index === configs.length - 1);
    for (const config of sample) {
      const data = getNonogramData(config);
      expect(data.grid).toHaveLength(config.size * config.size);
      expect(data.clues.rows).toHaveLength(config.size);
      expect(data.clues.cols).toHaveLength(config.size);
      const solved = solveNonogram(data.clues, config.size, 2);
      expect(solved.count).toBe(1);
      expect(solved.firstSolution).toEqual(data.grid);
    }
  });

  it('getNonogramData memoiza por configuración', () => {
    const config = configs[0];
    expect(getNonogramData(config)).toBe(getNonogramData(config));
  });

  it('calcula las longitudes de racha correctamente', () => {
    expect(runLengths([1, 1, 0, 1, 0, 0, 1, 1, 1])).toEqual([2, 1, 3]);
    expect(runLengths([0, 0, 0])).toEqual([]);
    expect(runLengths([1, 1, 1])).toEqual([3]);
    expect(displayClues([])).toEqual([0]);
    expect(displayClues([2, 1])).toEqual([2, 1]);
    expect(lineMatchesClues([1, 1, 0, 1], [2, 1])).toBe(true);
    expect(lineMatchesClues([1, 0, 1, 1], [2, 1])).toBe(false);
  });

  it('patternToGrid y getCluesFromGrid convierten el patrón', () => {
    const grid = patternToGrid(['010', '111', '010'], 3);
    expect(grid).toEqual([0, 1, 0, 1, 1, 1, 0, 1, 0]);
    const clues = getCluesFromGrid(grid, 3);
    expect(clues.rows).toEqual([[1], [3], [1]]);
    expect(clues.cols).toEqual([[1], [3], [1]]);
  });

  it('checkBoard distingue tablero incompleto, inválido y resuelto', () => {
    const config = configs[0];
    const data = getNonogramData(config);
    const empty = new Array<number>(25).fill(0);
    const initial = checkBoard(empty, config.size, data.clues);
    expect(initial.allDecided).toBe(false);
    expect(initial.solved).toBe(false);

    // Tablero con solo la primera fila resuelta (1 en rellenas y 2 en vacías): esa fila ya es válida.
    const partial = [...empty];
    for (let col = 0; col < config.size; col += 1) partial[col] = data.grid[col] === 1 ? 1 : 2;
    const partialCheck = checkBoard(partial, config.size, data.clues);
    expect(partialCheck.rowOk[0]).toBe(true);
    expect(partialCheck.solved).toBe(false);

    // Tablero con la solución: 1 en las casillas rellenas y 2 (X) en las vacías.
    const solutionCells = data.grid.map((value) => (value === 1 ? 1 : 2));
    const solved = checkBoard(solutionCells, config.size, data.clues);
    expect(solved.allDecided).toBe(true);
    expect(solved.solved).toBe(true);
    expect(solved.rowOk.every(Boolean)).toBe(true);
    expect(solved.colOk.every(Boolean)).toBe(true);

    // Todas las casillas decididas como rellenas: solo cumplen las filas cuya pista pide la fila completa.
    const allFilled = new Array<number>(25).fill(1);
    const invalid = checkBoard(allFilled, config.size, data.clues);
    expect(invalid.allDecided).toBe(true);
    expect(invalid.solved).toBe(false);
    const fullRowClues = data.clues.rows.filter(
      (clue) => clue.length === 1 && clue[0] === config.size,
    ).length;
    expect(invalid.rowOk.filter(Boolean)).toHaveLength(fullRowClues);
  });

  it('genera patrones de línea y comprueba prefijos de columna', () => {
    expect(generateLinePatterns([1], 3)).toEqual([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]);
    expect(generateLinePatterns([1, 1], 3)).toEqual([[1, 0, 1]]);
    expect(generateLinePatterns([], 3)).toEqual([[0, 0, 0]]);
    // Dos grupos de 2 con una casilla de separación necesitan 5 celdas: en 4 no caben.
    expect(generateLinePatterns([2, 2], 4)).toEqual([]);
    expect(generateLinePatterns([2, 2], 5)).toEqual([[1, 1, 0, 1, 1]]);

    expect(columnCanComplete([1], [2], 3)).toBe(true);
    expect(columnCanComplete([1, 0], [2], 3)).toBe(false);
    expect(columnCanComplete([0, 1], [1], 3)).toBe(true);
    expect(columnCanComplete([1, 1, 1], [2], 3)).toBe(false);
    expect(columnCanComplete([1, 0, 1], [1, 1], 3)).toBe(true);
    expect(columnCanComplete([1, 1, 0], [1, 1], 3)).toBe(false);
  });

  it('resuelve un nonograma con múltiples soluciones y detecta los imposibles', () => {
    const config = configs[0];
    const clues = getCluesFromGrid(patternToGrid(config.pattern, 5), 5);
    const impossible = {
      rows: [[5], [5], [5], [5], [5]],
      cols: [[1], [1], [1], [1], [1]],
    };
    expect(solveNonogram(impossible, 5, 2).count).toBe(0);
    expect(solveNonogram(clues, 5, 1).count).toBe(1);
    // Un tablero 5×5 con todas las filas [1] y todas las columnas [1] tiene muchas soluciones.
    const many = {
      rows: Array.from({ length: 5 }, () => [1]),
      cols: Array.from({ length: 5 }, () => [1]),
    };
    expect(solveNonogram(many, 5, 2).count).toBe(2);
  });

  it('puntúa por velocidad y resta por comprobaciones fallidas', () => {
    expect(scoreNonogram({ elapsedMs: 30_000, parTimeMs: 60_000, mistakes: 0 })).toBe(1000);
    expect(scoreNonogram({ elapsedMs: 60_000, parTimeMs: 60_000, mistakes: 0 })).toBe(850);
    expect(scoreNonogram({ elapsedMs: 120_000, parTimeMs: 60_000, mistakes: 0 })).toBe(675);
    expect(scoreNonogram({ elapsedMs: 60_000, parTimeMs: 60_000, mistakes: 2 })).toBe(770);
    expect(scoreNonogram({ elapsedMs: 600_000, parTimeMs: 60_000, mistakes: 0 })).toBeGreaterThanOrEqual(500);
    expect(scoreNonogram({ elapsedMs: 60_000, parTimeMs: 60_000, mistakes: 99 })).toBe(0);
  });
});
