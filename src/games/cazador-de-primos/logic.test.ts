import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  generatePrimosRound,
  isPerfectSquare,
  isPrime,
  scorePrimos,
  type PrimosConfig,
} from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


describe('Cazador de Primos', () => {
  it('reconoce primos y cuadrados perfectos', () => {
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 97, 101];
    primes.forEach((value) => expect(isPrime(value), `${value}`).toBe(true));
    [0, 1, 4, 6, 8, 9, 10, 15, 21, 25, 91, 100].forEach((value) =>
      expect(isPrime(value), `${value}`).toBe(false),
    );
    [1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144].forEach((value) =>
      expect(isPerfectSquare(value), `${value}`).toBe(true),
    );
    [0, 2, 3, 8, 15, 50, 99, 122].forEach((value) =>
      expect(isPerfectSquare(value), `${value}`).toBe(false),
    );
  });

  it('tiene 300 partidas (30 niveles × 10) con rondas, tiempo y tableros crecientes', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].rounds).toBe(6);
    expect(configs[configs.length - 1].rounds).toBe(16);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
    expect(new Set(configs.map((config) => config.gridSize))).toEqual(new Set([9, 12, 16, 20, 25]));
  });

  it('genera rondas con números únicos, al menos dos objetivos y la regla correcta', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 25; iteration += 1) {
        seed += 1;
        const round = generatePrimosRound(config, mulberry32(seed * 41 + 9));
        expect(round.numbers).toHaveLength(config.gridSize);
        expect(new Set(round.numbers).size).toBe(config.gridSize);
        expect(round.numbers.every((value) => value >= 1 && value <= Math.max(24, config.maxNumber))).toBe(true);
        expect(round.matches.length).toBeGreaterThanOrEqual(2);
        expect(round.matches.length).toBeLessThanOrEqual(config.gridSize - 2);
        expect(new Set(round.matches).size).toBe(round.matches.length);
        expect(round.matches.every((index) => index >= 0 && index < config.gridSize)).toBe(true);
        expect(round.label.length).toBeGreaterThan(10);
        const divisor = /múltiplos de (\d+)/.exec(round.label);
        round.numbers.forEach((value, index) => {
          const expected =
            round.rule === 'primes'
              ? isPrime(value)
              : round.rule === 'squares'
                ? isPerfectSquare(value)
                : round.rule === 'even'
                  ? value % 2 === 0
                  : round.rule === 'odd'
                    ? value % 2 === 1
                    : value % Number(divisor![1]) === 0;
          expect(round.matches.includes(index)).toBe(expected);
        });
      }
    }
  });

  it('puntúa por rondas completadas, velocidad y errores', () => {
    expect(
      scorePrimos({
        roundsCompleted: 10,
        totalRounds: 10,
        mistakes: 0,
        remainingMs: 0,
        timeLimitMs: 60_000,
      }),
    ).toBe(700);
    expect(
      scorePrimos({
        roundsCompleted: 10,
        totalRounds: 10,
        mistakes: 0,
        remainingMs: 60_000,
        timeLimitMs: 60_000,
      }),
    ).toBe(1000);
    expect(
      scorePrimos({
        roundsCompleted: 5,
        totalRounds: 10,
        mistakes: 2,
        remainingMs: 30_000,
        timeLimitMs: 60_000,
      }),
    ).toBe(350 + 150 - 16);
    expect(
      scorePrimos({
        roundsCompleted: 0,
        totalRounds: 10,
        mistakes: 99,
        remainingMs: 0,
        timeLimitMs: 60_000,
      }),
    ).toBe(0);
  });

  it('tolera tableros grandes con pocos primos o cuadrados', () => {
    const config: PrimosConfig = {
      rounds: 1,
      timeLimitMs: 10_000,
      maxNumber: 40,
      gridSize: 25,
      rules: ['squares'],
    };
    const round = generatePrimosRound(config, mulberry32(7));
    expect(round.numbers).toHaveLength(25);
    expect(round.matches.length).toBeGreaterThanOrEqual(2);
    expect(round.numbers.filter((value) => isPerfectSquare(value))).toHaveLength(round.matches.length);
  });
});
