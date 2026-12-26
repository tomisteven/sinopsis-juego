import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32, type Rng } from '../../lib/random';
import { generateCalculoQuestion, type CalculoConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'calculo-relampago')!.levels.map(
  (level) => level.config as CalculoConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Cálculo Relámpago', () => {
  it('genera preguntas con la respuesta entre las opciones y sin duplicados', () => {
    let seed = 1;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 120; iteration += 1) {
        seed += 1;
        const rng: Rng = mulberry32(seed);
        const question = generateCalculoQuestion(config, rng);
        expect(question.options).toHaveLength(4);
        expect(new Set(question.options).size).toBe(4);
        expect(question.options[question.answerIndex]).toBe(String(question.answer));
        expect(question.options.every((option) => /^-?\d+$/.test(option))).toBe(true);
        expect(question.prompt).toMatch(/[+−×÷]/);
        if (!config.allowNegative) {
          expect(question.answer).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('las operaciones básicas son aritméticamente correctas', () => {
    const config = configs[2]; // sumas, restas, multiplicaciones y divisiones
    for (let seed = 10; seed < 310; seed += 1) {
      const question = generateCalculoQuestion(config, mulberry32(seed));
      const match = question.prompt.match(/^(\d+) ([+−×÷]) (\d+)$/);
      expect(match).not.toBeNull();
      if (!match) continue;
      const a = Number(match[1]);
      const b = Number(match[3]);
      const op = match[2];
      const expected = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
      expect(question.answer).toBe(expected);
    }
  });

  it('las operaciones de dos pasos respetan la precedencia', () => {
    const config = configs[4];
    const twoStep = { ...config, operations: ['twoStepAdd', 'twoStepSub'] as CalculoConfig['operations'] };
    for (let seed = 1; seed < 100; seed += 1) {
      const question = generateCalculoQuestion(twoStep, mulberry32(seed));
      const match = question.prompt.match(/^(\d+) × (\d+) ([+−]) (\d+)$/);
      expect(match).not.toBeNull();
      if (!match) continue;
      const a = Number(match[1]);
      const b = Number(match[2]);
      const op = match[3];
      const c = Number(match[4]);
      expect(question.answer).toBe(op === '+' ? a * b + c : a * b - c);
    }
  });
});
