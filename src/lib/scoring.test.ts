import { describe, expect, it } from 'vitest';
import {
  playerLevelFromXp,
  starsForScore,
  titleForLevel,
  xpForRun,
  xpNeededForLevel,
} from './scoring';
import { formatClock, formatDuration, formatPercent, localDayKey } from './format';
import { buildDistractors, hashString, mulberry32, mulberry32 as seeded } from './random';

describe('estrellas y XP', () => {
  const targets: [number, number, number] = [300, 600, 900];

  it('asigna estrellas según los umbrales del nivel', () => {
    expect(starsForScore(0, targets)).toBe(0);
    expect(starsForScore(299, targets)).toBe(0);
    expect(starsForScore(300, targets)).toBe(1);
    expect(starsForScore(599, targets)).toBe(1);
    expect(starsForScore(600, targets)).toBe(2);
    expect(starsForScore(899, targets)).toBe(2);
    expect(starsForScore(900, targets)).toBe(3);
    expect(starsForScore(1200, targets)).toBe(3);
  });

  it('calcula la XP como puntuación/10 + 15 por estrella', () => {
    expect(xpForRun(0, 0)).toBe(0);
    expect(xpForRun(850, 3)).toBe(85 + 45);
    expect(xpForRun(-50, 2)).toBe(30);
    expect(xpForRun(499, 1)).toBe(50 + 15);
  });

  it('sube de nivel de forma acumulativa y coherente', () => {
    const level1 = playerLevelFromXp(0);
    expect(level1.level).toBe(1);
    expect(level1.currentXp).toBe(0);
    expect(level1.neededXp).toBe(xpNeededForLevel(1));

    const almost = playerLevelFromXp(level1.neededXp - 1);
    expect(almost.level).toBe(1);

    const level2 = playerLevelFromXp(level1.neededXp);
    expect(level2.level).toBe(2);
    expect(level2.currentXp).toBe(0);

    const level5 = playerLevelFromXp(10_000);
    expect(level5.level).toBeGreaterThan(5);
    expect(level5.progress).toBeGreaterThanOrEqual(0);
    expect(level5.progress).toBeLessThanOrEqual(1);
    expect(level5.neededXp).toBe(xpNeededForLevel(level5.level));
  });

  it('asigna títulos crecientes con el nivel', () => {
    expect(titleForLevel(1)).toBe('Curioso');
    expect(titleForLevel(3)).toBe('Aprendiz');
    expect(titleForLevel(5)).toBe('Estratega');
    expect(titleForLevel(7)).toBe('Mente ágil');
    expect(titleForLevel(9)).toBe('Genio');
    expect(titleForLevel(12)).toBe('Mente Maestra');
    expect(titleForLevel(40)).toBe('Mente Maestra');
  });
});

describe('utilidades de formato', () => {
  it('formatea relojes y duraciones', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(61_000)).toBe('1:01');
    expect(formatClock(120_000)).toBe('2:00');
    expect(formatDuration(8_500)).toBe('8.5 s');
    expect(formatDuration(42_000)).toBe('42 s');
    expect(formatDuration(125_000)).toBe('2:05');
    expect(formatPercent(73.6)).toBe('74%');
  });

  it('genera claves de día local estables', () => {
    expect(localDayKey(new Date(2026, 11, 22, 23, 59))).toBe('2026-12-22');
    expect(localDayKey(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });
});

describe('aleatoriedad y distractores', () => {
  it('el generador con semilla es determinista', () => {
    const a = seeded(12345);
    const b = seeded(12345);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(hashString('sinapsis')).toBe(hashString('sinapsis'));
    expect(hashString('sinapsis')).not.toBe(hashString('sinapsis2'));
  });

  it('construye exactamente 3 distractores únicos, enteros y distintos de la respuesta', () => {
    for (let seed = 1; seed < 150; seed += 1) {
      const rng = mulberry32(seed);
      const answer = seed % 17 === 0 ? 0 : (seed % 101) - 20;
      const distractors = buildDistractors(rng, answer, [answer + 1, answer - 1, answer + 1, -answer], {
        min: -200,
        max: 200,
      });
      expect(distractors).toHaveLength(3);
      expect(new Set(distractors).size).toBe(3);
      for (const value of distractors) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).not.toBe(answer);
      }
    }
  });
});
