import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { generatePatronPuzzle, type PatronConfig, type PatternType } from './logic';

const configs = GAMES.find((game) => game.id === 'patron-perdido')!.levels.map(
  (level) => level.config as PatronConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

const ALL_TYPES: PatternType[] = [
  'arithmetic',
  'geometric',
  'alternating',
  'squares',
  'fibonacci',
  'interleaved',
  'quadratic',
];

describe('Patrón Perdido', () => {
  it('el hueco coincide con la respuesta y las opciones son válidas', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 100; iteration += 1) {
        seed += 1;
        const puzzle = generatePatronPuzzle(config, mulberry32(seed));
        expect(puzzle.sequence).toHaveLength(puzzle.fullSequence.length);
        expect(puzzle.sequence[puzzle.missingIndex]).toBeNull();
        expect(puzzle.sequence.filter((value) => value === null)).toHaveLength(1);
        puzzle.sequence.forEach((value, index) => {
          if (index !== puzzle.missingIndex) expect(value).toBe(puzzle.fullSequence[index]);
        });
        expect(puzzle.fullSequence[puzzle.missingIndex]).toBe(puzzle.answer);
        expect(puzzle.answer).toBeGreaterThan(0);
        expect(puzzle.options).toHaveLength(4);
        expect(new Set(puzzle.options).size).toBe(4);
        expect(puzzle.options[puzzle.answerIndex]).toBe(String(puzzle.answer));
        expect(puzzle.fullSequence.every((value) => Number.isInteger(value) && value > 0)).toBe(true);
      }
    }
  });

  it('cada tipo de patrón genera una regla matemática reconocible', () => {
    const single = (type: PatternType): PatronConfig => ({
      rounds: 8,
      timeLimitMs: 50_000,
      types: [type],
      maxStep: 8,
    });

    for (let seed = 1; seed < 25; seed += 1) {
      const arithmetic = generatePatronPuzzle(single('arithmetic'), mulberry32(seed)).fullSequence;
      expect(arithmetic[1] - arithmetic[0]).toBe(arithmetic[2] - arithmetic[1]);

      const geometric = generatePatronPuzzle(single('geometric'), mulberry32(seed)).fullSequence;
      expect(geometric[1] / geometric[0]).toBe(geometric[2] / geometric[1]);

      const squares = generatePatronPuzzle(single('squares'), mulberry32(seed)).fullSequence;
      expect(squares[3] - squares[2]).toBe(squares[2] - squares[1] + 2);

      const fib = generatePatronPuzzle(single('fibonacci'), mulberry32(seed)).fullSequence;
      expect(fib[4]).toBe(fib[3] + fib[2]);
      expect(fib[5]).toBe(fib[4] + fib[3]);

      const quadratic = generatePatronPuzzle(single('quadratic'), mulberry32(seed)).fullSequence;
      const secondDiff = (arr: number[], i: number) => arr[i + 2] - 2 * arr[i + 1] + arr[i];
      expect(secondDiff(quadratic, 0)).toBe(secondDiff(quadratic, 1));
      expect(secondDiff(quadratic, 1)).toBe(secondDiff(quadratic, 2));
    }
  });

  it('cubre todos los tipos de patrón sin errores', () => {
    for (const type of ALL_TYPES) {
      const puzzle = generatePatronPuzzle(
        { rounds: 8, timeLimitMs: 50_000, types: [type], maxStep: 9 },
        mulberry32(42),
      );
      expect(puzzle.options).toHaveLength(4);
      expect(puzzle.answer).toBe(puzzle.fullSequence[puzzle.missingIndex]);
    }
  });
});
