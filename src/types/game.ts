import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

export type CategoryId =
  | 'especial'
  | 'palabras'
  | 'matematicas'
  | 'numeros'
  | 'logica'
  | 'memoria'
  | 'destreza'
  | 'estrategia';

export type Difficulty = 'Fácil' | 'Medio' | 'Difícil' | 'Experto' | 'Maestro';

export type Stars = 0 | 1 | 2 | 3;

/** Configuración de un nivel. `targets` define los umbrales de 1, 2 y 3 estrellas. */
export interface LevelDefinition<TConfig = unknown> {
  id: number;
  name: string;
  difficulty: Difficulty;
  summary: string;
  config: TConfig;
  targets: [number, number, number];
}

export interface GameResultDetails {
  label: string;
  value: string;
}

export interface GameResultInput {
  score: number;
  accuracy: number;
  correct: number;
  total: number;
  durationMs: number;
  details?: GameResultDetails[];
}

export interface GameApi {
  /** Notifica el final de la partida. El motor calcula estrellas, XP y récord. */
  finish: (result: GameResultInput) => void;
}

export interface GameProps<TConfig = unknown> {
  level: LevelDefinition<TConfig>;
  api: GameApi;
}

export interface GameDefinition<TConfig = unknown> {
  /** Identificador único en kebab-case. Se usa en la URL y en los récords. */
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: CategoryId;
  icon: LucideIcon;
  /** Color de acento del juego (hex). */
  accent: string;
  howTo: string[];
  controls?: string[];
  tip?: string;
  levels: LevelDefinition<TConfig>[];
  Component: ComponentType<GameProps<TConfig>>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameDefinition = GameDefinition<any>;
