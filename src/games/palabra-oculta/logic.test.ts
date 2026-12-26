import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  PALABRA_POOL,
  isPalabraSolved,
  normalizeGuessLetter,
  pickPalabraWords,
  scorePalabra,
} from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


describe('Palabra Oculta', () => {
  it('el banco de palabras tiene respuestas válidas con pistas', () => {
    expect(PALABRA_POOL.length).toBeGreaterThan(200);
    expect(new Set(PALABRA_POOL.map((entry) => entry.answer)).size).toBe(PALABRA_POOL.length);
    for (const entry of PALABRA_POOL) {
      expect(entry.answer).toMatch(/^[A-ZÑ]{4,12}$/);
      expect(entry.clue.length).toBeGreaterThan(15);
    }
  });

  it('tiene 300 partidas (30 niveles × 10) con más palabras, palabras largas y menos vidas', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].words).toBe(1);
    expect(configs[configs.length - 1].words).toBe(5);
    expect(configs[0].maxErrors).toBe(7);
    expect(configs[configs.length - 1].maxErrors).toBe(4);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
    expect(configs[configs.length - 1].maxLen).toBeGreaterThan(configs[0].maxLen);
  });

  it('normaliza letras con tilde, ñ y mayúsculas', () => {
    expect(normalizeGuessLetter('a')).toBe('A');
    expect(normalizeGuessLetter('á')).toBe('A');
    expect(normalizeGuessLetter('ñ')).toBe('Ñ');
    expect(normalizeGuessLetter('Ñ')).toBe('Ñ');
    expect(normalizeGuessLetter('5')).toBeNull();
    expect(normalizeGuessLetter(' ')).toBeNull();
    expect(normalizeGuessLetter('')).toBeNull();
  });

  it('elige palabras acordes al nivel sin repetir', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 10; iteration += 1) {
        seed += 1;
        const words = pickPalabraWords(config, mulberry32(seed * 31 + 7));
        expect(words).toHaveLength(config.words);
        expect(new Set(words.map((entry) => entry.answer)).size).toBe(words.length);
        for (const word of words) {
          expect(word.answer.length).toBeGreaterThanOrEqual(config.minLen);
          expect(word.answer.length).toBeLessThanOrEqual(config.maxLen);
          expect(word.clue.length).toBeGreaterThan(15);
        }
      }
    }
  });

  it('detecta palabras resueltas y puntúa por palabras, tiempo y fallos', () => {
    expect(isPalabraSolved('CASA', new Set(['C', 'A', 'S']))).toBe(true);
    expect(isPalabraSolved('CASA', new Set(['C', 'A']))).toBe(false);
    expect(isPalabraSolved('ÑANDU', new Set(['Ñ', 'A', 'N', 'D', 'U']))).toBe(true);

    expect(scorePalabra({ solved: 5, totalWords: 5, errors: 0, remainingMs: 100_000, timeLimitMs: 100_000 })).toBe(1000);
    expect(scorePalabra({ solved: 5, totalWords: 5, errors: 0, remainingMs: 0, timeLimitMs: 100_000 })).toBe(700);
    expect(scorePalabra({ solved: 2, totalWords: 5, errors: 3, remainingMs: 50_000, timeLimitMs: 100_000 })).toBe(280 - 24);
    expect(scorePalabra({ solved: 0, totalWords: 5, errors: 9, remainingMs: 0, timeLimitMs: 100_000 })).toBe(0);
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
