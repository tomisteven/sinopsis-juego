import { clamp, shuffle, type Rng } from '../../lib/random';
import {
  SURVIVAL_GAME_META,
  generateSurvivalChallenge,
  type QuizChallenge,
  type SurvivalGameId,
} from '../maraton-sinapsis/logic';
import { CRUCI_DUEL_LEVELS, CRUCI_DUEL_POOL, buildCrucigramaRounds } from './crucigrama';
import { SOPA_LEVELS, generateSopaPuzzle, lineBetween } from './sopa';

/** Valores del duelo clásico (modo Mixto en dificultad Normal). */
export const DUEL_ROUNDS = 10;
export const DUEL_GAME_ROUNDS = 6;
export const DUEL_TRIVIA_ROUNDS = 4;
/** Tiempo de respuesta de las preguntas de cultura general en el duelo clásico (ms). */
export const DUEL_TRIVIA_TIME_MS = 9000;
/** Multiplicador de tiempo de los retos de minijuegos en el duelo clásico. */
export const DUEL_TIME_SCALE = 0.95;
/** Tiempo que se muestra el resultado de cada ronda antes de pasar a la siguiente. */
export const DUEL_RESULT_MS = 2800;
/** Margen extra que espera el anfitrión por la respuesta del rival antes de cerrar la ronda. */
export const DUEL_ANSWER_GRACE_MS = 1500;
export const DUEL_BASE_POINTS = 100;
export const DUEL_SPEED_BONUS = 50;
/** v2: los mensajes incluyen modo, dificultad y rondas de sopa/crucigrama. */
export const DUEL_ROOM_PREFIX = 'sinapsis-duelo-v2-';
export const DUEL_ROOM_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Juegos de Sinapsis cuyos retos son de opción múltiple y se pueden jugar en simultáneo. */
export const QUIZ_GAME_IDS: readonly SurvivalGameId[] = [
  'calculo-relampago',
  'ecuacion-x',
  'patron-perdido',
  'balanza-oculta',
  'codigo-secreto',
  'fusion-2048',
  'sudoku-estelar',
  'nonograma-numerico',
  'camara-de-digitos',
  'duelo-de-cifras',
  'memoria-gemela',
  'simon-numerico',
];

/* ==========================================================================
   Modos de juego y dificultad
   ========================================================================== */

export type DuelMode =
  | 'mixto'
  | 'rapido'
  | 'preguntados'
  | 'sopa'
  | 'crucigrama'
  | 'rps'
  | 'reflejo'
  | 'simon'
  | 'anagrama'
  | 'tabla';
export type DuelDifficulty = 'facil' | 'normal' | 'dificil' | 'maestro';
/** Modalidad de la sopa de letras del duelo: una ronda por palabra o todo el tablero con un reloj total. */
export type SopaTiming = 'palabra' | 'completa';

export const DUEL_MODES: readonly DuelMode[] = [
  'mixto',
  'rapido',
  'preguntados',
  'sopa',
  'crucigrama',
  'rps',
  'reflejo',
  'simon',
  'anagrama',
  'tabla',
];
export const DUEL_DIFFICULTIES: readonly DuelDifficulty[] = [
  'facil',
  'normal',
  'dificil',
  'maestro',
];
export const SOPA_TIMINGS: readonly SopaTiming[] = ['palabra', 'completa'];
export const DEFAULT_DUEL_MODE: DuelMode = 'mixto';
export const DEFAULT_DUEL_DIFFICULTY: DuelDifficulty = 'normal';
export const DEFAULT_SOPA_TIMING: SopaTiming = 'palabra';

export function isDuelMode(value: unknown): value is DuelMode {
  return typeof value === 'string' && (DUEL_MODES as readonly string[]).includes(value);
}

export function isDuelDifficulty(value: unknown): value is DuelDifficulty {
  return typeof value === 'string' && (DUEL_DIFFICULTIES as readonly string[]).includes(value);
}

export function isSopaTiming(value: unknown): value is SopaTiming {
  return typeof value === 'string' && (SOPA_TIMINGS as readonly string[]).includes(value);
}

export interface SopaTimingMeta {
  label: string;
  tagline: string;
  description: string;
}

export const SOPA_TIMING_META: Record<SopaTiming, SopaTimingMeta> = {
  palabra: {
    label: 'Por palabra',
    tagline: 'Una ronda por palabra, cada una con su reloj',
    description: 'Cada palabra es una ronda con su propio tiempo.',
  },
  completa: {
    label: 'Tiempo completo',
    tagline: 'Un solo reloj para encontrar todas las palabras',
    description: 'Una ronda con reloj total: encontrá todas las palabras que puedas.',
  },
};

export interface DuelModeMeta {
  name: string;
  tagline: string;
  accent: string;
}

export const DUEL_MODE_META: Record<DuelMode, DuelModeMeta> = {
  mixto: {
    name: 'Mixto',
    tagline: 'Retos de ingenio + cultura general',
    accent: '#ffd166',
  },
  rapido: {
    name: 'Mente rápida',
    tagline: 'Cálculo, lógica y memoria a toda velocidad',
    accent: '#ff9f6e',
  },
  preguntados: {
    name: 'Preguntados',
    tagline: 'Solo cultura general: Argentina, mundo y ciencia',
    accent: '#7dd3fc',
  },
  sopa: {
    name: 'Sopa de letras',
    tagline: 'Sopas de 12×12 a 18×18, por palabra o tiempo completo',
    accent: '#5cd6ff',
  },
  crucigrama: {
    name: 'Crucigrama',
    tagline: 'Adiviná la palabra a partir de la pista',
    accent: '#f7c948',
  },
  rps: {
    name: 'Piedra, Papel o Tijera',
    tagline: 'Psicología pura: anticipá la jugada del rival',
    accent: '#ff8fab',
  },
  reflejo: {
    name: 'Reflejo Verde',
    tagline: 'Esperá el verde y reaccioná antes que el rival',
    accent: '#8be28b',
  },
  simon: {
    name: 'Simón Duelo',
    tagline: 'Memorizá la secuencia de luces y repetila más rápido',
    accent: '#c084fc',
  },
  anagrama: {
    name: 'Palabras Revueltas',
    tagline: 'Ordená las letras y adiviná la palabra antes que nadie',
    accent: '#5eead4',
  },
  tabla: {
    name: 'Tabla Veloz',
    tagline: 'Tocá los números en orden y ganale la carrera al rival',
    accent: '#ffb057',
  },
};

export interface DuelDifficultyMeta {
  label: string;
  tagline: string;
  description: string;
  level: 1 | 2 | 3 | 4;
  accent: string;
}

export const DUEL_DIFFICULTY_META: Record<DuelDifficulty, DuelDifficultyMeta> = {
  facil: {
    label: 'Fácil',
    tagline: 'Para calentar',
    description: 'Más tiempo, menos rondas y pistas extra.',
    level: 1,
    accent: '#8be28b',
  },
  normal: {
    label: 'Normal',
    tagline: 'Equilibrado',
    description: 'El ritmo clásico del duelo.',
    level: 2,
    accent: '#5cd6ff',
  },
  dificil: {
    label: 'Difícil',
    tagline: 'Exigente',
    description: 'Menos tiempo y desafíos más avanzados.',
    level: 3,
    accent: '#ffb057',
  },
  maestro: {
    label: 'Maestro',
    tagline: 'Sin piedad',
    description: 'Todo al máximo: pocas pistas y reloj corto.',
    level: 4,
    accent: '#ff8fab',
  },
};

type TriviaMix = Record<TriviaCategory, number>;

interface MixtoConfig {
  gameRounds: number;
  tiers: number[];
  timeScale: number;
  trivia: TriviaMix;
  triviaTimeMs: number;
}

