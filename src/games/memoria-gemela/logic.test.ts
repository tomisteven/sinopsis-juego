import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { createDeck, MEMORY_SYMBOLS, scoreMemoria, type MemoriaConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'memoria-gemela')!.levels.map(
  (level) => level.config as MemoriaConfig,
);

// Muestra representativa de las 300 partidas (una cada 20 + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Memoria Gemela', () => {
  it('crea un mazo con parejas exactas, ids únicos y símbolos distintos', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 30; seed += 1) {
        const deck = createDeck(config.pairs, mulberry32(seed));
        expect(deck).toHaveLength(config.pairs * 2);
        expect(new Set(deck.map((card) => card.id)).size).toBe(deck.length);
        const counts = new Map<string, number>();
        for (const card of deck) counts.set(card.symbol, (counts.get(card.symbol) ?? 0) + 1);
        expect(counts.size).toBe(config.pairs);
        expect([...counts.values()].every((count) => count === 2)).toBe(true);
        expect(deck.every((card) => MEMORY_SYMBOLS.includes(card.symbol))).toBe(true);
        const pairKeys = new Map<number, string>();
        for (const card of deck) {
          const existing = pairKeys.get(card.pairKey);
          if (existing) expect(existing).toBe(card.symbol);
          else pairKeys.set(card.pairKey, card.symbol);
        }
        expect(pairKeys.size).toBe(config.pairs);
      }
    }
  });

  it('puntúa entre 300 y 1000 según movimientos y tiempo', () => {
    const perfect = scoreMemoria({
      pairs: 8,
      moves: 8,
      maxMoves: 22,
      timeLimitMs: 60_000,
      remainingMs: 60_000,
    });
    expect(perfect).toBe(1000);

    const worst = scoreMemoria({
      pairs: 8,
      moves: 22,
      maxMoves: 22,
      timeLimitMs: 60_000,
      remainingMs: 0,
    });
    expect(worst).toBe(300);

    const mid = scoreMemoria({
      pairs: 8,
      moves: 12,
      maxMoves: 22,
      timeLimitMs: 60_000,
      remainingMs: 30_000,
    });
    expect(mid).toBeGreaterThan(300);
    expect(mid).toBeLessThan(1000);

    const fewerMoves = scoreMemoria({
      pairs: 8,
      moves: 9,
      maxMoves: 22,
      timeLimitMs: 60_000,
      remainingMs: 30_000,
    });
    expect(fewerMoves).toBeGreaterThan(mid);

    const moreTime = scoreMemoria({
      pairs: 8,
      moves: 12,
      maxMoves: 22,
      timeLimitMs: 60_000,
      remainingMs: 45_000,
    });
    expect(moreTime).toBeGreaterThan(mid);
  });
});
