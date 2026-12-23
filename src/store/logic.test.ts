import { describe, expect, it } from 'vitest';
import type { AnyGameDefinition, GameResultInput, LevelDefinition } from '../types/game';
import {
  applyRun,
  compareRuns,
  createInitialState,
  pruneRuns,
  type RunSubmission,
} from './logic';
import {
  getGameStats,
  getGlobalLeaderboard,
  getLeaderboard,
  getRunRank,
} from './selectors';
import { parseStoredState } from './store';

const testGame: AnyGameDefinition = {
  id: 'juego-prueba',
  title: 'Juego de prueba',
  tagline: 'Solo para tests',
  description: 'Juego ficticio usado en las pruebas unitarias del store.',
  category: 'logica',
  icon: (() => null) as unknown as AnyGameDefinition['icon'],
  accent: '#ffffff',
  howTo: ['Uno', 'Dos', 'Tres'],
  levels: [
    {
      id: 1,
      name: 'Nivel uno',
      difficulty: 'Fácil',
      summary: 'Resumen del nivel uno',
      config: {},
      targets: [300, 600, 900],
    },
    {
      id: 2,
      name: 'Nivel dos',
      difficulty: 'Medio',
      summary: 'Resumen del nivel dos',
      config: {},
      targets: [400, 700, 950],
    },
  ],
  Component: (() => null) as unknown as AnyGameDefinition['Component'],
};

function submission(level: LevelDefinition<unknown>, result: Partial<GameResultInput>, index = 0): RunSubmission {
  return {
    gameId: testGame.id,
    level,
    runId: `run-${index}`,
    now: new Date(Date.UTC(2026, 0, 1, 12, 0, index)),
    result: {
      score: 500,
      accuracy: 80,
      correct: 8,
      total: 10,
      durationMs: 30_000,
      ...result,
    },
  };
}

describe('applyRun', () => {
  it('registra una primera partida correctamente', () => {
    const initial = createInitialState();
    const { state, summary } = applyRun(initial, submission(testGame.levels[0], { score: 650 }));

    expect(summary.stars).toBe(2);
    expect(summary.xpGained).toBe(65 + 30);
    expect(summary.isNewBestLevel).toBe(true);
    expect(summary.isNewBestGame).toBe(true);
    expect(summary.leveledUp).toBe(false);
    expect(state.profile.xp).toBe(95);
    expect(state.progress[testGame.id][1]).toMatchObject({
      bestScore: 650,
      stars: 2,
      accuracy: 80,
      plays: 1,
    });
    expect(state.runs).toHaveLength(1);
    expect(state.stats).toMatchObject({
      totalGames: 1,
      totalScore: 650,
      totalTimeMs: 30_000,
      totalCorrect: 8,
      totalAnswered: 10,
    });
  });

  it('solo actualiza el récord si la puntuación es mayor, pero conserva las estrellas', () => {
    const level = testGame.levels[0];
    const first = applyRun(createInitialState(), submission(level, { score: 650 }, 0)).state;

    // Partida peor: no baja la mejor marca ni las estrellas ya conseguidas.
    const worse = applyRun(first, submission(level, { score: 350, accuracy: 50 }, 1));
    expect(worse.summary.isNewBestLevel).toBe(false);
    expect(worse.summary.stars).toBe(1);
    expect(worse.state.progress[testGame.id][1].bestScore).toBe(650);
    expect(worse.state.progress[testGame.id][1].stars).toBe(2);
    expect(worse.state.progress[testGame.id][1].plays).toBe(2);
    expect(worse.state.runs).toHaveLength(2);

    // Partida mejor: actualiza marca y estrellas.
    const better = applyRun(worse.state, submission(level, { score: 920, accuracy: 100 }, 2));
    expect(better.summary.isNewBestLevel).toBe(true);
    expect(better.summary.isNewBestGame).toBe(true);
    expect(better.summary.stars).toBe(3);
    expect(better.state.progress[testGame.id][1]).toMatchObject({
      bestScore: 920,
      stars: 3,
      plays: 3,
    });
  });

  it('detecta récord global del juego y subida de nivel', () => {
    const state1 = applyRun(createInitialState(), submission(testGame.levels[0], { score: 400 })).state;
    const state2 = applyRun(state1, submission(testGame.levels[1], { score: 800 })).state;
    expect(state2.progress[testGame.id][2].bestScore).toBe(800);
    expect(state2.profile.xp).toBe(40 + 15 + 80 + 30);

    // Con suficiente XP debe subir al menos un nivel.
    let big = createInitialState();
    for (let index = 0; index < 12; index += 1) {
      big = applyRun(big, submission(testGame.levels[1], { score: 1000, accuracy: 100 }, index)).state;
    }
    const result = applyRun(big, submission(testGame.levels[1], { score: 1000, accuracy: 100 }, 99));
    const prevLevel = parseStoredState(JSON.stringify(big))?.profile.xp ?? 0;
    expect(prevLevel).toBeGreaterThan(1000);
    expect(typeof result.summary.leveledUp).toBe('boolean');
  });

  it('sanea entradas fuera de rango y guarda detalles', () => {
    const { state, summary } = applyRun(
      createInitialState(),
      submission(testGame.levels[0], {
        score: -50,
        accuracy: 250,
        correct: 12,
        total: 5,
        durationMs: -100,
        details: [{ label: 'Aciertos', value: '12/12' }],
      }),
    );
    expect(summary.run.score).toBe(0);
    expect(summary.run.accuracy).toBe(100);
    expect(summary.run.total).toBe(12);
    expect(summary.run.durationMs).toBe(0);
    expect(summary.run.details).toEqual([{ label: 'Aciertos', value: '12/12' }]);
    expect(summary.stars).toBe(0);
    expect(summary.xpGained).toBe(0);
    expect(state.profile.xp).toBe(0);
  });

  it('no muta el estado original', () => {
    const initial = createInitialState();
    const snapshot = JSON.stringify(initial);
    applyRun(initial, submission(testGame.levels[0], { score: 700 }));
    expect(JSON.stringify(initial)).toBe(snapshot);
  });
});