const MIXTO_CONFIG: Record<DuelDifficulty, MixtoConfig> = {
  facil: {
    gameRounds: 4,
    tiers: [0, 0, 1, 1],
    timeScale: 1.12,
    trivia: { argentina: 2, mundo: 1, ciencia: 1 },
    triviaTimeMs: 12_000,
  },
  normal: {
    gameRounds: DUEL_GAME_ROUNDS,
    tiers: [0, 0, 1, 1, 2, 2],
    timeScale: DUEL_TIME_SCALE,
    trivia: { argentina: 2, mundo: 1, ciencia: 1 },
    triviaTimeMs: DUEL_TRIVIA_TIME_MS,
  },
  dificil: {
    gameRounds: 6,
    tiers: [1, 2, 2, 3, 3, 4],
    timeScale: 0.85,
    trivia: { argentina: 2, mundo: 1, ciencia: 1 },
    triviaTimeMs: 8000,
  },
  maestro: {
    gameRounds: 8,
    tiers: [2, 2, 3, 3, 4, 4, 4, 4],
    timeScale: 0.75,
    trivia: { argentina: 2, mundo: 1, ciencia: 1 },
    triviaTimeMs: 7000,
  },
};

interface RapidoConfig {
  rounds: number;
  tiers: number[];
  timeScale: number;
}

const RAPIDO_CONFIG: Record<DuelDifficulty, RapidoConfig> = {
  facil: { rounds: 8, tiers: [0, 0, 0, 1, 1, 1, 2, 2], timeScale: 1.1 },
  normal: { rounds: 10, tiers: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3], timeScale: 0.98 },
  dificil: {
    rounds: 12,
    tiers: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4],
    timeScale: 0.86,
  },
  maestro: {
    rounds: 12,
    tiers: [2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4],
    timeScale: 0.78,
  },
};

interface PreguntadosConfig {
  trivia: TriviaMix;
  timeMs: number;
  optionCount: 3 | 4;
}

const PREGUNTADOS_CONFIG: Record<DuelDifficulty, PreguntadosConfig> = {
  facil: {
    trivia: { argentina: 3, mundo: 3, ciencia: 2 },
    timeMs: 20_000,
    optionCount: 3,
  },
  normal: {
    trivia: { argentina: 4, mundo: 3, ciencia: 3 },
    timeMs: 20_000,
    optionCount: 4,
  },
  dificil: {
    trivia: { argentina: 4, mundo: 3, ciencia: 3 },
    timeMs: 20_000,
    optionCount: 4,
  },
  maestro: {
    trivia: { argentina: 4, mundo: 4, ciencia: 4 },
    timeMs: 20_000,
    optionCount: 4,
  },
};

/* ---------- Juegos interactivos nuevos ---------- */

export interface RpsConfig {
  rounds: number;
  timeLimitMs: number;
}

const RPS_CONFIG: Record<DuelDifficulty, RpsConfig> = {
  facil: { rounds: 5, timeLimitMs: 12_000 },
  normal: { rounds: 7, timeLimitMs: 10_000 },
  dificil: { rounds: 9, timeLimitMs: 8000 },
  maestro: { rounds: 11, timeLimitMs: 6000 },
};

export interface ReflejoDuelConfig {
  rounds: number;
  waitMinMs: number;
  waitMaxMs: number;
  maxReactionMs: number;
}

const REFLEJO_DUEL_CONFIG: Record<DuelDifficulty, ReflejoDuelConfig> = {
  facil: { rounds: 5, waitMinMs: 1800, waitMaxMs: 3800, maxReactionMs: 2600 },
  normal: { rounds: 6, waitMinMs: 1500, waitMaxMs: 3200, maxReactionMs: 2300 },
  dificil: { rounds: 7, waitMinMs: 1200, waitMaxMs: 2700, maxReactionMs: 2000 },
  maestro: { rounds: 8, waitMinMs: 900, waitMaxMs: 2200, maxReactionMs: 1700 },
};

export interface SimonDuelConfig {
  rounds: number;
  pads: 4 | 6;
  length: number;
  flashMs: number;
  gapMs: number;
}

const SIMON_DUEL_CONFIG: Record<DuelDifficulty, SimonDuelConfig> = {
  facil: { rounds: 5, pads: 4, length: 4, flashMs: 520, gapMs: 240 },
  normal: { rounds: 6, pads: 4, length: 5, flashMs: 480, gapMs: 210 },
  dificil: { rounds: 7, pads: 6, length: 5, flashMs: 440, gapMs: 180 },
  maestro: { rounds: 8, pads: 6, length: 6, flashMs: 400, gapMs: 150 },
};

export interface AnagramaDuelConfig {
  rounds: number;
  minLen: number;
  maxLen: number;
  timeLimitMs: number;
}

const ANAGRAMA_CONFIG: Record<DuelDifficulty, AnagramaDuelConfig> = {
  facil: { rounds: 5, minLen: 4, maxLen: 6, timeLimitMs: 14_000 },
  normal: { rounds: 6, minLen: 5, maxLen: 8, timeLimitMs: 13_000 },
  dificil: { rounds: 8, minLen: 6, maxLen: 10, timeLimitMs: 12_000 },
  maestro: { rounds: 10, minLen: 7, maxLen: 12, timeLimitMs: 11_000 },
};

export interface TablaDuelConfig {
  rounds: number;
  size: 3 | 4 | 5;
  order: 'asc' | 'desc';
  timeLimitMs: number;
}

const TABLA_DUEL_CONFIG: Record<DuelDifficulty, TablaDuelConfig> = {
  facil: { rounds: 5, size: 3, order: 'asc', timeLimitMs: 12_000 },
  normal: { rounds: 6, size: 4, order: 'asc', timeLimitMs: 18_000 },
  dificil: { rounds: 7, size: 4, order: 'desc', timeLimitMs: 16_000 },
  maestro: { rounds: 8, size: 5, order: 'desc', timeLimitMs: 24_000 },
};

function triviaTotal(mix: TriviaMix): number {
  return mix.argentina + mix.mundo + mix.ciencia;
}

/** Cuántas rondas tiene una partida según el modo, la dificultad y la modalidad de sopa. */
export function duelRoundCount(
  mode: DuelMode,
  difficulty: DuelDifficulty,
  sopaTiming: SopaTiming = DEFAULT_SOPA_TIMING,
): number {
  switch (mode) {
    case 'mixto': {
      const config = MIXTO_CONFIG[difficulty];
      return config.gameRounds + triviaTotal(config.trivia);
    }
    case 'rapido':
      return RAPIDO_CONFIG[difficulty].rounds;
    case 'preguntados':
      return triviaTotal(PREGUNTADOS_CONFIG[difficulty].trivia);
    case 'sopa':
      return sopaTiming === 'completa' ? 1 : SOPA_LEVELS[difficulty].wordCount;
    case 'crucigrama':
      return CRUCI_DUEL_LEVELS[difficulty].rounds;
    case 'rps':
      return RPS_CONFIG[difficulty].rounds;
    case 'reflejo':
      return REFLEJO_DUEL_CONFIG[difficulty].rounds;
    case 'simon':
      return SIMON_DUEL_CONFIG[difficulty].rounds;
    case 'anagrama':
      return ANAGRAMA_CONFIG[difficulty].rounds;
    case 'tabla':
      return TABLA_DUEL_CONFIG[difficulty].rounds;
  }
}

