import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  formatDuelNumber,
  generateDuelQuestion,
  type DueloConfig,
  type ResolvedDuelRule,
} from './logic';

const levels = GAMES.find((game) => game.id === 'duelo-de-cifras')!.levels;
const configs = levels.map((level) => level.config as DueloConfig);
// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];


describe('Duelo de Cifras', () => {
  it('hay 300 partidas (30 niveles × 10) con rondas, tiempo y umbrales coherentes', () => {
    expect(configs).toHaveLength(300);
    for (const config of configs) {
      expect(config.rounds).toBeGreaterThanOrEqual(10);
      expect(config.timeLimitMs).toBeGreaterThanOrEqual(30_000);
      expect([2, 3]).toContain(config.count);
      expect(config.timeLimitMs / config.rounds).toBeGreaterThanOrEqual(2500);
      expect(['greater', 'smaller', 'mixed']).toContain(config.rule);
      expect(['integer', 'decimal1', 'decimal2', 'big', 'mixed']).toContain(config.kind);
    }
    expect(configs.some((config) => config.count === 3)).toBe(true);
    expect(configs.some((config) => config.includeNegatives)).toBe(true);
    expect(configs.some((config) => config.kind === 'decimal1')).toBe(true);
    expect(configs.some((config) => config.kind === 'decimal2')).toBe(true);
    expect(configs.some((config) => config.kind === 'big')).toBe(true);
    expect(configs.some((config) => config.kind === 'mixed')).toBe(true);
    levels.forEach((level, index) => {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
      expect(three).toBeLessThanOrEqual(configs[index].rounds * 75);
      expect(three).toBeGreaterThanOrEqual(Math.min((configs[index].rounds * 75) * 0.7, 1000));
    });
  });

  it('cada ronda tiene valores distintos, opciones únicas y la respuesta correcta', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 80; iteration += 1) {
        seed += 1;
        const question = generateDuelQuestion(config, mulberry32(seed));
        expect(question.values).toHaveLength(config.count);
        expect(new Set(question.values).size).toBe(config.count);
        expect(question.labels).toHaveLength(config.count);
        expect(new Set(question.labels).size).toBe(config.count);
        expect(question.options).toHaveLength(config.count);
        expect(new Set(question.options).size).toBe(config.count);
        expect([...question.options].sort()).toEqual([...question.labels].sort());
        expect(question.answerIndex).toBeGreaterThanOrEqual(0);
        expect(question.answerIndex).toBeLessThan(config.count);
        expect(question.options[question.answerIndex]).toBe(
          question.labels[question.values.indexOf(question.answerValue)],
        );
        expect(question.answerValue).toBe(
          question.rule === 'greater'
            ? Math.max(...question.values)
            : Math.min(...question.values),
        );
        expect(question.prompt).toBe(
          question.rule === 'greater' ? '¿Cuál es el mayor?' : '¿Cuál es el menor?',
        );
        if (config.rule !== 'mixed') expect(question.rule).toBe(config.rule);
        // Las etiquetas formateadas respetan el tipo de número.
        question.values.forEach((value, index) => {
          const label = question.labels[index];
          if (config.kind === 'decimal1' || config.kind === 'decimal2') {
            const decimals = label.split(',')[1]?.length ?? 0;
            expect(decimals).toBe(config.kind === 'decimal1' ? 1 : 2);
          }
          if (config.kind === 'integer' || config.kind === 'big') {
            expect(label).not.toContain(',');
          }
          expect(label).not.toContain('-');
          if (value < 0) expect(label.startsWith('−')).toBe(true);
        });
      }
    }
  });

  it('respeta signos, tipos y reglas mixtas', () => {
    const negativeConfig: DueloConfig = {
      rounds: 10,
      timeLimitMs: 40_000,
      rule: 'mixed',
      count: 3,
      kind: 'integer',
      includeNegatives: true,
      maxInt: 99,
    };
    for (let seed = 1; seed <= 100; seed += 1) {
      const question = generateDuelQuestion(negativeConfig, mulberry32(seed));
      expect(question.values.some((value) => value < 0)).toBe(true);
      expect(question.values.some((value) => value > 0)).toBe(true);
      expect(question.values.every(Number.isInteger)).toBe(true);
    }

    const mixedRules = new Set<ResolvedDuelRule>();
    const mixedKinds = new Set<string>();
    for (let seed = 1; seed <= 120; seed += 1) {
      const question = generateDuelQuestion(
        {
          rule: 'mixed',
          count: 3,
          kind: 'mixed',
          includeNegatives: false,
          maxInt: 50,
        },
        mulberry32(seed * 3 + 1),
      );
      mixedRules.add(question.rule);
      for (const label of question.labels) {
        if (label.includes(',')) {
          mixedKinds.add(label.split(',')[1].length === 1 ? 'decimal1' : 'decimal2');
        } else {
          mixedKinds.add(Number(label.replace(/\./g, '')) >= 1000 ? 'big' : 'integer');
        }
      }
    }
    expect(mixedRules.size).toBe(2);
    expect(mixedKinds.size).toBeGreaterThanOrEqual(3);

    for (let seed = 1; seed <= 40; seed += 1) {
      const big = generateDuelQuestion(
        {
          rule: 'greater',
          count: 2,
          kind: 'big',
          includeNegatives: false,
          maxInt: 50,
        },
        mulberry32(seed),
      );
      expect(big.values.every((value) => value >= 1000)).toBe(true);
      expect(big.rule).toBe('greater');
    }
  });

  it('formatea números al estilo español', () => {
    expect(formatDuelNumber(42, 'integer')).toBe('42');
    expect(formatDuelNumber(12345, 'big')).toBe('12.345');
    expect(formatDuelNumber(3.5, 'decimal1')).toBe('3,5');
    expect(formatDuelNumber(3.05, 'decimal2')).toBe('3,05');
    expect(formatDuelNumber(-1234.5, 'decimal1')).toBe('−1.234,5');
  });
});
