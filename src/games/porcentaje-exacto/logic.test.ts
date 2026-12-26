import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { generatePorcentajeQuestion, type PorcentajeConfig, type PorcentajeKind } from './logic';

const configs = LEVELS.map((level) => level.config);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


describe('Porcentaje Exacto', () => {
  it('tiene 300 partidas (30 niveles × 10) con rondas y tiempos crecientes', () => {
    expect(configs).toHaveLength(300);
    expect(configs[0].rounds).toBe(10);
    expect(configs[configs.length - 1].rounds).toBe(24);
    expect(configs[configs.length - 1].timeLimitMs).toBeGreaterThan(configs[0].timeLimitMs);
    const kinds = new Set(configs.flatMap((config) => config.kinds));
    expect([...kinds].sort()).toEqual(['discount', 'increase', 'percentOf', 'reverse']);
  });

  it('genera preguntas con respuesta entera y cuatro opciones únicas', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 30; iteration += 1) {
        seed += 1;
        const question = generatePorcentajeQuestion(config, mulberry32(seed * 97 + 3));
        expect(question.prompt.length).toBeGreaterThan(8);
        expect(config.kinds).toContain(question.kind);
        expect(Number.isInteger(question.answer)).toBe(true);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.options).toHaveLength(4);
        expect(new Set(question.options).size).toBe(4);
        expect(question.options[question.answerIndex]).toBe(String(question.answer));
      }
    }
  });

  it('calcula bien cada tipo de porcentaje', () => {
    const make = (kind: PorcentajeKind, percents: number[]) =>
      generatePorcentajeQuestion(
        { maxNumber: 100, percents, kinds: [kind] },
        mulberry32(42),
      );
    const percentOf = make('percentOf', [25]);
    const base = Number(/de (\d+)/.exec(percentOf.prompt)![1]);
    expect(percentOf.answer).toBe((base * 25) / 100);

    const discount = make('discount', [50]);
    const price = Number(/cuesta \$(\d+)/.exec(discount.prompt)![1]);
    expect(discount.answer).toBe(price / 2);

    const increase = make('increase', [50]);
    const price2 = Number(/cuesta \$(\d+)/.exec(increase.prompt)![1]);
    expect(increase.answer).toBe(price2 * 1.5);

    const reverse = make('reverse', [25]);
    const match = /porcentaje de (\d+) es (\d+)/.exec(reverse.prompt)!;
    expect(Number(match[2]) / Number(match[1])).toBeCloseTo(reverse.answer / 100, 5);
  });

  it('los niveles tienen umbrales crecientes y alcanzables', () => {
    for (const level of LEVELS) {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(level.config.rounds * 75);
    }
  });

  it('tolera configuraciones mínimas sin colgarse', () => {
    const config: PorcentajeConfig = {
      rounds: 1,
      timeLimitMs: 10_000,
      maxNumber: 20,
      percents: [100],
      kinds: ['percentOf', 'discount', 'increase', 'reverse'],
    };
    for (let seed = 1; seed <= 30; seed += 1) {
      const question = generatePorcentajeQuestion(config, mulberry32(seed));
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
    }
  });
});