/** Texto corto que explica cómo se juega la combinación elegida (menú, lobby y resumen). */
export function describeDuelSetup(
  mode: DuelMode,
  difficulty: DuelDifficulty,
  sopaTiming: SopaTiming = DEFAULT_SOPA_TIMING,
): string {
  switch (mode) {
    case 'mixto': {
      const config = MIXTO_CONFIG[difficulty];
      const trivia = triviaTotal(config.trivia);
      return `${config.gameRounds + trivia} rondas: ${config.gameRounds} retos de ingenio y ${trivia} preguntas de cultura general.`;
    }
    case 'rapido': {
      const config = RAPIDO_CONFIG[difficulty];
      return `${config.rounds} retos de ingenio de los juegos de Sinapsis, sin repetir.`;
    }
    case 'preguntados': {
      const config = PREGUNTADOS_CONFIG[difficulty];
      const options = config.optionCount === 3 ? '3 opciones' : '4 opciones';
      return `${triviaTotal(config.trivia)} preguntas de cultura general, ${options} y ${Math.round(config.timeMs / 1000)} s cada una.`;
    }
    case 'sopa': {
      const config = SOPA_LEVELS[difficulty];
      if (sopaTiming === 'completa') {
        return `Sopa de ${config.rows}×${config.cols} con ${config.wordCount} palabras y ${Math.round(config.timeTotalMs / 1000)} s para encontrarlas todas.`;
      }
      return `Sopa de ${config.rows}×${config.cols} con ${config.wordCount} palabras y ${Math.round(config.timePerWordMs / 1000)} s para cada una.`;
    }
    case 'crucigrama': {
      const config = CRUCI_DUEL_LEVELS[difficulty];
      return `${config.rounds} pistas de ${config.minLen} a ${config.maxLen} letras, ${Math.round(config.timeLimitMs / 1000)} s cada una.`;
    }
    case 'rps': {
      const config = RPS_CONFIG[difficulty];
      return `${config.rounds} rondas de piedra, papel o tijera con ${Math.round(config.timeLimitMs / 1000)} s por jugada: quien vence suma 100 pts + hasta 50 por rapidez.`;
    }
    case 'reflejo': {
      const config = REFLEJO_DUEL_CONFIG[difficulty];
      return `${config.rounds} rondas de reflejos: esperá el verde y tocá antes que tu rival; cada acierto da 100 pts + hasta 50 por rapidez.`;
    }
    case 'simon': {
      const config = SIMON_DUEL_CONFIG[difficulty];
      return `${config.rounds} secuencias de ${config.length} luces en ${config.pads} paneles: memorizala y repetila más rápido que tu rival.`;
    }
    case 'anagrama': {
      const config = ANAGRAMA_CONFIG[difficulty];
      return `${config.rounds} palabras revueltas de ${config.minLen} a ${config.maxLen} letras, ${Math.round(config.timeLimitMs / 1000)} s para ordenar cada una.`;
    }
    case 'tabla': {
      const config = TABLA_DUEL_CONFIG[difficulty];
      const total = config.size * config.size;
      const order = config.order === 'asc' ? `del 1 al ${total}` : `del ${total} al 1`;
      return `${config.rounds} tableros de ${config.size}×${config.size} para tocar ${order} en orden, ${Math.round(config.timeLimitMs / 1000)} s por ronda.`;
    }
  }
}

/* ==========================================================================
   Códigos de sala
   ========================================================================== */

export function generateRoomCode(rng: Rng = Math.random): string {
  let code = '';
  for (let index = 0; index < 4; index += 1) {
    const pick = Math.floor(rng() * DUEL_ROOM_ALPHABET.length) % DUEL_ROOM_ALPHABET.length;
    code += DUEL_ROOM_ALPHABET[pick];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 4);
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z]{4}$/.test(code);
}

/** Identificador de PeerJS para una sala: mismo código → misma sala en cualquier dispositivo. */
export function roomPeerId(code: string): string {
  return `${DUEL_ROOM_PREFIX}${normalizeRoomCode(code)}`;
}

/* ==========================================================================
   Cultura general: banco de preguntas
   ========================================================================== */

export type TriviaCategory = 'argentina' | 'mundo' | 'ciencia';

export const TRIVIA_META: Record<
  TriviaCategory,
  { title: string; eyebrow: string; accent: string }
> = {
  argentina: {
    title: 'Cultura argentina',
    eyebrow: 'Cultura general · Argentina',
    accent: '#f7c948',
  },
  mundo: {
    title: 'Cultura del mundo',
    eyebrow: 'Cultura general · Mundo',
    accent: '#7dd3fc',
  },
  ciencia: {
    title: 'Ciencia y cultura',
    eyebrow: 'Cultura general · Ciencia y cultura',
    accent: '#5eead4',
  },
};

export interface TriviaQuestion {
  id: string;
  category: TriviaCategory;
  prompt: string;
  correct: string;
  wrong: [string, string, string];
}

