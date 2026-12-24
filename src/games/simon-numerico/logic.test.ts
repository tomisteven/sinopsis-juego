import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  appendSimonStep,
  createSimonSequence,
  maxScoreSimon,
  roundPoints,
  type SimonConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'simon-numerico')!.levels.map(
  (level) => level.config as SimonConfig,
);

describe('Simón Numérico', () => {
  it('las secuencias usan solo paneles válidos y crecen de uno en uno', () => {
    for (const config of configs) {
      const initial = createSimonSequence(config.startLength, config.pads, mulberry32(11));
      expect(initial).toHaveLength(config.startLength);
      expect(initial.every((pad) => Number.isInteger(pad) && pad >= 0 && pad < config.pads)).toBe(true);

      let sequence = initial;
      for (let round = 1; round < config.rounds; round += 1) {
        const next = appendSimonStep(sequence, config.pads, mulberry32(round + 50));
        expect(next).toHaveLength(sequence.length + 1);
        expect(next.slice(0, sequence.length)).toEqual(sequence);
        expect(next[next.length - 1]).toBeGreaterThanOrEqual(0);
        expect(next[next.length - 1]).toBeLessThan(config.pads);
        sequence = next;
      }
    }
  });

  it('la puntuación por ronda crece con la ronda y la longitud', () => {
    expect(roundPoints(1, 3)).toBe(80);
    expect(roundPoints(5, 7)).toBe(200);
    expect(roundPoints(2, 4)).toBeGreaterThan(roundPoints(1, 4));
    expect(roundPoints(1, 5)).toBeGreaterThan(roundPoints(1, 4));
  });

  it('la puntuación máxima coincide con completar todas las rondas', () => {
    expect(maxScoreSimon(configs[0])).toBe(700);
    expect(maxScoreSimon(configs[configs.length - 1])).toBeGreaterThan(1000);
    expect(
      maxScoreSimon({ pads: 4, startLength: 4, rounds: 5, flashMs: 400, gapMs: 200 }),
    ).toBe(725);
    expect(
      maxScoreSimon({ pads: 6, startLength: 4, rounds: 6, flashMs: 330, gapMs: 140 }),
    ).toBe(960);
  });
});
