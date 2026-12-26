import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { generateBalanzaPuzzle, type BalanzaConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'balanza-oculta')!.levels.map(
  (level) => level.config as BalanzaConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

interface LinearSystem {
  symbols: string[];
  matrix: number[][];
  vector: number[];
}

function parseSystem(lines: string[]): LinearSystem {
  const symbolSet = new Set<string>();
  const rows: { coefficients: Map<string, number>; rhs: number }[] = [];

  for (const line of lines) {
    const [left, right] = line.split(' = ');
    const coefficients = new Map<string, number>();
    for (const term of left.split(' + ')) {
      symbolSet.add(term);
      coefficients.set(term, (coefficients.get(term) ?? 0) + 1);
    }
    rows.push({ coefficients, rhs: Number(right) });
  }

  const symbols = [...symbolSet];
  return {
    symbols,
    matrix: rows.map((row) => symbols.map((symbol) => row.coefficients.get(symbol) ?? 0)),
    vector: rows.map((row) => row.rhs),
  };
}

/** Resuelve un sistema cuadrado por eliminación de Gauss-Jordan y comprueba unicidad. */
function solveSystem(system: LinearSystem): Map<string, number> {
  const n = system.symbols.length;
  expect(system.matrix).toHaveLength(n);
  const matrix = system.matrix.map((row, index) => [...row, system.vector[index]]);

  for (let column = 0; column < n; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < n; row += 1) {
      if (Math.abs(matrix[row][column]) > Math.abs(matrix[pivot][column])) pivot = row;
    }
    expect(Math.abs(matrix[pivot][column])).toBeGreaterThan(1e-9);
    [matrix[column], matrix[pivot]] = [matrix[pivot], matrix[column]];

    const divisor = matrix[column][column];
    for (let j = column; j <= n; j += 1) matrix[column][j] /= divisor;

    for (let row = 0; row < n; row += 1) {
      if (row === column) continue;
      const factor = matrix[row][column];
      for (let j = column; j <= n; j += 1) matrix[row][j] -= factor * matrix[column][j];
    }
  }

  return new Map(system.symbols.map((symbol, index) => [symbol, matrix[index][n]]));
}

describe('Balanza Oculta', () => {
  it('el valor del símbolo objetivo coincide con la solución única del sistema', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 120; iteration += 1) {
        seed += 1;
        const puzzle = generateBalanzaPuzzle(config, mulberry32(seed));
        const system = parseSystem(puzzle.lines);
        const solution = solveSystem(system);
        const solved = solution.get(puzzle.targetSymbol);
        expect(solved).toBeDefined();
        expect(Number.isFinite(solved as number)).toBe(true);
        expect(Math.round(solved as number)).toBe(puzzle.answer);
        expect(solution.size).toBeGreaterThanOrEqual(2);
        expect(solution.size).toBeLessThanOrEqual(3);
        expect(puzzle.answer).toBeGreaterThan(0);
      }
    }
  });

  it('genera cuatro opciones únicas con la respuesta correcta incluida', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 100; seed += 1) {
        const puzzle = generateBalanzaPuzzle(config, mulberry32(seed));
        expect(puzzle.options).toHaveLength(4);
        expect(new Set(puzzle.options).size).toBe(4);
        expect(puzzle.options[puzzle.answerIndex]).toBe(String(puzzle.answer));
        expect(puzzle.options.every((option) => Number(option) > 0)).toBe(true);
        expect(puzzle.targetSymbol.length).toBeGreaterThan(0);
        expect(puzzle.lines.length).toBeGreaterThanOrEqual(2);
        expect(puzzle.lines.length).toBeLessThanOrEqual(3);
      }
    }
  });

  it('cada tipo de acertijo produce el número esperado de pistas', () => {
    const single = (type: BalanzaConfig['types'][number]): BalanzaConfig => ({
      rounds: 8,
      timeLimitMs: 50_000,
      types: [type],
      maxValue: 15,
    });
    const expectedLines: Record<BalanzaConfig['types'][number], number> = {
      direct: 2,
      double: 2,
      chain: 3,
      system: 3,
      multiples: 2,
    };
    for (const type of Object.keys(expectedLines) as BalanzaConfig['types'][number][]) {
      const puzzle = generateBalanzaPuzzle(single(type), mulberry32(7));
      expect(puzzle.lines).toHaveLength(expectedLines[type]);
    }
  });
});