export const TRIVIA_BANK: readonly TriviaQuestion[] = [
  /* ---------- Argentina ---------- */
  {
    id: 'ar-01',
    category: 'argentina',
    prompt: '¿Cuál es el cerro más alto de América?',
    correct: 'Aconcagua',
    wrong: ['Lanín', 'Fitz Roy', 'Copahue'],
  },
  {
    id: 'ar-02',
    category: 'argentina',
    prompt: '¿En qué provincia están las Cataratas del Iguazú?',
    correct: 'Misiones',
    wrong: ['Corrientes', 'Chaco', 'Formosa'],
  },
  {
    id: 'ar-03',
    category: 'argentina',
    prompt: '¿En qué provincia está el glaciar Perito Moreno?',
    correct: 'Santa Cruz',
    wrong: ['Neuquén', 'Río Negro', 'Chubut'],
  },
  {
    id: 'ar-04',
    category: 'argentina',
    prompt: '¿Qué prócer creó la bandera argentina?',
    correct: 'Manuel Belgrano',
    wrong: ['José de San Martín', 'Mariano Moreno', 'Domingo F. Sarmiento'],
  },
  {
    id: 'ar-05',
    category: 'argentina',
    prompt: '¿En qué provincia se declaró la independencia argentina en 1816?',
    correct: 'Tucumán',
    wrong: ['Salta', 'Córdoba', 'Mendoza'],
  },
  {
    id: 'ar-06',
    category: 'argentina',
    prompt: '¿Cómo se llama el postre de dulce de leche entre dos galletas?',
    correct: 'Alfajor',
    wrong: ['Medialuna', 'Vigilante', 'Pasta frola'],
  },
  {
    id: 'ar-07',
    category: 'argentina',
    prompt: '¿Cuál es el ave nacional argentina?',
    correct: 'Hornero',
    wrong: ['Cóndor', 'Ñandú', 'Chajá'],
  },
  {
    id: 'ar-08',
    category: 'argentina',
    prompt: '¿Cuál es la flor nacional argentina?',
    correct: 'Ceibo',
    wrong: ['Jacarandá', 'Ombú', 'Clavel del aire'],
  },
  {
    id: 'ar-09',
    category: 'argentina',
    prompt: '¿Cómo se conoce popularmente al estadio de Boca Juniors?',
    correct: 'La Bombonera',
    wrong: ['El Monumental', 'El Cilindro', 'El Fortín'],
  },
  {
    id: 'ar-10',
    category: 'argentina',
    prompt: '¿Qué infusión se toma con bombilla y se comparte en ronda?',
    correct: 'Mate',
    wrong: ['Café', 'Té', 'Chocolate'],
  },
  {
    id: 'ar-11',
    category: 'argentina',
    prompt: '¿Qué guiso de maíz, zapallo y porotos se come el 25 de Mayo?',
    correct: 'Locro',
    wrong: ['Puchero', 'Carbonada', 'Guiso de lentejas'],
  },
  {
    id: 'ar-12',
    category: 'argentina',
    prompt: "¿Qué ciudad argentina es conocida como 'la Docta'?",
    correct: 'Córdoba',
    wrong: ['Rosario', 'La Plata', 'Salta'],
  },
  {
    id: 'ar-13',
    category: 'argentina',
    prompt: "¿Qué selección nacional es conocida como 'Los Pumas'?",
    correct: 'Argentina',
    wrong: ['Sudáfrica', 'Australia', 'Gales'],
  },
  {
    id: 'ar-14',
    category: 'argentina',
    prompt: '¿En qué año ganó Argentina su primera Copa del Mundo?',
    correct: '1978',
    wrong: ['1986', '2022', '1974'],
  },
  {
    id: 'ar-15',
    category: 'argentina',
    prompt: '¿Qué río forma la frontera entre Argentina y Uruguay?',
    correct: 'Río Uruguay',
    wrong: ['Río Paraná', 'Río Salado', 'Río Colorado'],
  },
  {
    id: 'ar-16',
    category: 'argentina',
    prompt: '¿En qué ciudad está el Obelisco?',
    correct: 'Buenos Aires',
    wrong: ['Rosario', 'Córdoba', 'La Plata'],
  },

  /* ---------- Mundo ---------- */
  {
    id: 'mu-01',
    category: 'mundo',
    prompt: '¿Cuál es la montaña más alta del mundo?',
    correct: 'Everest',
    wrong: ['K2', 'Aconcagua', 'Kilimanjaro'],
  },
  {
    id: 'mu-02',
    category: 'mundo',
    prompt: '¿Cuál es el océano más extenso del planeta?',
    correct: 'Pacífico',
    wrong: ['Atlántico', 'Índico', 'Ártico'],
  },
  {
    id: 'mu-03',
    category: 'mundo',
    prompt: '¿Cuál es el país más extenso del mundo?',
    correct: 'Rusia',
    wrong: ['Canadá', 'China', 'Estados Unidos'],
  },
  {
    id: 'mu-04',
    category: 'mundo',
    prompt: '¿Cuál es el desierto cálido más grande del mundo?',
    correct: 'Sahara',
    wrong: ['Gobi', 'Atacama', 'Sonora'],
  },
  {
    id: 'mu-05',
    category: 'mundo',
    prompt: '¿En qué país están las ruinas de Machu Picchu?',
    correct: 'Perú',
    wrong: ['Bolivia', 'Ecuador', 'México'],
  },
  {
    id: 'mu-06',
    category: 'mundo',
    prompt: '¿Cuál es la capital de Australia?',
    correct: 'Canberra',
    wrong: ['Sídney', 'Melbourne', 'Perth'],
  },
  {
    id: 'mu-07',
    category: 'mundo',
    prompt: '¿Qué río atraviesa la ciudad de El Cairo?',
    correct: 'Nilo',
    wrong: ['Amazonas', 'Éufrates', 'Danubio'],
  },
  {
    id: 'mu-08',
    category: 'mundo',
    prompt: '¿Cuál es el idioma oficial de Brasil?',
    correct: 'Portugués',
    wrong: ['Español', 'Inglés', 'Francés'],
  },
  {
    id: 'mu-09',
    category: 'mundo',
    prompt: '¿Qué país ganó el primer Mundial de fútbol, en 1930?',
    correct: 'Uruguay',
    wrong: ['Brasil', 'Italia', 'Argentina'],
  },
  {
    id: 'mu-10',
    category: 'mundo',
    prompt: '¿En qué ciudad se celebraron los Juegos Olímpicos de 2016?',
    correct: 'Río de Janeiro',
    wrong: ['Londres', 'Tokio', 'Pekín'],
  },
  {
    id: 'mu-11',
    category: 'mundo',
    prompt: '¿En qué país están las pirámides de Guiza?',
    correct: 'Egipto',
    wrong: ['México', 'Grecia', 'Irak'],
  },
  {
    id: 'mu-12',
    category: 'mundo',
    prompt: '¿Cuál es la capital de Canadá?',
    correct: 'Ottawa',
    wrong: ['Toronto', 'Montreal', 'Vancouver'],
  },
  {
    id: 'mu-13',
    category: 'mundo',
    prompt: '¿En qué continente está el desierto del Sahara?',
    correct: 'África',
    wrong: ['Asia', 'Europa', 'Oceanía'],
  },
  {
    id: 'mu-14',
    category: 'mundo',
    prompt: '¿Cuál es la cordillera más larga del mundo?',
    correct: 'Andes',
    wrong: ['Himalaya', 'Alpes', 'Rocosas'],
  },
  {
    id: 'mu-15',
    category: 'mundo',
    prompt: '¿Cuál es la isla más grande del mundo?',
    correct: 'Groenlandia',
    wrong: ['Madagascar', 'Borneo', 'Islandia'],
  },
  {
    id: 'mu-16',
    category: 'mundo',
    prompt: '¿Qué cataratas están entre Estados Unidos y Canadá?',
    correct: 'Niágara',
    wrong: ['Victoria', 'Iguazú', 'Ángel'],
  },

  /* ---------- Ciencia y cultura ---------- */
  {
    id: 'ci-01',
    category: 'ciencia',
    prompt: '¿Cuál es el planeta más grande del sistema solar?',
    correct: 'Júpiter',
    wrong: ['Saturno', 'Neptuno', 'Tierra'],
  },
  {
    id: 'ci-02',
    category: 'ciencia',
    prompt: '¿Qué planeta es conocido como el planeta rojo?',
    correct: 'Marte',
    wrong: ['Venus', 'Mercurio', 'Júpiter'],
  },
  {
    id: 'ci-03',
    category: 'ciencia',
    prompt: '¿Quién pintó la Mona Lisa?',
    correct: 'Leonardo da Vinci',
    wrong: ['Miguel Ángel', 'Pablo Picasso', 'Vincent van Gogh'],
  },
  {
    id: 'ci-04',
    category: 'ciencia',
    prompt: '¿Quién escribió el Quijote?',
    correct: 'Miguel de Cervantes',
    wrong: ['William Shakespeare', 'Jorge Luis Borges', 'Lope de Vega'],
  },
  {
    id: 'ci-05',
    category: 'ciencia',
    prompt: '¿Cuál es el símbolo químico del oro?',
    correct: 'Au',
    wrong: ['Ag', 'Fe', 'Cu'],
  },
  {
    id: 'ci-06',
    category: 'ciencia',
    prompt: '¿Cuál es el hueso más largo del cuerpo humano?',
    correct: 'Fémur',
    wrong: ['Tibia', 'Húmero', 'Radio'],
  },
  {
    id: 'ci-07',
    category: 'ciencia',
    prompt: '¿Cómo se llama el proceso con el que las plantas fabrican su alimento?',
    correct: 'Fotosíntesis',
    wrong: ['Respiración', 'Digestión', 'Fermentación'],
  },
  {
    id: 'ci-08',
    category: 'ciencia',
    prompt: '¿Qué metal es líquido a temperatura ambiente?',
    correct: 'Mercurio',
    wrong: ['Hierro', 'Plomo', 'Aluminio'],
  },
  {
    id: 'ci-09',
    category: 'ciencia',
    prompt: '¿Quién compuso la Quinta Sinfonía?',
    correct: 'Beethoven',
    wrong: ['Mozart', 'Bach', 'Chopin'],
  },
  {
    id: 'ci-10',
    category: 'ciencia',
    prompt: '¿Qué instrumento tiene 88 teclas?',
    correct: 'Piano',
    wrong: ['Órgano', 'Acordeón', 'Clavecín'],
  },
  {
    id: 'ci-11',
    category: 'ciencia',
    prompt: '¿Cuántos jugadores tiene un equipo de fútbol en la cancha?',
    correct: '11',
    wrong: ['9', '10', '12'],
  },
  {
    id: 'ci-12',
    category: 'ciencia',
    prompt: '¿Cuál es el idioma con más hablantes nativos del mundo?',
    correct: 'Chino mandarín',
    wrong: ['Español', 'Inglés', 'Hindi'],
  },
  {
    id: 'ci-13',
    category: 'ciencia',
    prompt: '¿Qué órgano bombea la sangre por el cuerpo?',
    correct: 'Corazón',
    wrong: ['Hígado', 'Pulmón', 'Riñón'],
  },
  {
    id: 'ci-14',
    category: 'ciencia',
    prompt: '¿En qué año llegó el ser humano a la Luna por primera vez?',
    correct: '1969',
    wrong: ['1957', '1961', '1972'],
  },
  {
    id: 'ci-15',
    category: 'ciencia',
    prompt: '¿Quién formuló la teoría de la relatividad?',
    correct: 'Albert Einstein',
    wrong: ['Isaac Newton', 'Galileo Galilei', 'Nikola Tesla'],
  },
  {
    id: 'ci-16',
    category: 'ciencia',
    prompt: '¿Cuál es la velocidad aproximada de la luz en el vacío?',
    correct: '300.000 km/s',
    wrong: ['30.000 km/s', '3.000 km/s', '300 km/s'],
  },
];

/* ==========================================================================
   Rondas del duelo
   ========================================================================== */

export interface DuelQuizRound {
  id: number;
  kind: 'quiz';
  source: 'juego' | 'trivia';
  /** Identificador del minijuego o de la categoría de trivia (para estilos y etiquetas). */
  gameId: string;
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  display: QuizChallenge['display'];
  options: string[];
  answer: number;
  optionColumns: 2 | 3 | 4;
  optionSize: 'md' | 'lg';
  optionVariant: 'default' | 'duel' | 'code';
  reveal?: QuizChallenge['reveal'];
  timeLimitMs: number;
}

