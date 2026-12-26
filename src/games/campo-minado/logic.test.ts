import { describe, expect, it } from 'vitest';
import { LEVELS } from './levels';
import {
  createMinasState,
  neighborsOf,
  placeMines,
  remainingMines,
  revealCell,
  scoreMinas,
  toggleFlag,
} from './logic';

describe('Campo Minado', () => {
  it('tiene 300 partidas (30 niveles × 10) con campos y minas crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    expect(LEVELS[0].config.rows).toBe(5);
    expect(LEVELS[LEVELS.length - 1].config.rows).toBe(10);
    expect(LEVELS[LEVELS.length - 1].config.mines).toBeGreaterThan(LEVELS[0].config.mines);
    for (const level of LEVELS) {
      const { rows, cols, mines } = level.config;
      expect(rows).toBeGreaterThanOrEqual(5);
      expect(cols).toBeGreaterThanOrEqual(5);
      expect(mines).toBeGreaterThan(0);
      expect(mines).toBeLessThan(rows * cols - 8);
      expect(level.config.parMs).toBeGreaterThan(0);
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });

  it('coloca las minas lejos de la primera casilla y calcula adyacentes', () => {
    const config = { rows: 5, cols: 5, mines: 4, seed: 77 };
    const safeIndex = 12;
    const placed = placeMines(config, safeIndex);
    expect(placed.mine.filter(Boolean)).toHaveLength(4);
    expect(placed.mine[safeIndex]).toBe(false);
    for (const neighbor of neighborsOf(safeIndex, 5, 5)) {
      expect(placed.mine[neighbor]).toBe(false);
    }
    for (let index = 0; index < 25; index += 1) {
      if (placed.mine[index]) continue;
      const expected = neighborsOf(index, 5, 5).filter((n) => placed.mine[n]).length;
      expect(placed.adjacent[index]).toBe(expected);
      expect(placed.adjacent[index]).toBeGreaterThanOrEqual(0);
      expect(placed.adjacent[index]).toBeLessThanOrEqual(8);
    }
    // Determinista con la misma semilla.
    expect(placeMines(config, safeIndex)).toEqual(placed);
  });

  it('la primera casilla siempre es segura y revela en cascada los ceros', () => {
    const config = { rows: 5, cols: 5, mines: 3, seed: 55 };
    const initial = createMinasState(config);
    expect(initial.started).toBe(false);
    const afterFirst = revealCell(initial, 12, config);
    expect(afterFirst.started).toBe(true);
    expect(afterFirst.status).toBe('playing');
    expect(afterFirst.revealed[12]).toBe(true);
    expect(afterFirst.mine[12]).toBe(false);
    expect(afterFirst.revealedSafe).toBeGreaterThanOrEqual(1);
    // Al tocar una casilla segura con 0 se abren también sus vecinas.
    const zeroIndex = afterFirst.adjacent.findIndex(
      (value, index) => value === 0 && !afterFirst.mine[index] && index !== 12,
    );
    if (zeroIndex >= 0) {
      const opened = revealCell(afterFirst, zeroIndex, config);
      if (!afterFirst.revealed[zeroIndex]) {
        for (const neighbor of neighborsOf(zeroIndex, 5, 5)) {
          if (!opened.mine[neighbor]) expect(opened.revealed[neighbor]).toBe(true);
        }
      }
    }
  });

  it('pierde al pisar una mina, marca banderas y gana al despejar todo', () => {
    const config = { rows: 4, cols: 4, mines: 2, seed: 12 };
    let state = createMinasState(config);
    state = revealCell(state, 0, config);
    expect(state.started).toBe(true);
    const mineIndex = state.mine.findIndex(Boolean);
    expect(mineIndex).toBeGreaterThanOrEqual(0);

    // Marcar una bandera impide revelar esa casilla y descuenta las minas restantes.
    const baseRemaining = remainingMines(state);
    const flagged = toggleFlag(state, mineIndex);
    expect(flagged.flagged[mineIndex]).toBe(true);
    expect(remainingMines(flagged)).toBe(baseRemaining - 1);
    expect(revealCell(flagged, mineIndex, config).revealed[mineIndex]).toBe(false);
    const unflagged = toggleFlag(flagged, mineIndex);
    expect(unflagged.flagged[mineIndex]).toBe(false);

    // Pisar la mina termina la partida y muestra todas las minas.
    const lost = revealCell(unflagged, mineIndex, config);
    expect(lost.status).toBe('lost');
    expect(lost.exploded).toBe(mineIndex);
    expect(lost.mine.every((isMine, index) => !isMine || lost.revealed[index])).toBe(true);
    expect(revealCell(lost, 0, config)).toBe(lost);

    // Despejar todas las casillas seguras gana la partida.
    let winning = createMinasState(config);
    winning = revealCell(winning, 0, config);
    for (let index = 0; index < 16; index += 1) {
      if (!winning.mine[index]) winning = revealCell(winning, index, config);
    }
    expect(winning.status).toBe('won');
    expect(winning.revealedSafe).toBe(winning.totalSafe);
    expect(winning.revealedSafe).toBe(14);
  });

  it('puntúa por velocidad al ganar y por casillas seguras al perder', () => {
    expect(
      scoreMinas({ won: true, elapsedMs: 20_000, parMs: 30_000, revealedSafe: 20, totalSafe: 20 }),
    ).toBe(1000);
    expect(
      scoreMinas({ won: true, elapsedMs: 90_000, parMs: 30_000, revealedSafe: 20, totalSafe: 20 }),
    ).toBe(500);
    expect(
      scoreMinas({ won: true, elapsedMs: 60_000, parMs: 30_000, revealedSafe: 20, totalSafe: 20 }),
    ).toBe(750);
    expect(
      scoreMinas({ won: false, elapsedMs: 10_000, parMs: 30_000, revealedSafe: 10, totalSafe: 20 }),
    ).toBe(225);
    expect(
      scoreMinas({ won: false, elapsedMs: 10_000, parMs: 30_000, revealedSafe: 0, totalSafe: 20 }),
    ).toBe(0);
  });
});