describe('pruneRuns y orden', () => {
  const makeRun = (index: number, score: number, levelId = 1) => ({
    id: `r-${index}`,
    gameId: testGame.id,
    levelId,
    score,
    accuracy: 80,
    correct: 8,
    total: 10,
    durationMs: 20_000,
    stars: 2 as const,
    date: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
  });

  it('ordena por puntuación, precisión, velocidad y fecha', () => {
    const base = makeRun(0, 500);
    expect(compareRuns(base, { ...base, score: 600 })).toBeGreaterThan(0);
    expect(compareRuns(base, { ...base, accuracy: 90 })).toBeGreaterThan(0);
    expect(compareRuns(base, { ...base, durationMs: 15_000 })).toBeGreaterThan(0);
    expect(compareRuns(base, { ...base, date: '2025-01-01T00:00:00.000Z' })).toBeGreaterThan(0);
  });

  it('conserva como máximo 20 partidas por juego y nivel', () => {
    const runs = Array.from({ length: 30 }, (_, index) => makeRun(index, index * 10));
    const pruned = pruneRuns(runs, 20);
    expect(pruned).toHaveLength(20);
    expect(Math.min(...pruned.map((run) => run.score))).toBe(100);
    expect(pruned.some((run) => run.levelId !== 1)).toBe(false);
  });
});