export interface DuelSopaWord {
  id: number;
  word: string;
}

export interface DuelSopaPlacement {
  wordId: number;
  cells: number[];
}

interface DuelSopaBase {
  id: number;
  kind: 'sopa';
  source: 'sopa';
  gameId: 'sopa';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  timeLimitMs: number;
  /** Un mismo tablero se reutiliza en todas las rondas de la sopa. */
  rows: number;
  cols: number;
  grid: string;
  /** Todas las palabras de la sopa (para la lista de objetivos). */
  words: DuelSopaWord[];
}

/** Sopa "por palabra": cada palabra es una ronda con su propio tiempo. */
export interface DuelSopaWordRound extends DuelSopaBase {
  sopaMode: 'palabra';
  wordId: number;
  targetWord: string;
  /** Casillas de la palabra objetivo, en el orden en que se colocó en la grilla. */
  answerCells: number[];
}

/** Sopa "tiempo completo": un único tablero y un reloj total para encontrar todas las palabras. */
export interface DuelSopaBoardRound extends DuelSopaBase {
  sopaMode: 'completa';
  /** Ubicación de cada palabra del tablero (el jugador puede encontrarlas en cualquier orden). */
  placements: DuelSopaPlacement[];
}

export type DuelSopaRound = DuelSopaWordRound | DuelSopaBoardRound;

export interface DuelCruciRound {
  id: number;
  kind: 'crucigrama';
  source: 'crucigrama';
  gameId: 'crucigrama';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  timeLimitMs: number;
  /** Palabra correcta, en mayúsculas y sin tildes. */
  answerWord: string;
  /** Posiciones que ya vienen reveladas como ayuda. */
  revealIndices: number[];
}

/** Piedra, papel o tijera: ambos eligen a ciegas y se revela al mismo tiempo. */
export interface DuelRpsRound {
  id: number;
  kind: 'rps';
  source: 'rps';
  gameId: 'rps';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  timeLimitMs: number;
}

/** Reflejo Verde: esperar el verde y tocar lo más rápido posible. */
export interface DuelReflejoRound {
  id: number;
  kind: 'reflejo';
  source: 'reflejo';
  gameId: 'reflejo';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  timeLimitMs: number;
  /** Espera antes de que aparezca el verde (ms desde el inicio de la ronda). */
  waitMs: number;
  /** Ventana máxima de reacción para el bonus de rapidez (ms). */
  maxReactionMs: number;
}

/** Simón Duelo: memorizar y repetir una secuencia de paneles iluminados. */
export interface DuelSimonRound {
  id: number;
  kind: 'simon';
  source: 'simon';
  gameId: 'simon';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  /** Tiempo para ingresar la secuencia después de la demostración (ms). */
  timeLimitMs: number;
  pads: 4 | 6;
  sequence: number[];
  flashMs: number;
  gapMs: number;
}

/** Palabras Revueltas: ordenar las letras para formar la palabra de la pista. */
export interface DuelAnagramaRound {
  id: number;
  kind: 'anagrama';
  source: 'anagrama';
  gameId: 'anagrama';
  title: string;
  accent: string;
  eyebrow: string;
  /** Pista de la palabra. */
  prompt: string;
  timeLimitMs: number;
  answerWord: string;
  /** Letras desordenadas (con repeticiones si la palabra las tiene). */
  letters: string[];
}

/** Tabla Veloz: tocar los números en orden (ascendente o descendente) lo antes posible. */
export interface DuelTablaRound {
  id: number;
  kind: 'tabla';
  source: 'tabla';
  gameId: 'tabla';
  title: string;
  accent: string;
  eyebrow: string;
  prompt: string;
  timeLimitMs: number;
  size: 3 | 4 | 5;
  order: 'asc' | 'desc';
  tiles: number[];
}

export type DuelRound =
  | DuelQuizRound
  | DuelSopaRound
  | DuelCruciRound
  | DuelRpsRound
  | DuelReflejoRound
  | DuelSimonRound
  | DuelAnagramaRound
  | DuelTablaRound;

function roundFromChallenge(
  id: number,
  gameId: SurvivalGameId,
  challenge: QuizChallenge,
): DuelQuizRound {
  const meta = SURVIVAL_GAME_META[gameId];
  return {
    id,
    kind: 'quiz',
    source: 'juego',
    gameId,
    title: meta.title,
    accent: meta.accent,
    eyebrow: challenge.eyebrow,
    prompt: challenge.prompt,
    display: challenge.display,
    options: [...challenge.options],
    answer: challenge.answer,
    optionColumns: challenge.optionColumns,
    optionSize: challenge.optionSize,
    optionVariant: challenge.optionVariant,
    reveal: challenge.reveal,
    timeLimitMs: challenge.timeLimitMs,
  };
}

function roundFromTrivia(
  id: number,
  question: TriviaQuestion,
  rng: Rng,
  timeLimitMs: number,
  optionCount: 3 | 4,
): DuelQuizRound {
  const meta = TRIVIA_META[question.category];
  const wrong = shuffle(rng, question.wrong).slice(0, optionCount - 1);
  const options = shuffle(rng, [question.correct, ...wrong]);
  return {
    id,
    kind: 'quiz',
    source: 'trivia',
    gameId: `trivia-${question.category}`,
    title: meta.title,
    accent: meta.accent,
    eyebrow: meta.eyebrow,
    prompt: question.prompt,
    display: { type: 'none' },
    options,
    answer: options.indexOf(question.correct),
    // Con 3 opciones (Preguntados Fácil) quedan en una fila en escritorio y apiladas en móvil.
    optionColumns: optionCount === 3 ? 3 : 2,
    optionSize: 'md',
    optionVariant: 'default',
    timeLimitMs,
  };
}

function pickTrivia(
  rng: Rng,
  category: TriviaCategory,
  count: number,
  used: Set<string>,
): TriviaQuestion[] {
  if (count <= 0) return [];
  const pool = shuffle(
    rng,
    TRIVIA_BANK.filter((question) => question.category === category && !used.has(question.id)),
  );
  const chosen = pool.slice(0, count);
  chosen.forEach((question) => used.add(question.id));
  return chosen;
}

function buildGameRounds(
  rng: Rng,
  gameIds: readonly SurvivalGameId[],
  tiers: readonly number[],
  timeScale: number,
  startId: number,
): DuelQuizRound[] {
  return gameIds.map((gameId, index) => {
    const challenge = generateSurvivalChallenge(gameId, {
      id: startId + index,
      tier: tiers[index] ?? 0,
      timeScale,
      rng,
    });
    if (challenge.kind !== 'quiz') {
      throw new Error(`El reto de duelo para ${gameId} debe ser de opción múltiple`);
    }
    return roundFromChallenge(startId + index, gameId, challenge);
  });
}

function buildTriviaRounds(
  rng: Rng,
  mix: TriviaMix,
  timeLimitMs: number,
  optionCount: 3 | 4,
  used: Set<string>,
  startId: number,
): DuelQuizRound[] {
  const questions = [
    ...pickTrivia(rng, 'argentina', mix.argentina, used),
    ...pickTrivia(rng, 'mundo', mix.mundo, used),
    ...pickTrivia(rng, 'ciencia', mix.ciencia, used),
  ];
  return shuffle(rng, questions).map((question, index) =>
    roundFromTrivia(startId + index, question, rng, timeLimitMs, optionCount),
  );
}

