import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { generateCazaRound, scoreCaza, type CazaConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'caza-numeros')!.levels.map(
  (level) => level.config as CazaConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

function matchesRule(rule: string, challenge: string, value: number, allValues: number[]): boolean {
  switch (rule) {
    case 'exact':
      return value === Number(challenge.replace('Toca el ', ''));
    case 'max':
      return value === Math.max(...allValues);
    case 'min':
      return value === Math.min(...allValues);
    case 'multiple': {
      const divisor = Number(challenge.replace('Toca el múltiplo de ', ''));
      return value % divisor === 0;
    }
    case 'onlyEven':
      return value % 2 === 0;
    case 'onlyOdd':
      return value % 2 !== 0;
    default:
      return false;
  }
}

describe('Caza Números', () => {
  it('en cada ronda exactamente una tarjeta cumple el objetivo', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 100; iteration += 1) {
        seed += 1;
        const round = generateCazaRound(config, mulberry32(seed));
        expect(round.cards).toHaveLength(Math.min(config.activeCount, config.holes));
        expect(round.cards.length).toBeGreaterThanOrEqual(2);
        const values = round.cards.map((card) => card.value);
        const holes = round.cards.map((card) => card.hole);
        expect(new Set(values).size).toBe(values.length);
        expect(new Set(holes).size).toBe(holes.length);
        expect(holes.every((hole) => hole >= 0 && hole < config.holes)).toBe(true);
        expect(values.every((value) => value >= 1 && value <= config.maxValue)).toBe(true);

        const matching = round.cards.filter((card) =>
          matchesRule(round.rule, round.challenge, card.value, values),
        );
        expect(matching).toHaveLength(1);
        expect(matching[0].hole).toBe(round.targetHole);
        expect(matching[0].value).toBe(round.targetValue);
        expect(round.cards.some((card) => card.hole === round.targetHole)).toBe(true);
      }
    }
  });

  it('las reglas de múltiplos usan divisores válidos y no triviales', () => {
    const config: CazaConfig = { ...configs[2], rules: ['multiple'], activeCount: 6 };
    for (let seed = 1; seed <= 100; seed += 1) {
      const round = generateCazaRound(config, mulberry32(seed));
      const divisor = Number(round.challenge.replace('Toca el múltiplo de ', ''));
      expect(divisor).toBeGreaterThanOrEqual(2);
      expect(divisor).toBeLessThanOrEqual(9);
      expect(round.targetValue % divisor).toBe(0);
      expect(round.cards.filter((card) => card.value % divisor === 0)).toHaveLength(1);
    }
  });

  it('las reglas de paridad dejan un único intruso', () => {
    const evenConfig: CazaConfig = { ...configs[4], rules: ['onlyEven'], activeCount: 7 };
    const oddConfig: CazaConfig = { ...configs[4], rules: ['onlyOdd'], activeCount: 7 };
    for (let seed = 1; seed <= 80; seed += 1) {
      const evenRound = generateCazaRound(evenConfig, mulberry32(seed));
      expect(evenRound.cards.filter((card) => card.value % 2 === 0)).toHaveLength(1);
      expect(evenRound.targetValue % 2).toBe(0);

      const oddRound = generateCazaRound(oddConfig, mulberry32(seed + 500));
      expect(oddRound.cards.filter((card) => card.value % 2 !== 0)).toHaveLength(1);
      expect(oddRound.targetValue % 2).toBe(1);
    }
  });

  it('la puntuación normaliza a 1000 y penaliza los errores', () => {
    expect(scoreCaza({ hits: 0, errors: 0, parHits: 13 })).toBe(0);
    expect(scoreCaza({ hits: 13, errors: 0, parHits: 13 })).toBe(1000);
    expect(scoreCaza({ hits: 13, errors: 2, parHits: 13 })).toBe(930);
    expect(scoreCaza({ hits: 30, errors: 0, parHits: 13 })).toBe(1000);
    expect(scoreCaza({ hits: 1, errors: 5, parHits: 13 })).toBe(0);
    expect(scoreCaza({ hits: 13, errors: 0, parHits: 0 })).toBe(0);
  });
});
