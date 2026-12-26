import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  DEFENSA_COLS,
  DEFENSA_MAPS,
  DEFENSA_ROWS,
  TORRE_TYPES,
  cellCoords,
  cellIndex,
  createDefensa,
  padsForMap,
  pathForMap,
  pathPointAt,
  placeTower,
  scoreDefensa,
  startWave,
  tickDefensa,
} from './logic';

describe('Defensa del Portal', () => {
  it('tiene 300 partidas (30 niveles × 10) con oleadas y enemigos crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.waves).toBe(3);
    expect(LEVELS[LEVELS.length - 1].config.waves).toBeGreaterThanOrEqual(6);
    expect(LEVELS[LEVELS.length - 1].config.enemyHp).toBeGreaterThan(LEVELS[0].config.enemyHp);
    for (const level of LEVELS) {
      expect(level.config.map).toBeGreaterThanOrEqual(0);
      expect(level.config.map).toBeLessThanOrEqual(2);
      expect(level.config.waves).toBeGreaterThanOrEqual(3);
      expect(level.config.enemiesPerWave).toBeGreaterThanOrEqual(3);
      expect(level.config.gold).toBeGreaterThan(100);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('define mapas conexos de entrada a salida y casillas de torre válidas', () => {
    for (let mapIndex = 0; mapIndex < DEFENSA_MAPS.length; mapIndex += 1) {
      const path = pathForMap(mapIndex as 0 | 1 | 2);
      expect(path[0][1]).toBe(0);
      expect(path[path.length - 1][1]).toBe(DEFENSA_COLS - 1);
      const seen = new Set<number>();
      for (let i = 0; i < path.length; i += 1) {
        const [row, col] = path[i];
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(DEFENSA_ROWS);
        expect(col).toBeGreaterThanOrEqual(0);
        expect(col).toBeLessThan(DEFENSA_COLS);
        expect(seen.has(cellIndex(row, col))).toBe(false);
        seen.add(cellIndex(row, col));
        if (i > 0) {
          const [prevRow, prevCol] = path[i - 1];
          expect(Math.abs(prevRow - row) + Math.abs(prevCol - col)).toBe(1);
        }
      }
      const pads = padsForMap(mapIndex as 0 | 1 | 2);
      expect(pads.length).toBeGreaterThan(6);
      expect(new Set(pads).size).toBe(pads.length);
      for (const pad of pads) {
        expect(seen.has(pad)).toBe(false);
        const [row, col] = cellCoords(pad);
        const adjacentToPath = path.some(
          ([pr, pc]) => Math.abs(pr - row) + Math.abs(pc - col) === 1,
        );
        expect(adjacentToPath).toBe(true);
      }
      // Interpolación dentro del tablero.
      for (const progress of [0, 0.5, 2.25, path.length - 1]) {
        const [row, col] = pathPointAt(path, progress);
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThanOrEqual(DEFENSA_ROWS - 1);
        expect(col).toBeGreaterThanOrEqual(0);
        expect(col).toBeLessThanOrEqual(DEFENSA_COLS - 1);
      }
    }
  });

  it('coloca torres solo en casillas libres, con oro suficiente', () => {
    const config = LEVELS[0].config;
    const state = createDefensa(config);
    const pads = padsForMap(config.map);
    const first = placeTower(state, pads[0], 'arquero', config);
    expect(first.placed).toBe(true);
    expect(first.state.gold).toBe(config.gold - TORRE_TYPES.arquero.cost);
    expect(first.state.towers).toHaveLength(1);
    // No se puede construir dos veces en la misma casilla ni fuera de las casillas permitidas.
    expect(placeTower(first.state, pads[0], 'hielo', config).placed).toBe(false);
    const pathCell = cellIndex(pathForMap(config.map)[0][0], pathForMap(config.map)[0][1]);
    expect(placeTower(first.state, pathCell, 'arquero', config).placed).toBe(false);
    // Sin oro suficiente no se coloca.
    const broke = { ...first.state, gold: 10 };
    expect(placeTower(broke, pads[1], 'arquero', config).placed).toBe(false);
  });

  it('las oleadas avanzan, las torres dañan y el portal pierde vidas sin defensas', () => {
    const config = LEVELS[0].config;
    let state = createDefensa(config);
    state = startWave(state, config);
    expect(state.phase).toBe('wave');
    const afterFirstTick = tickDefensa(state, config);
    expect(afterFirstTick.enemies.length).toBeGreaterThanOrEqual(1);
    expect(afterFirstTick.tick).toBe(1);
    expect(afterFirstTick.spawnLeft).toBe(config.enemiesPerWave - 1);

    // Con torres bien ubicadas, el oro y las bajas aumentan con el tiempo.
    let defended = createDefensa({ ...config, gold: 2000, enemyHp: 12 });
    const pads = padsForMap(config.map);
    for (let i = 0; i < Math.min(8, pads.length); i += 1) {
      defended = placeTower(defended, pads[i], i % 3 === 1 ? 'canon' : 'arquero', config).state;
    }
    defended = startWave(defended, config);
    let sawKill = false;
    for (let i = 0; i < 400 && defended.phase === 'wave'; i += 1) {
      const beforeKills = defended.kills;
      defended = tickDefensa(defended, config);
      if (defended.kills > beforeKills) sawKill = true;
    }
    expect(sawKill).toBe(true);
    expect(defended.kills).toBeGreaterThan(0);
    expect(defended.phase === 'prep' || defended.phase === 'won').toBe(true);

    // Sin torres, el portal termina cayendo.
    let helpless = startWave(createDefensa({ ...config, waves: 1, enemiesPerWave: 5, lives: 2 }), config);
    let guard = 0;
    while (helpless.phase === 'wave' && guard < 3000) {
      helpless = tickDefensa(helpless, config);
      guard += 1;
    }
    expect(helpless.phase).toBe('lost');
    expect(helpless.lives).toBe(0);
  });

  it('se puede ganar una partida completa y la puntuación depende de las vidas', () => {
    const config = { ...LEVELS[0].config, map: 0 as const, waves: 2, enemiesPerWave: 2, enemyHp: 8, enemySpeed: 1, gold: 1200, lives: 5 };
    let state = createDefensa(config);
    const pads = padsForMap(config.map);
    for (let i = 0; i < Math.min(6, pads.length); i += 1) {
      state = placeTower(state, pads[i], i % 2 === 0 ? 'arquero' : 'canon', config).state;
    }
    let guard = 0;
    while (state.phase !== 'won' && state.phase !== 'lost' && guard < 4000) {
      if (state.phase === 'prep') state = startWave(state, config);
      state = tickDefensa(state, config);
      guard += 1;
    }
    expect(state.phase).toBe('won');
    expect(state.kills).toBe(4);
    expect(state.wave).toBe(2);

    expect(scoreDefensa({ won: true, lives: 5, maxLives: 5, kills: 4, totalEnemies: 4 })).toBe(1000);
    expect(scoreDefensa({ won: true, lives: 2, maxLives: 5, kills: 4, totalEnemies: 4 })).toBe(700);
    expect(scoreDefensa({ won: false, lives: 0, maxLives: 5, kills: 2, totalEnemies: 4 })).toBe(225);
    expect(scoreDefensa({ won: false, lives: 0, maxLives: 5, kills: 0, totalEnemies: 4 })).toBe(0);
  });
});