function buildSopaDeck(
  difficulty: DuelDifficulty,
  rng: Rng,
  sopaTiming: SopaTiming,
): DuelSopaRound[] {
  const puzzle = generateSopaPuzzle(difficulty, new Set(), rng);
  const mode = DUEL_MODE_META.sopa;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  const words: DuelSopaWord[] = puzzle.words.map(({ id, word }) => ({ id, word }));
  if (sopaTiming === 'completa') {
    return [
      {
        id: 1,
        kind: 'sopa',
        source: 'sopa',
        gameId: 'sopa',
        title: mode.name,
        accent: mode.accent,
        eyebrow: `Sopa de letras · Tiempo completo · ${diff.label}`,
        prompt: `Encontrá las ${words.length} palabras escondidas`,
        timeLimitMs: puzzle.timeTotalMs,
        sopaMode: 'completa',
        rows: puzzle.rows,
        cols: puzzle.cols,
        grid: puzzle.grid,
        words,
        placements: puzzle.placements.map((placement) => ({
          wordId: placement.wordId,
          cells: [...placement.cells],
        })),
      },
    ];
  }
  const placements = shuffle(rng, puzzle.placements);
  return placements.map((placement, index) => {
    const word = puzzle.words.find((item) => item.id === placement.wordId);
    if (!word) throw new Error('La sopa de letras tiene una palabra sin colocar');
    return {
      id: index + 1,
      kind: 'sopa',
      source: 'sopa',
      gameId: 'sopa',
      title: mode.name,
      accent: mode.accent,
      eyebrow: `Sopa de letras · ${diff.label}`,
      prompt: `Encontrá ${word.word}`,
      timeLimitMs: puzzle.timePerWordMs,
      sopaMode: 'palabra',
      rows: puzzle.rows,
      cols: puzzle.cols,
      grid: puzzle.grid,
      wordId: word.id,
      targetWord: word.word,
      answerCells: [...placement.cells],
      words,
    };
  });
}

function buildCrucigramaDeck(difficulty: DuelDifficulty, rng: Rng): DuelCruciRound[] {
  const mode = DUEL_MODE_META.crucigrama;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  return buildCrucigramaRounds(difficulty, rng).map((round, index) => ({
    id: index + 1,
    kind: 'crucigrama',
    source: 'crucigrama',
    gameId: 'crucigrama',
    title: 'Crucigrama Criollo',
    accent: mode.accent,
    eyebrow: `Crucigrama · ${diff.label}`,
    prompt: round.clue,
    timeLimitMs: round.timeLimitMs,
    answerWord: round.answer,
    revealIndices: round.revealIndices,
  }));
}

function buildRpsDeck(difficulty: DuelDifficulty): DuelRpsRound[] {
  const config = RPS_CONFIG[difficulty];
  const meta = DUEL_MODE_META.rps;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  return Array.from({ length: config.rounds }, (_, index) => ({
    id: index + 1,
    kind: 'rps',
    source: 'rps',
    gameId: 'rps',
    title: meta.name,
    accent: meta.accent,
    eyebrow: `Piedra, papel o tijera · ${diff.label}`,
    prompt: 'Elegí tu jugada',
    timeLimitMs: config.timeLimitMs,
  }));
}

function buildReflejoDeck(difficulty: DuelDifficulty, rng: Rng): DuelReflejoRound[] {
  const config = REFLEJO_DUEL_CONFIG[difficulty];
  const meta = DUEL_MODE_META.reflejo;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  return Array.from({ length: config.rounds }, (_, index) => {
    const steps = Math.floor((config.waitMaxMs - config.waitMinMs) / 100);
    const waitMs = config.waitMinMs + Math.floor(rng() * (steps + 1)) * 100;
    return {
      id: index + 1,
      kind: 'reflejo',
      source: 'reflejo',
      gameId: 'reflejo',
      title: meta.name,
      accent: meta.accent,
      eyebrow: `Reflejo Verde · ${diff.label}`,
      prompt: '¿Quién toca primero el verde?',
      timeLimitMs: waitMs + config.maxReactionMs + 900,
      waitMs,
      maxReactionMs: config.maxReactionMs,
    };
  });
}

function buildSimonDeck(difficulty: DuelDifficulty, rng: Rng): DuelSimonRound[] {
  const config = SIMON_DUEL_CONFIG[difficulty];
  const meta = DUEL_MODE_META.simon;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  return Array.from({ length: config.rounds }, (_, index) => ({
    id: index + 1,
    kind: 'simon',
    source: 'simon',
    gameId: 'simon',
    title: meta.name,
    accent: meta.accent,
    eyebrow: `Simón Duelo · ${diff.label}`,
    prompt: 'Repetí la secuencia',
    timeLimitMs: 3000 + config.length * 800,
    pads: config.pads,
    sequence: Array.from({ length: config.length }, () => Math.floor(rng() * config.pads)),
    flashMs: config.flashMs,
    gapMs: config.gapMs,
  }));
}

function buildAnagramaDeck(difficulty: DuelDifficulty, rng: Rng): DuelAnagramaRound[] {
  const config = ANAGRAMA_CONFIG[difficulty];
  const meta = DUEL_MODE_META.anagrama;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  const pool = shuffle(
    rng,
    CRUCI_DUEL_POOL.filter(
      (entry) => entry.answer.length >= config.minLen && entry.answer.length <= config.maxLen,
    ),
  );
  if (pool.length < config.rounds) {
    throw new Error('No hay suficientes palabras para Palabras Revueltas');
  }
  return pool.slice(0, config.rounds).map((entry, index) => {
    let letters = shuffle(rng, [...entry.answer]);
    // Evitar que la palabra salga ya ordenada cuando tiene más de una letra distinta.
    for (let tries = 0; tries < 10 && letters.join('') === entry.answer && new Set(letters).size > 1; tries += 1) {
      letters = shuffle(rng, [...entry.answer]);
    }
    return {
      id: index + 1,
      kind: 'anagrama',
      source: 'anagrama',
      gameId: 'anagrama',
      title: meta.name,
      accent: meta.accent,
      eyebrow: `Palabras Revueltas · ${diff.label}`,
      prompt: entry.clue,
      timeLimitMs: config.timeLimitMs,
      answerWord: entry.answer,
      letters,
    };
  });
}

function buildTablaDeck(difficulty: DuelDifficulty, rng: Rng): DuelTablaRound[] {
  const config = TABLA_DUEL_CONFIG[difficulty];
  const meta = DUEL_MODE_META.tabla;
  const diff = DUEL_DIFFICULTY_META[difficulty];
  const total = config.size * config.size;
  const numbers = Array.from({ length: total }, (_, index) => index + 1);
  return Array.from({ length: config.rounds }, (_, index) => ({
    id: index + 1,
    kind: 'tabla',
    source: 'tabla',
    gameId: 'tabla',
    title: meta.name,
    accent: meta.accent,
    eyebrow: `Tabla Veloz · ${diff.label}`,
    prompt: config.order === 'asc' ? `Tocá del 1 al ${total}` : `Tocá del ${total} al 1`,
    timeLimitMs: config.timeLimitMs,
    size: config.size,
    order: config.order,
    tiles: shuffle(rng, numbers),
  }));
}

/**
 * Arma la baraja de una partida según el modo, la dificultad y la modalidad de sopa:
 * - mixto: retos de minijuegos sin repetir + preguntas de cultura general.
 * - rapido: solo retos de opción múltiple de los juegos de Sinapsis.
 * - preguntados: solo preguntas de cultura general.
 * - sopa: por palabra (cada palabra es una ronda) o tiempo completo (una ronda con todo el tablero).
 * - crucigrama: pistas de palabras de los crucigramas de Sinapsis.
 * - rps, reflejo, simon, anagrama y tabla: juegos interactivos de duelo.
 */
