import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  advanceRana,
  createRanaGame,
  frogProgress,
  isFrogOnRoad,
  moveFrog,
  scoreRana,
  trackLength,
  vehicleAt,
  type RanaState,
} from './logic';

describe('Cruce de la Rana', () => {
  it('tiene 300 partidas (30 niveles × 10) con más carriles y velocidad', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.lanes).toBe(4);
    expect(LEVELS[LEVELS.length - 1].config.lanes).toBe(9);
    expect(LEVELS[LEVELS.length - 1].config.tickMs).toBeLessThan(LEVELS[0].config.tickMs);
    for (const level of LEVELS) {
      expect(level.config.lanes).toBeGreaterThanOrEqual(4);
      expect(level.config.lanes).toBeLessThanOrEqual(9);
      expect(level.config.tickMs).toBeGreaterThanOrEqual(280);
      expect(level.config.timeLimitMs).toBeGreaterThan(10_000);
      expect(level.config.carsPerLane).toBeGreaterThanOrEqual(1);
      expect(level.config.carsPerLane).toBeLessThanOrEqual(3);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('genera carriles con vehículos sin superponerse y posiciones reproducibles', () => {
    for (const level of LEVELS.filter((_, index) => index % 25 === 0 || index === 299)) {
      const config = level.config;
      const state = createRanaGame(config);
      expect(state.lanes).toHaveLength(config.lanes);
      expect(state.frogRow).toBe(config.lanes + 1);
      expect(state.startRow).toBe(config.lanes + 1);
      expect(state.goalRow).toBe(0);
      expect(state.frogCol).toBe(Math.floor(config.cols / 2));
      const track = trackLength(config.cols);
      for (const lane of state.lanes) {
        expect(lane.vehicles).toHaveLength(config.carsPerLane);
        const used = new Set<number>();
        for (const vehicle of lane.vehicles) {
          expect(vehicle.pos).toBeGreaterThanOrEqual(0);
          expect(vehicle.pos).toBeLessThan(track);
          for (let part = 0; part < vehicle.len; part += 1) {
            const cell = (vehicle.pos + part) % track;
            expect(used.has(cell)).toBe(false);
            used.add(cell);
          }
        }
      }
      expect(createRanaGame(config)).toEqual(state);
    }
  });

  it('mueve la rana, respeta bordes y gana al llegar a la fila de meta', () => {
    const config = { lanes: 3, cols: 7, tickMs: 500, timeLimitMs: 20_000, carsPerLane: 1, truckChance: 0, slowLaneChance: 1, seed: 4 };
    let state = createRanaGame(config);
    const startCol = state.frogCol;
    state = moveFrog(state, 0, 1);
    expect(state.frogCol).toBe(startCol + 1);
    expect(state.frogRow).toBe(state.startRow);
    state = moveFrog(state, 0, 20);
    expect(state.frogCol).toBe(config.cols - 1);
    state = moveFrog(state, 0, -20);
    expect(state.frogCol).toBe(0);
    state = moveFrog(state, 1, 0);
    expect(state.frogRow).toBe(state.startRow);

    // Sin tráfico en los carriles, subir hasta la meta gana.
    const safe: RanaState = {
      ...state,
      lanes: state.lanes.map((lane) => ({ ...lane, vehicles: [] })),
      frogRow: state.startRow,
      frogCol: 3,
    };
    let walking = safe;
    for (let step = 0; step < config.lanes + 1; step += 1) walking = moveFrog(walking, -1, 0);
    expect(walking.frogRow).toBe(0);
    expect(walking.status).toBe('won');
    expect(frogProgress(walking)).toBe(1);
    expect(frogProgress(state)).toBe(0);
    // Una vez ganado, los movimientos no cambian nada.
    expect(moveFrog(walking, 1, 0)).toBe(walking);
  });

  it('detecta choques al moverse y al avanzar los vehículos', () => {
    const lane = { dir: 1 as const, every: 1 as const, vehicles: [{ pos: 2, len: 2 as const }] };
    expect(vehicleAt(lane, 2, 9)?.pos).toBe(2);
    expect(vehicleAt(lane, 3, 9)?.pos).toBe(2);
    expect(vehicleAt(lane, 4, 9)).toBeNull();

    const state: RanaState = {
      lanes: [lane, { dir: -1, every: 2, vehicles: [{ pos: 2, len: 1 }] }],
      cols: 9,
      frogRow: 2,
      frogCol: 2,
      startRow: 3,
      goalRow: 0,
      ticks: 0,
      status: 'playing',
    };
    // Bajar a la fila 1, columna 2, donde hay un camión: choque inmediato.
    const crash = moveFrog(state, -1, 0);
    expect(crash.status).toBe('lost');
    expect(isFrogOnRoad(crash)).toBe(true);

    // La rana quieta en el carril 2: el auto lento (every 2) avanza recién en el tick 2.
    let moving: RanaState = { ...state, frogRow: 2, frogCol: 0 };
    moving = advanceRana(moving);
    expect(moving.status).toBe('playing');
    expect(moving.lanes[1].vehicles[0].pos).toBe(2);
    moving = advanceRana(moving);
    expect(moving.status).toBe('playing');
    expect(moving.lanes[1].vehicles[0].pos).toBe(1);
    expect(moving.ticks).toBe(2);

    // Avance del carril rápido: el camión pasa de la columna 2..3 a la 3..4.
    const advanced = advanceRana(state);
    expect(advanced.lanes[0].vehicles[0].pos).toBe(3);
    expect(vehicleAt(advanced.lanes[0], 4, 9)?.pos).toBe(3);
    // Si la rana está en la columna 4 del carril 1, el camión la atropella al avanzar.
    const hit: RanaState = { ...state, frogRow: 1, frogCol: 4 };
    expect(advanceRana(hit).status).toBe('lost');
  });

  it('puntúa por tiempo restante y progreso', () => {
    expect(scoreRana({ won: true, remainingMs: 20_000, timeLimitMs: 26_000, progress: 1 })).toBe(1000);
    expect(scoreRana({ won: true, remainingMs: 0, timeLimitMs: 26_000, progress: 1 })).toBe(500);
    expect(scoreRana({ won: true, remainingMs: 7_800, timeLimitMs: 26_000, progress: 1 })).toBe(750);
    expect(scoreRana({ won: false, remainingMs: 0, timeLimitMs: 26_000, progress: 0.5 })).toBe(225);
    expect(scoreRana({ won: false, remainingMs: 0, timeLimitMs: 26_000, progress: 0 })).toBe(0);
  });
});
