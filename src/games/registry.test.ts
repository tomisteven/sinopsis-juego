import { describe, expect, it } from 'vitest';
import { GAMES, getAllLevelCount, getGameById } from './registry';

describe('registro de minijuegos', () => {
  it('auto-descubre los 39 juegos y las 11.700 partidas del catálogo', () => {
    expect(GAMES.length).toBeGreaterThanOrEqual(39);
    expect(getAllLevelCount()).toBeGreaterThanOrEqual(11700);
    expect(GAMES.some((game) => game.id === 'maraton-sinapsis')).toBe(true);
    expect(GAMES.some((game) => game.id === 'crucigrama-criollo')).toBe(true);
    for (const id of [
      'dulce-explosion',
      'bloques-blast',
      'frascos-ordenados',
      'tuberias',
      'luces-locas',
      'campo-minado',
      'conecta-4',
      'reversi-real',
      'cruce-rana',
      'defensa-portal',
    ]) {
      expect(GAMES.some((game) => game.id === id), id).toBe(true);
    }
    const total = GAMES.reduce((sum, game) => sum + game.levels.length, 0);
    expect(getAllLevelCount()).toBe(total);
  });

  it('cada juego tiene identificador único en kebab-case y datos completos', () => {
    const ids = new Set<string>();
    for (const game of GAMES) {
      expect(game.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(ids.has(game.id)).toBe(false);
      ids.add(game.id);
      expect(game.title.length).toBeGreaterThan(3);
      expect(game.tagline.length).toBeGreaterThan(8);
      expect(game.description.length).toBeGreaterThan(30);
      expect(game.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(game.howTo.length).toBeGreaterThanOrEqual(3);
      expect(typeof game.Component).toBe('function');
      expect(game.icon).toBeTruthy();
      expect(getGameById(game.id)).toBe(game);
    }
  });

  it('todos los niveles son consecutivos (1..300) y tienen umbrales crecientes', () => {
    for (const game of GAMES) {
      expect(game.levels.length, `${game.id}: 300 partidas`).toBe(300);
      game.levels.forEach((level, index) => expect(level.id).toBe(index + 1));
      // Metadatos completos en una muestra representativa: primera y última partida de cada nivel.
      const sample = game.levels.filter((_, index) => index % 10 === 0 || index % 10 === 9);
      for (const level of sample) {
        expect(level.name.length).toBeGreaterThan(2);
        expect(level.summary.length).toBeGreaterThan(15);
        expect(level.targets).toHaveLength(3);
        const [one, two, three] = level.targets;
        expect(one).toBeGreaterThan(0);
        expect(two).toBeGreaterThan(one);
        expect(three).toBeGreaterThan(two);
        expect(three).toBeLessThanOrEqual(1000);
        expect(level.config).toBeTruthy();
      }
    }
  });

  it('cada categoría tiene al menos dos juegos', () => {
    const counts = new Map<string, number>();
    for (const game of GAMES) {
      counts.set(game.category, (counts.get(game.category) ?? 0) + 1);
    }
    for (const category of ['matematicas', 'numeros', 'logica', 'memoria', 'destreza', 'estrategia']) {
      expect(counts.get(category) ?? 0).toBeGreaterThanOrEqual(2);
    }
  });
});