export function buildDuelDeck(
  mode: DuelMode = DEFAULT_DUEL_MODE,
  difficulty: DuelDifficulty = DEFAULT_DUEL_DIFFICULTY,
  rng: Rng = Math.random,
  sopaTiming: SopaTiming = DEFAULT_SOPA_TIMING,
): DuelRound[] {
  if (mode === 'sopa') return buildSopaDeck(difficulty, rng, sopaTiming);
  if (mode === 'crucigrama') return buildCrucigramaDeck(difficulty, rng);
  if (mode === 'rps') return buildRpsDeck(difficulty);
  if (mode === 'reflejo') return buildReflejoDeck(difficulty, rng);
  if (mode === 'simon') return buildSimonDeck(difficulty, rng);
  if (mode === 'anagrama') return buildAnagramaDeck(difficulty, rng);
  if (mode === 'tabla') return buildTablaDeck(difficulty, rng);

  const rounds: DuelRound[] = [];
  if (mode === 'mixto') {
    const config = MIXTO_CONFIG[difficulty];
    const gameIds = shuffle(rng, [...QUIZ_GAME_IDS]).slice(0, config.gameRounds);
    rounds.push(...buildGameRounds(rng, gameIds, config.tiers, config.timeScale, 1));
    rounds.push(
      ...buildTriviaRounds(
        rng,
        config.trivia,
        config.triviaTimeMs,
        4,
        new Set<string>(),
        config.gameRounds + 1,
      ),
    );
  } else if (mode === 'rapido') {
    const config = RAPIDO_CONFIG[difficulty];
    const gameIds = shuffle(rng, [...QUIZ_GAME_IDS]).slice(0, config.rounds);
    rounds.push(...buildGameRounds(rng, gameIds, config.tiers, config.timeScale, 1));
  } else {
    const config = PREGUNTADOS_CONFIG[difficulty];
    rounds.push(
      ...buildTriviaRounds(
        rng,
        config.trivia,
        config.timeMs,
        config.optionCount,
        new Set<string>(),
        1,
      ),
    );
  }

  // Mezcla final y numeración 1..N.
  return shuffle(rng, rounds).map((round, index) => ({ ...round, id: index + 1 }) as DuelRound);
}

/* ==========================================================================
   Puntuación y resultado de rondas
   ========================================================================== */

/**
 * Respuesta tal como viaja entre dispositivos: opción (quiz), casillas o ids de palabras (sopa)
 * o texto (crucigrama). En la sopa de tiempo completo el array contiene los ids de las palabras
 * encontradas; en la sopa por palabra, las casillas de la palabra objetivo.
 */
export type DuelAnswerValue = number | number[] | string;

export interface DuelAnswer {
  value: DuelAnswerValue | null;
  ms: number;
}

export interface PlayerRoundOutcome {
  value: DuelAnswerValue | null;
  ms: number;
  correct: boolean;
  points: number;
  speedBonus: number;
}

export interface DuelRoundResult {
  roundId: number;
  /** Respuesta correcta: índice de opción, casillas de la palabra o palabra normalizada. */
  correct: DuelAnswerValue;
  host: PlayerRoundOutcome;
  guest: PlayerRoundOutcome;
}

/** Pasa una palabra a mayúsculas, sin tildes ni signos (la Ñ se conserva como letra propia). */
export function normalizeDuelWord(raw: string): string {
  const upper = String(raw ?? '')
    .normalize('NFC')
    .toUpperCase();
  let out = '';
  for (const char of upper) {
    if (char === 'Ñ') {
      out += 'Ñ';
      continue;
    }
    const base = char.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (/^[A-Z]$/.test(base)) out += base;
  }
  return out;
}

function sameCells(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((value, index) => value === sortedB[index]);
}

/** Devuelve las casillas si forman una línea recta completa dentro del tablero; si no, null. */
function straightLine(cells: readonly number[], rows: number, cols: number): number[] | null {
  if (cells.length < 2) return null;
  if (cells.some((cell) => !Number.isInteger(cell) || cell < 0 || cell >= rows * cols)) return null;
  const line = lineBetween(cells[0], cells[cells.length - 1], rows, cols);
  if (!line || line.length !== cells.length) return null;
  return line.every((cell, index) => cell === cells[index]) ? line : null;
}

/** Jugadas de Piedra, Papel o Tijera en el orden que viaja por la red (0, 1, 2). */
export const RPS_CHOICES: readonly { id: number; name: string; emoji: string }[] = [
  { id: 0, name: 'Piedra', emoji: '✊' },
  { id: 1, name: 'Papel', emoji: '✋' },
  { id: 2, name: 'Tijera', emoji: '✌️' },
];

/** true si la jugada `a` vence a `b` (0 piedra, 1 papel, 2 tijera). */
export function rpsBeats(a: number, b: number): boolean {
  return a !== b && (a - b + 3) % 3 === 1;
}

/** Texto legible con emoji de una jugada de piedra, papel o tijera. */
export function rpsChoiceLabel(value: DuelAnswerValue | null | undefined): string {
  if (typeof value !== 'number') return 'sin jugada';
  const choice = RPS_CHOICES.find((item) => item.id === value);
  return choice ? `${choice.emoji} ${choice.name}` : 'sin jugada';
}

/**
 * Valida y normaliza lo que respondió un jugador según el tipo de ronda.
 * Devuelve null si la respuesta no tiene el formato esperado (se trata como "sin respuesta").
 */
export function normalizeDuelAnswerValue(round: DuelRound, raw: unknown): DuelAnswerValue | null {
  if (round.kind === 'quiz') {
    return typeof raw === 'number' &&
      Number.isInteger(raw) &&
      raw >= 0 &&
      raw < round.options.length
      ? raw
      : null;
  }
  if (round.kind === 'sopa') {
    if (!Array.isArray(raw) || !raw.every((item) => typeof item === 'number')) return null;
    if (round.sopaMode === 'completa') {
      if (!raw.every((item) => Number.isInteger(item))) return null;
      const validIds = new Set(round.words.map((word) => word.id));
      const found = [...new Set(raw as number[])]
        .filter((wordId) => validIds.has(wordId))
        .sort((a, b) => a - b);
      return found.length > 0 ? found : null;
    }
    return straightLine(raw as number[], round.rows, round.cols);
  }
  if (round.kind === 'rps') {
    return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw < 3 ? raw : null;
  }
  if (round.kind === 'reflejo') {
    return raw === 0 || raw === 1 ? raw : null;
  }
  if (round.kind === 'simon') {
    if (typeof raw !== 'string' || !/^[0-9]+$/.test(raw)) return null;
    if (raw.length < 1 || raw.length > round.sequence.length) return null;
    if ([...raw].some((digit) => Number(digit) >= round.pads)) return null;
    return raw;
  }
  if (round.kind === 'tabla') {
    return typeof raw === 'number' &&
      Number.isInteger(raw) &&
      raw >= 0 &&
      raw <= round.tiles.length
      ? raw
      : null;
  }
  if (typeof raw !== 'string') return null;
  const word = normalizeDuelWord(raw);
  return word.length > 0 ? word : null;
}

function matchesDuelAnswer(round: DuelRound, value: DuelAnswerValue): boolean {
  if (round.kind === 'quiz') return value === round.answer;
  if (round.kind === 'sopa') {
    if (round.sopaMode === 'completa') {
      return Array.isArray(value) && value.length >= round.words.length;
    }
    return Array.isArray(value) && sameCells(value, round.answerCells);
  }
  if (round.kind === 'rps') return false;
  if (round.kind === 'reflejo') return value === 1;
  if (round.kind === 'simon') return typeof value === 'string' && value === round.sequence.join('');
  if (round.kind === 'tabla') return typeof value === 'number' && value === round.tiles.length;
  return typeof value === 'string' && value === normalizeDuelWord(round.answerWord);
}

/** Respuesta correcta de una ronda, en el formato que usan los resultados y la revelación. */
export function duelCorrectAnswer(round: DuelRound): DuelAnswerValue {
  if (round.kind === 'quiz') return round.answer;
  if (round.kind === 'sopa') {
    if (round.sopaMode === 'completa') {
      return round.words.map((word) => word.id).sort((a, b) => a - b);
    }
    return [...round.answerCells];
  }
  if (round.kind === 'rps') return -1;
  if (round.kind === 'reflejo') return 1;
  if (round.kind === 'simon') return round.sequence.join('');
  if (round.kind === 'tabla') return round.tiles.length;
  return normalizeDuelWord(round.answerWord);
}

export interface DuelMatchSummary {
  hostName: string;
  guestName: string;
  hostScore: number;
  guestScore: number;
  hostCorrect: number;
  guestCorrect: number;
  rounds: number;
  /** Solo en sopa de tiempo completo: palabras encontradas por cada jugador y total del tablero. */
  hostWords?: number;
  guestWords?: number;
  totalWords?: number;
  winner: 'host' | 'guest' | 'draw';
}

