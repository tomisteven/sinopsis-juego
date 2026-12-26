import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { generateMatrizPuzzle, type MatrizConfig, type MatrizKind } from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


function fullGrid(puzzle: ReturnType<typeof generateMatrizPuzzle>): number[] {
  return puzzle.cells.map((value, index) => (index === puzzle.missingIndex ? puzzle.answer : value!));
}

describe('Matriz Oculta', () => {
  it('tiene 300 partidas (30 niveles × 10) con matrices y rondas crecientes', () => {
    expect(configs).toHaveLength(300);
    expect(new Set(configs.map((config) => config.size))).toEqual(new Set([2, 3, 4]));
    expect(configs[0].rounds).toBe(8);
    expect(configs[configs.length - 1].rounds).toBe(22);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
  });

  it('genera matrices con una sola casilla oculta y cuatro opciones únicas', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 25; iteration += 1) {
        seed += 1;
        const puzzle = generateMatrizPuzzle(config, mulberry32(seed * 53 + 11));
        expect(puzzle.cells).toHaveLength(config.size * config.size);
        expect(puzzle.cells.filter((value) => value === null)).toHaveLength(1);
        expect(puzzle.cells[puzzle.missingIndex]).toBeNull();
        expect(Number.isInteger(puzzle.answer)).toBe(true);
        expect(puzzle.answer).toBeGreaterThanOrEqual(0);
        expect(puzzle.options).toHaveLength(4);
        expect(new Set(puzzle.options).size).toBe(4);
        expect(puzzle.options[puzzle.answerIndex]).toBe(String(puzzle.answer));
      }
    }
  });

  it('los patrones lineales, de suma y de producto son coherentes', () => {
    const check = (kind: MatrizKind, size: 2 | 3 | 4, test: (grid: number[]) => void) => {
      const config: MatrizConfig = { rounds: 1, timeLimitMs: 1000, size, kinds: [kind], maxBase: 12 };
      for (let seed = 1; seed <= 20; seed += 1) {
        const puzzle = generateMatrizPuzzle(config, mulberry32(seed * 71));
        test(fullGrid(puzzle));
      }
    };
    check('linear', 3, (grid) => {
      // Segunda diferencia mixta nula: a + d = b + c en cada submatriz 2×2.
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          const a = grid[r * 3 + c];
          const b = grid[r * 3 + c + 1];
          const d = grid[(r + 1) * 3 + c];
          const e = grid[(r + 1) * 3 + c + 1];
          expect(a + e).toBe(b + d);
        }
      }
    });
    check('rowSum', 3, (grid) => {
      const sums = [0, 1, 2].map((r) => grid[r * 3] + grid[r * 3 + 1] + grid[r * 3 + 2]);
      expect(sums[0]).toBe(sums[1]);
      expect(sums[1]).toBe(sums[2]);
    });
    check('colSum', 3, (grid) => {
      const sums = [0, 1, 2].map((c) => grid[c] + grid[3 + c] + grid[6 + c]);
      expect(sums[0]).toBe(sums[1]);
      expect(sums[1]).toBe(sums[2]);
    });
    check('product', 3, (grid) => {
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < 2; c += 1) {
          const a = grid[r * 3 + c];
          const b = grid[r * 3 + c + 1];
          const d = grid[(r + 1) * 3 + c];
          const e = grid[(r + 1) * 3 + c + 1];
          expect(a * e).toBe(b * d);
        }
      }
    });
  });

  it('los umbrales de estrellas son crecientes y alcanzables', () => {
    for (const level of LEVELS) {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(level.config.rounds * 75);
    }
  });
});
