import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  evaluateGuess,
  generateSecret,
  scoreCodigoSolve,
  type CodigoConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'codigo-secreto')!.levels.map(
  (level) => level.config as CodigoConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Código Secreto', () => {
  it('genera secretos con dígitos únicos dentro del rango permitido', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 80; seed += 1) {
        const secret = generateSecret(config, mulberry32(seed));
        expect(secret).toHaveLength(config.length);
        expect(new Set(secret).size).toBe(config.length);
        for (const digit of secret) {
          expect(digit).toBeGreaterThanOrEqual(1);
          expect(digit).toBeLessThanOrEqual(config.maxDigit);
          expect(Number.isInteger(digit)).toBe(true);
        }
      }
    }
  });

  it('evalúa exactos, desubicados y ausentes correctamente', () => {
    expect(evaluateGuess([1, 2, 3], [1, 2, 3])).toEqual({
      exact: 3,
      misplaced: 0,
      absent: 0,
      marks: ['exact', 'exact', 'exact'],
    });
    expect(evaluateGuess([1, 2, 3], [3, 2, 1])).toEqual({
      exact: 1,
      misplaced: 2,
      absent: 0,
      marks: ['misplaced', 'exact', 'misplaced'],
    });
    expect(evaluateGuess([1, 2, 3], [4, 5, 6])).toEqual({
      exact: 0,
      misplaced: 0,
      absent: 3,
      marks: ['absent', 'absent', 'absent'],
    });
    expect(evaluateGuess([4, 2, 6, 1], [4, 6, 3, 1])).toEqual({
      exact: 2,
      misplaced: 1,
      absent: 1,
      marks: ['exact', 'misplaced', 'absent', 'exact'],
    });
  });

  it('las pistas nunca mienten: exactos + desubicados = dígitos presentes', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const rng = mulberry32(seed);
      const secret = generateSecret({ length: 4, maxDigit: 9 }, rng);
      // Un intento sin repetir dígitos, como los que permite la interfaz.
      const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((digit) => !secret.includes(digit));
      const guess = secret.map((digit, index) => (index % 2 === 0 ? digit : pool[index] ?? 9 - index));
      const evaluation = evaluateGuess(secret, guess);
      expect(evaluation.exact + evaluation.misplaced + evaluation.absent).toBe(4);
      expect(evaluation.marks.filter((mark) => mark === 'exact')).toHaveLength(evaluation.exact);
      expect(evaluation.marks.filter((mark) => mark === 'misplaced')).toHaveLength(evaluation.misplaced);
    }
  });

  it('puntúa mejor resolver con menos intentos y más tiempo restante', () => {
    expect(scoreCodigoSolve(8, 1, 1)).toBe(1200);
    expect(scoreCodigoSolve(8, 4, 0.5)).toBe(850);
    expect(scoreCodigoSolve(8, 8, 0)).toBe(400);
    expect(scoreCodigoSolve(7, 2, 0.6)).toBe(400 + 500 + 60);
    expect(scoreCodigoSolve(8, 1, 1)).toBeGreaterThan(scoreCodigoSolve(8, 2, 1));
    expect(scoreCodigoSolve(8, 3, 0.9)).toBeGreaterThan(scoreCodigoSolve(8, 3, 0.2));
    expect(scoreCodigoSolve(8, 99, -5)).toBe(400);
  });
});