/** 100 puntos por acierto + hasta 50 de bonus por rapidez. */
export function scoreDuelAnswer(
  round: DuelRound,
  answer: DuelAnswer | null | undefined,
): PlayerRoundOutcome {
  const limit = Math.max(1, round.timeLimitMs);
  if (!answer || answer.value === null || answer.value === undefined) {
    return { value: null, ms: limit, correct: false, points: 0, speedBonus: 0 };
  }
  const ms = clamp(Math.round(Number.isFinite(answer.ms) ? answer.ms : limit), 0, limit);
  const value = normalizeDuelAnswerValue(round, answer.value);
  if (value === null) {
    return { value: null, ms, correct: false, points: 0, speedBonus: 0 };
  }
  if (round.kind === 'sopa' && round.sopaMode === 'completa') {
    // Tiempo completo: 100 pts por cada palabra encontrada y bonus de rapidez si completa el tablero.
    const found = Array.isArray(value) ? value.length : 0;
    const allFound = found >= round.words.length;
    const speedBonus = allFound
      ? Math.round(DUEL_SPEED_BONUS * clamp(1 - ms / limit, 0, 1))
      : 0;
    return {
      value,
      ms,
      correct: allFound,
      points: found * DUEL_BASE_POINTS + speedBonus,
      speedBonus,
    };
  }
  if (round.kind === 'reflejo') {
    if (value === 0) {
      // Salida en falso: tocó antes de que apareciera el verde.
      return { value: 0, ms, correct: false, points: 0, speedBonus: 0 };
    }
    const reactionMs = clamp(ms - round.waitMs, 0, round.maxReactionMs);
    const speedBonus = Math.round(
      DUEL_SPEED_BONUS * clamp(1 - reactionMs / Math.max(1, round.maxReactionMs), 0, 1),
    );
    return {
      value: 1,
      ms: reactionMs,
      correct: true,
      points: DUEL_BASE_POINTS + speedBonus,
      speedBonus,
    };
  }
  if (round.kind === 'rps') {
    // Piedra, papel o tijera se resuelve en conjunto en resolveDuelRound.
    return { value, ms, correct: false, points: 0, speedBonus: 0 };
  }
  if (!matchesDuelAnswer(round, value)) {
    return { value, ms, correct: false, points: 0, speedBonus: 0 };
  }
  const speedBonus = Math.round(DUEL_SPEED_BONUS * clamp(1 - ms / limit, 0, 1));
  return {
    value,
    ms,
    correct: true,
    points: DUEL_BASE_POINTS + speedBonus,
    speedBonus,
  };
}

function resolveRpsRound(
  round: DuelRpsRound,
  hostAnswer: DuelAnswer | null | undefined,
  guestAnswer: DuelAnswer | null | undefined,
): DuelRoundResult {
  const limit = Math.max(1, round.timeLimitMs);
  const read = (answer: DuelAnswer | null | undefined) => {
    const ms = clamp(
      Math.round(Number.isFinite(answer?.ms) ? Number(answer?.ms) : limit),
      0,
      limit,
    );
    const normalized =
      answer && answer.value !== null && answer.value !== undefined
        ? normalizeDuelAnswerValue(round, answer.value)
        : null;
    return { value: typeof normalized === 'number' ? normalized : null, ms };
  };
  const host = read(hostAnswer);
  const guest = read(guestAnswer);
  let winner: 'host' | 'guest' | null = null;
  if (host.value !== null && guest.value !== null) {
    if (rpsBeats(host.value, guest.value)) winner = 'host';
    else if (rpsBeats(guest.value, host.value)) winner = 'guest';
  } else if (host.value !== null) {
    winner = 'host';
  } else if (guest.value !== null) {
    winner = 'guest';
  }
  const outcome = (pick: typeof host, won: boolean): PlayerRoundOutcome => {
    const speedBonus = won
      ? Math.round(DUEL_SPEED_BONUS * clamp(1 - pick.ms / limit, 0, 1))
      : 0;
    return {
      value: pick.value,
      ms: pick.ms,
      correct: won,
      points: won ? DUEL_BASE_POINTS + speedBonus : 0,
      speedBonus,
    };
  };
  const winningValue = winner === 'host' ? host.value : winner === 'guest' ? guest.value : -1;
  return {
    roundId: round.id,
    correct: winningValue ?? -1,
    host: outcome(host, winner === 'host'),
    guest: outcome(guest, winner === 'guest'),
  };
}

export function resolveDuelRound(
  round: DuelRound,
  hostAnswer: DuelAnswer | null | undefined,
  guestAnswer: DuelAnswer | null | undefined,
): DuelRoundResult {
  if (round.kind === 'rps') return resolveRpsRound(round, hostAnswer, guestAnswer);
  return {
    roundId: round.id,
    correct: duelCorrectAnswer(round),
    host: scoreDuelAnswer(round, hostAnswer),
    guest: scoreDuelAnswer(round, guestAnswer),
  };
}

/** Gana quien tiene más puntos; si empatan, quien acertó más rondas. */
export function duelWinner(
  hostScore: number,
  guestScore: number,
  hostCorrect: number,
  guestCorrect: number,
): 'host' | 'guest' | 'draw' {
  if (hostScore !== guestScore) return hostScore > guestScore ? 'host' : 'guest';
  if (hostCorrect !== guestCorrect) return hostCorrect > guestCorrect ? 'host' : 'guest';
  return 'draw';
}

export function buildMatchSummary(params: {
  hostName: string;
  guestName: string;
  hostScore: number;
  guestScore: number;
  hostCorrect: number;
  guestCorrect: number;
  rounds: number;
  hostWords?: number;
  guestWords?: number;
  totalWords?: number;
}): DuelMatchSummary {
  const summary: DuelMatchSummary = {
    ...params,
    winner: duelWinner(
      params.hostScore,
      params.guestScore,
      params.hostCorrect,
      params.guestCorrect,
    ),
  };
  return summary;
}

/* ==========================================================================
   Protocolo entre dispositivos
   ========================================================================== */

export interface GuestHello {
  type: 'hello';
  name: string;
}

export interface DuelSetup {
  mode: DuelMode;
  difficulty: DuelDifficulty;
  sopaTiming: SopaTiming;
}

export interface HostWelcome {
  type: 'welcome';
  hostName: string;
  totalRounds: number;
  mode: DuelMode;
  difficulty: DuelDifficulty;
  sopaTiming: SopaTiming;
}

/** El anfitrión cambió el juego, la dificultad o la modalidad de sopa mientras esperaba en la sala. */
export interface HostConfig {
  type: 'config';
  mode: DuelMode;
  difficulty: DuelDifficulty;
  sopaTiming: SopaTiming;
  totalRounds: number;
}

export interface HostStart {
  type: 'start';
  hostName: string;
  guestName: string;
  totalRounds: number;
  mode: DuelMode;
  difficulty: DuelDifficulty;
  sopaTiming: SopaTiming;
  round: DuelRound;
}

export interface HostRound {
  type: 'round';
  round: DuelRound;
}

export interface HostRoundResult {
  type: 'round-result';
  result: DuelRoundResult;
  hostScore: number;
  guestScore: number;
  isLast: boolean;
}

export interface HostMatchEnd {
  type: 'match-end';
  summary: DuelMatchSummary;
}

export interface GuestAnswer {
  type: 'answer';
  roundId: number;
  value: DuelAnswerValue | null;
  ms: number;
}

export interface GuestRematchRequest {
  type: 'rematch-request';
}

export type HostToGuest =
  | HostWelcome
  | HostConfig
  | HostStart
  | HostRound
  | HostRoundResult
  | HostMatchEnd;
export type GuestToHost = GuestHello | GuestAnswer | GuestRematchRequest;
export type DuelWireMessage = HostToGuest | GuestToHost;

export const MAX_PLAYER_NAME_LENGTH = 16;

export function cleanPlayerName(raw: string, fallback: string): string {
  const trimmed = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return (trimmed || fallback).slice(0, MAX_PLAYER_NAME_LENGTH);
}
