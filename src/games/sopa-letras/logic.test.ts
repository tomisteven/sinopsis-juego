import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { findWordForLine, generateSopaPuzzle, lineBetween, scoreSopa } from './logic';
import { SOPA_WORD_BANK } from './words';

const configs = LEVELS.map((level) => level.config);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleLevels = [...LEVELS.filter((_, index) => index % 20 === 0), LEVELS[LEVELS.length - 1]];

describe('Sopa de Letras', () => {
  it('tiene 300 partidas (30 niveles × 10) con tableros, palabras y tiempos crecientes', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].rows).toBe(6);
    expect(configs[configs.length - 1].rows).toBe(12);
    expect(configs[0].wordCount).toBe(4);
    expect(configs[configs.length - 1].wordCount).toBe(12);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
    expect(configs[configs.length - 1].reverse).toBe(true);
  });

  it('genera tableros válidos con todas las palabras colocadas en línea recta', () => {
    let seed = 0;
    for (const level of sampleLevels) {
      const config = level.config;
      for (let iteration = 0; iteration < 10; iteration += 1) {
        seed += 1;
        const puzzle = generateSopaPuzzle(config, new Set(), mulberry32(seed * 73 + 5));
        expect(puzzle.rows).toBe(config.rows);
        expect(puzzle.cols).toBe(config.cols);
        expect(puzzle.grid).toHaveLength(config.rows * config.cols);
        expect(puzzle.grid).toMatch(/^[A-ZÑ]+$/);
        expect(puzzle.timeLimitMs).toBe(config.timeLimitMs);
        expect(puzzle.words).toHaveLength(config.wordCount);
        expect(new Set(puzzle.words.map((word) => word.word)).size).toBe(config.wordCount);
        const allowed = new Set(['0,1', '1,0']);
        if (config.diagonals) allowed.add('1,1');
        if (config.upDiagonals) allowed.add('-1,1');
        if (config.reverse) {
          allowed.add('0,-1');
          allowed.add('-1,0');
          if (config.diagonals) allowed.add('-1,-1');
          if (config.upDiagonals) allowed.add('1,-1');
        }
        for (const word of puzzle.words) {
          expect(SOPA_WORD_BANK).toContain(word.word);
          expect(word.word.length).toBeGreaterThanOrEqual(config.minLen);
          expect(word.word.length).toBeLessThanOrEqual(config.maxLen);
          expect(word.cells).toHaveLength(word.word.length);
          const spelled = word.cells.map((cell) => puzzle.grid[cell]).join('');
          expect(spelled).toBe(word.word);
          const first = word.cells[0];
          const second = word.cells[1];
          const dr = Math.floor(second / puzzle.cols) - Math.floor(first / puzzle.cols);
          const dc = (second % puzzle.cols) - (first % puzzle.cols);
          expect(allowed.has(`${dr},${dc}`)).toBe(true);
          for (let i = 2; i < word.cells.length; i += 1) {
            const previous = word.cells[i - 1];
            const current = word.cells[i];
            expect(Math.floor(current / puzzle.cols) - Math.floor(previous / puzzle.cols)).toBe(dr);
            expect((current % puzzle.cols) - (previous % puzzle.cols)).toBe(dc);
          }
          const start = word.cells[0];
          const end = word.cells[word.cells.length - 1];
          expect(lineBetween(start, end, puzzle.rows, puzzle.cols)).toEqual(word.cells);
          expect(findWordForLine(puzzle, [...word.cells].reverse())?.id).toBe(word.id);
        }
        expect(findWordForLine(puzzle, [0, 1])).toBeNull();
        expect(lineBetween(0, puzzle.cols + 2, puzzle.rows, puzzle.cols)).toBeNull();
      }
    }
  });

  it('respeta las palabras ya usadas y puntúa por palabras y tiempo', () => {
    const used = new Set(SOPA_WORD_BANK.slice(0, 60));
    const puzzle = generateSopaPuzzle(configs[5], used, mulberry32(2024));
    for (const word of puzzle.words) expect(used.has(word.word)).toBe(false);

    expect(scoreSopa({ found: 4, totalWords: 4, remainingMs: 0, timeLimitMs: 60_000 })).toBe(600);
    expect(scoreSopa({ found: 4, totalWords: 4, remainingMs: 60_000, timeLimitMs: 60_000 })).toBe(1000);
    expect(scoreSopa({ found: 2, totalWords: 4, remainingMs: 30_000, timeLimitMs: 60_000 })).toBe(300);
    expect(scoreSopa({ found: 0, totalWords: 4, remainingMs: 0, timeLimitMs: 60_000 })).toBe(0);
  });

  it('los umbrales de estrellas son crecientes y alcanzables', () => {
    for (const level of LEVELS) {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });
});
