import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import {
  FALSE_START_PENALTY,
  planReaction,
  previewReflejoScore,
  reactionScore,
  summarizeReflejo,
  type ReflejoConfig,
} from './logic';

const configs = GAMES.find((game) => game.id === 'reflejo-verde')!.levels.map(
  (level) => level.config as ReflejoConfig,
);

// Muestra representativa de las 300 partidas (una cada 20 + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

describe('Reflejo Verde', () => {
  it('planifica esperas dentro del rango y cebos que nunca pisan el verde', () => {
    for (const config of sampleConfigs) {
      for (let seed = 1; seed <= 100; seed += 1) {
        const plan = planReaction(config, mulberry32(seed));
        expect(plan.waitMs).toBeGreaterThanOrEqual(config.waitMinMs);
        expect(plan.waitMs).toBeLessThanOrEqual(config.waitMaxMs);
        if (plan.decoyAtMs !== null) {
          expect(config.decoyChance).toBeGreaterThan(0);
          expect(plan.decoyMs).toBe(config.decoyMs);
          expect(plan.decoyAtMs).toBeGreaterThanOrEqual(200);
          expect(plan.decoyAtMs + plan.decoyMs).toBeLessThanOrEqual(plan.waitMs - 250);
        } else {
          expect(plan.decoyMs).toBe(0);
        }
      }
    }
  });

  it('los niveles sin cebos nunca generan avisos ámbar', () => {
    for (const config of sampleConfigs.filter((item) => item.decoyChance === 0)) {
      for (let seed = 1; seed <= 50; seed += 1) {
        expect(planReaction(config, mulberry32(seed)).decoyAtMs).toBeNull();
      }
    }
  });

  it('convierte tiempos de reacción en puntos de forma monótona', () => {
    expect(reactionScore(0)).toBe(1000);
    expect(reactionScore(200)).toBe(1000);
    expect(reactionScore(300)).toBe(840);
    expect(reactionScore(500)).toBe(520);
    expect(reactionScore(700)).toBe(200);
    expect(reactionScore(900)).toBe(0);
    expect(reactionScore(150)).toBeGreaterThan(reactionScore(250));
    expect(reactionScore(400)).toBeGreaterThan(reactionScore(600));
  });

  it('resume la partida: media de rondas menos penalización por salidas falsas', () => {
    expect(summarizeReflejo([200, 200, 200, 200])).toMatchObject({
      score: 1000,
      falseStarts: 0,
      averageMs: 200,
      bestMs: 200,
    });

    const withFalseStart = summarizeReflejo([null, 200, 200, 200]);
    expect(withFalseStart.falseStarts).toBe(1);
    expect(withFalseStart.score).toBe(750 - FALSE_START_PENALTY);
    expect(withFalseStart.averageMs).toBe(200);
    expect(withFalseStart.bestMs).toBe(200);

    const allFalseStarts = summarizeReflejo([null, null, null, null]);
    expect(allFalseStarts.score).toBe(0);
    expect(allFalseStarts.averageMs).toBeNull();
    expect(allFalseStarts.bestMs).toBeNull();

    expect(summarizeReflejo([]).score).toBe(0);
    expect(previewReflejoScore([null, 200, 200, 200])).toBe(withFalseStart.score);
    expect(previewReflejoScore([500, 500])).toBe(520);
  });
});