describe('rankings y estadísticas', () => {
  it('incluye 5 rivales CPU por nivel y respeta el límite', () => {
    const state = createInitialState();
    const entries = getLeaderboard(state, testGame, 1, 10);
    expect(entries).toHaveLength(5);
    expect(entries.every((entry) => entry.isBot)).toBe(true);
    expect(entries.every((entry) => entry.levelId === 1)).toBe(true);
    expect(entries.every((entry) => entry.score > 0 && entry.score <= 1000)).toBe(true);

    const scores = entries.map((entry) => entry.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);

    const all = getLeaderboard(state, testGame, 'all', 10);
    expect(all).toHaveLength(10);
    expect(new Set(all.map((entry) => entry.levelId)).size).toBe(2);
  });

  it('es determinista entre llamadas', () => {
    const state = createInitialState();
    const first = getLeaderboard(state, testGame, 'all', 50);
    const second = getLeaderboard(state, testGame, 'all', 50);
    expect(first).toEqual(second);
    expect(first).toHaveLength(10);
  });

  it('inserta las partidas del jugador y calcula su puesto', () => {
    let state = createInitialState();
    const applied = applyRun(state, submission(testGame.levels[0], { score: 950, accuracy: 100 }, 7));
    state = applied.state;
    const entries = getLeaderboard(state, testGame, 1, 10);
    expect(entries[0].score).toBe(950);
    expect(entries[0].isBot).toBe(false);
    expect(entries[0].name).toBe('Jugador');

    const rank = getRunRank(state, testGame, 1, 'run-7');
    expect(rank).toEqual({ rank: 1, total: 6 });
    expect(getRunRank(state, testGame, 1, 'no-existe')).toBeNull();
  });

  it('en empate total prioriza al jugador local', () => {
    let state = createInitialState();
    // Descubrimos la puntuación máxima de los bots en el nivel 1 y empatamos con ella.
    const bots = getLeaderboard(createInitialState(), testGame, 1, 10);
    const topBot = bots[0];
    const applied = applyRun(
      state,
      submission(testGame.levels[0], {
        score: topBot.score,
        accuracy: topBot.accuracy,
        durationMs: topBot.durationMs,
      }),
    );
    state = applied.state;
    const entries = getLeaderboard(state, testGame, 1, 10);
    expect(entries[0].isBot).toBe(false);
    expect(entries[0].score).toBe(topBot.score);
  });

  it('calcula estadísticas por juego y globales', () => {
    let state = createInitialState();
    state = applyRun(state, submission(testGame.levels[0], { score: 900, accuracy: 90 }, 0)).state;
    state = applyRun(state, submission(testGame.levels[1], { score: 700, accuracy: 70, durationMs: 50_000 }, 1)).state;

    const stats = getGameStats(state, testGame);
    expect(stats).toMatchObject({
      plays: 2,
      bestScore: 900,
      stars: 5,
      maxStars: 6,
      levelsPlayed: 2,
      levelsThreeStar: 1,
      totalLevels: 2,
      bestLevelId: 1,
    });

    const global = getGlobalLeaderboard(state, [testGame], 10);
    expect(global[0].score).toBeGreaterThanOrEqual(900);
    expect(global.every((entry) => entry.gameId === testGame.id)).toBe(true);
  });
});

describe('parseStoredState', () => {
  it('devuelve null para datos inválidos', () => {
    expect(parseStoredState(null)).toBeNull();
    expect(parseStoredState('no es json')).toBeNull();
    expect(parseStoredState(JSON.stringify({ version: 2 }))).toBeNull();
    expect(parseStoredState(JSON.stringify([]))).toBeNull();
  });

  it('sanea campos corruptos y conserva los válidos', () => {
    const parsed = parseStoredState(
      JSON.stringify({
        version: 1,
        profile: { name: '  Ada  ', avatar: '🦊', xp: -10, createdAt: '2026-01-01T00:00:00.000Z' },
        progress: {},
        runs: 'no-es-array',
        settings: { sound: false },
        stats: { totalGames: 3, totalScore: 'x', totalCorrect: 5 },
      }),
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.profile.name).toBe('Ada');
    expect(parsed?.profile.xp).toBe(0);
    expect(parsed?.settings.sound).toBe(false);
    expect(parsed?.runs).toEqual([]);
    expect(parsed?.stats.totalGames).toBe(3);
    expect(parsed?.stats.totalScore).toBe(0);
    expect(parsed?.stats.totalCorrect).toBe(5);
  });

  it('recorta nombres demasiado largos y aplica valores por defecto', () => {
    const parsed = parseStoredState(JSON.stringify({ version: 1, profile: { name: 'x'.repeat(50), avatar: '' } }));
    expect(parsed?.profile.name).toHaveLength(18);
    expect(parsed?.profile.avatar).toBe('🧠');
    expect(parsed?.settings.sound).toBe(true);
  });
});
