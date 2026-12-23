import { useSyncExternalStore } from 'react';
import type { GameResultInput, LevelDefinition } from '../types/game';
import { applyRun, createInitialState, type RunSummary } from './logic';
import type { AppState } from './types';
import { sfx } from '../lib/audio';

export const STORAGE_KEY = 'sinapsis:v1:state';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Sanea el estado leído de localStorage para tolerar datos antiguos o corruptos. */
export function parseStoredState(raw: string | null): AppState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1) return null;
    const base = createInitialState();
    const profile = isRecord(parsed.profile) ? parsed.profile : {};
    const stats = isRecord(parsed.stats) ? parsed.stats : {};
    const settings = isRecord(parsed.settings) ? parsed.settings : {};

    const numberOr = (value: unknown, fallback = 0) =>
      typeof value === 'number' && Number.isFinite(value) ? value : fallback;

    const name =
      typeof profile.name === 'string' && profile.name.trim().length > 0
        ? profile.name.trim().slice(0, 18)
        : base.profile.name;
    const avatar =
      typeof profile.avatar === 'string' && profile.avatar.length > 0 ? profile.avatar : base.profile.avatar;

    return {
      version: 1,
      profile: {
        name,
        avatar,
        xp: Math.max(0, numberOr(profile.xp)),
        createdAt:
          typeof profile.createdAt === 'string' ? profile.createdAt : base.profile.createdAt,
      },
      progress: isRecord(parsed.progress) ? (parsed.progress as AppState['progress']) : {},
      runs: Array.isArray(parsed.runs) ? (parsed.runs as AppState['runs']) : [],
      settings: {
        sound: typeof settings.sound === 'boolean' ? settings.sound : true,
      },
      stats: {
        totalGames: Math.max(0, numberOr(stats.totalGames)),
        totalScore: Math.max(0, numberOr(stats.totalScore)),
        totalTimeMs: Math.max(0, numberOr(stats.totalTimeMs)),
        totalCorrect: Math.max(0, numberOr(stats.totalCorrect)),
        totalAnswered: Math.max(0, numberOr(stats.totalAnswered)),
      },
    };
  } catch {
    return null;
  }
}

function loadInitialState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    return parseStoredState(window.localStorage.getItem(STORAGE_KEY)) ?? createInitialState();
  } catch {
    return createInitialState();
  }
}

function persist(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Almacenamiento lleno o bloqueado: el juego sigue funcionando en memoria. */
  }
}

let currentState: AppState = loadInitialState();
const listeners = new Set<() => void>();
sfx.setEnabled(currentState.settings.sound);

function emit(): void {
  for (const listener of listeners) listener();
}

function commit(next: AppState): void {
  currentState = next;
  persist(next);
  emit();
}

export function getAppState(): AppState {
  return currentState;
}

export function subscribeAppState(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Hook principal: devuelve todo el estado y re-renderiza cuando cambia. */
export function useAppState(): AppState {
  return useSyncExternalStore(subscribeAppState, getAppState, getAppState);
}

/** Registra una partida terminada. Devuelve el resumen (estrellas, XP, récords...). */
export function submitRun(
  gameId: string,
  level: LevelDefinition<unknown>,
  result: GameResultInput,
): RunSummary {
  const { state: next, summary } = applyRun(currentState, { gameId, level, result });
  commit(next);
  if (summary.stars >= 2) sfx.play('win');
  else if (summary.stars === 1) sfx.play('start');
  else if (result.score > 0) sfx.play('tick');
  else sfx.play('fail');
  return summary;
}

export function updateProfile(update: { name?: string; avatar?: string }): void {
  const name =
    update.name !== undefined
      ? update.name.trim().slice(0, 18) || currentState.profile.name
      : currentState.profile.name;
  const avatar = update.avatar ?? currentState.profile.avatar;
  commit({
    ...currentState,
    profile: { ...currentState.profile, name, avatar },
  });
}

export function setSoundEnabled(enabled: boolean): void {
  sfx.setEnabled(enabled);
  if (enabled) sfx.play('select');
  commit({ ...currentState, settings: { ...currentState.settings, sound: enabled } });
}

/** Borra récords y XP pero conserva el perfil y las preferencias. */
export function resetProgress(): void {
  const fresh = createInitialState();
  commit({
    ...fresh,
    profile: {
      ...fresh.profile,
      name: currentState.profile.name,
      avatar: currentState.profile.avatar,
      createdAt: currentState.profile.createdAt,
    },
    settings: currentState.settings,
  });
}

// Sincroniza entre pestañas abiertas.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    const loaded = parseStoredState(event.newValue);
    if (!loaded) return;
    currentState = loaded;
    sfx.setEnabled(loaded.settings.sound);
    emit();
  });
}

/** Solo para pruebas: restablece el store en memoria sin tocar localStorage. */
export function __setStateForTests(next: AppState): void {
  currentState = next;
  emit();
}
