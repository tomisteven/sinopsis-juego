import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  applyRecall,
  digitsEqual,
  generateDigits,
  maxScoreCamara,
  RECALL_OPERATIONS,
  resolveOperation,
  roundPointsCamara,
  sequenceLength,
  type CamaraConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'camara-de-digitos')!.levels.map(
  (level) => level.config as CamaraConfig,
);

// Muestra representativa de las 300 partidas (una cada 20 + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Cámara de Dígitos', () => {
  it('hay 300 partidas (30 niveles × 10) con longitudes crecientes y tiempos de exhibición razonables', () => {
    expect(configs).toHaveLength(300);
    for (const config of sampleConfigs) {
      expect(config.rounds).toBeGreaterThanOrEqual(5);
      expect(config.startDigits).toBeGreaterThanOrEqual(4);
      expect(config.step).toBe(1);
      expect(config.showMs).toBeGreaterThanOrEqual(1000);
      expect(config.showMs).toBeLessThanOrEqual(4000);
      expect(sequenceLength(config, config.rounds - 1)).toBeLessThanOrEqual(13);
    }
    expect(configs.some((config) => config.mode === 'forward')).toBe(true);
    expect(configs.some((config) => config.mode === 'reverse')).toBe(true);
    expect(configs.some((config) => config.mode === 'ascending')).toBe(true);
    expect(configs.some((config) => config.mode === 'mixed')).toBe(true);
  });

  it('genera secuencias de dígitos 0-9 de la longitud pedida', () => {
    for (const config of configs) {
      for (let round = 0; round < config.rounds; round += 1) {
        const length = sequenceLength(config, round);
        const digits = generateDigits(length, mulberry32(round * 131 + config.startDigits * 7 + config.showMs));
        expect(digits).toHaveLength(length);
        expect(digits.every((digit) => Number.isInteger(digit) && digit >= 0 && digit <= 9)).toBe(true);
      }
    }
  });

  it('aplica correctamente las transformaciones de recuerdo', () => {
    expect(applyRecall([4, 8, 3, 1], 'forward')).toEqual([4, 8, 3, 1]);
    expect(applyRecall([4, 8, 3, 1], 'reverse')).toEqual([1, 3, 8, 4]);
    expect(applyRecall([9, 2, 7, 2, 0], 'ascending')).toEqual([0, 2, 2, 7, 9]);
    // No muta la secuencia original.
    const original = [3, 1, 2];
    applyRecall(original, 'reverse');
    applyRecall(original, 'ascending');
    expect(original).toEqual([3, 1, 2]);
    expect(digitsEqual([1, 2, 3], [1, 2, 3])).toBe(true);
    expect(digitsEqual([1, 2, 3], [1, 2])).toBe(false);
    expect(digitsEqual([1, 2, 3], [1, 2, 4])).toBe(false);
  });

  it('resuelve el modo mixto entre las tres operaciones', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 80; seed += 1) {
      const op = resolveOperation('mixed', mulberry32(seed));
      expect(RECALL_OPERATIONS).toContain(op);
      seen.add(op);
    }
    expect(seen.size).toBe(3);
    expect(resolveOperation('forward', mulberry32(1))).toBe('forward');
    expect(resolveOperation('reverse', mulberry32(1))).toBe('reverse');
    expect(resolveOperation('ascending', mulberry32(1))).toBe('ascending');
  });

  it('calcula puntos por ronda y puntuación máxima del nivel', () => {
    expect(roundPointsCamara(1, 4)).toBe(68);
    expect(roundPointsCamara(2, 4)).toBe(86);
    expect(roundPointsCamara(1, 5)).toBe(73);
    expect(roundPointsCamara(2, 5)).toBeGreaterThan(roundPointsCamara(1, 5));
    expect(maxScoreCamara(configs[0])).toBe(570);
    expect(maxScoreCamara(configs[configs.length - 1])).toBeGreaterThan(1000);
  });

  it('los umbrales de 3 estrellas son alcanzables pero exigen completar casi todas las rondas', () => {
    const levels = GAMES.find((game) => game.id === 'camara-de-digitos')!.levels;
    levels.forEach((level, index) => {
      const max = maxScoreCamara(configs[index]);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(max);
      expect(three).toBeGreaterThanOrEqual(Math.min(max * 0.85, 1000));
    });
  });
});
