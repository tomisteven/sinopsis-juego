import { describe, expect, it } from 'vitest';
import { getDailyChallenge } from './daily';
import { GAMES } from '../games/registry';

describe('reto del día', () => {
  it('es determinista para un mismo día', () => {
    const date = new Date(2026, 11, 22, 9, 30);
    const a = getDailyChallenge(date);
    const b = getDailyChallenge(new Date(2026, 11, 22, 23, 59));
    expect(a.dayKey).toBe('2026-12-22');
    expect(a.game.id).toBe(b.game.id);
    expect(a.level.id).toBe(b.level.id);
  });

  it('siempre elige un juego y un nivel existentes', () => {
    for (let day = 1; day <= 60; day += 1) {
      const challenge = getDailyChallenge(new Date(2026, 0, day));
      const game = GAMES.find((item) => item.id === challenge.game.id);
      expect(game).toBeDefined();
      expect(game?.levels.some((level) => level.id === challenge.level.id)).toBe(true);
    }
  });

  it('varía de un día a otro', () => {
    const picks = new Set<string>();
    for (let day = 1; day <= 30; day += 1) {
      const challenge = getDailyChallenge(new Date(2026, 1, day));
      picks.add(`${challenge.game.id}:${challenge.level.id}`);
    }
    expect(picks.size).toBeGreaterThan(8);
  });
});
