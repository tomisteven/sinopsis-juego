import { clamp, shuffle, type Rng } from '../../lib/random';
import {
  SURVIVAL_GAME_META,
  generateSurvivalChallenge,
  type QuizChallenge,
  type SurvivalGameId,
} from '../maraton-sinapsis/logic';

/** Rondas de una partida de Duelo Sinapsis. */
export const DUEL_ROUNDS = 10;
export const DUEL_GAME_ROUNDS = 6;
export const DUEL_TRIVIA_ROUNDS = 4;
/** Tiempo de respuesta de las preguntas de cultura general (ms). */
export const DUEL_TRIVIA_TIME_MS = 9000;
/** Multiplicador de tiempo para los retos generados por los minijuegos. */
export const DUEL_TIME_SCALE = 0.95;
/** Tiempo que se muestra el resultado de cada ronda antes de pasar a la siguiente. */
export const DUEL_RESULT_MS = 2800;
/** Margen extra que espera el anfitrión por la respuesta del rival antes de cerrar la ronda. */
export const DUEL_ANSWER_GRACE_MS = 1500;
export const DUEL_BASE_POINTS = 100;
export const DUEL_SPEED_BONUS = 50;
export const DUEL_ROOM_PREFIX = 'sinapsis-duelo-v1-';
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

export interface DuelRound {
  id: number;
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

function roundFromChallenge(id: number, gameId: SurvivalGameId, challenge: QuizChallenge): DuelRound {
  const meta = SURVIVAL_GAME_META[gameId];
  return {
    id,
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

function roundFromTrivia(id: number, question: TriviaQuestion, rng: Rng): DuelRound {
  const meta = TRIVIA_META[question.category];
  const options = shuffle(rng, [question.correct, ...question.wrong]);
  return {
    id,
    source: 'trivia',
    gameId: `trivia-${question.category}`,
    title: meta.title,
    accent: meta.accent,
    eyebrow: meta.eyebrow,
    prompt: question.prompt,
    display: { type: 'none' },
    options,
    answer: options.indexOf(question.correct),
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    timeLimitMs: DUEL_TRIVIA_TIME_MS,
  };
}

function pickTrivia(
  rng: Rng,
  category: TriviaCategory,
  count: number,
  used: Set<string>,
): TriviaQuestion[] {
  const pool = shuffle(
    rng,
    TRIVIA_BANK.filter((question) => question.category === category && !used.has(question.id)),
  );
  const chosen = pool.slice(0, count);
  chosen.forEach((question) => used.add(question.id));
  return chosen;
}

/**
 * Arma la baraja de una partida: 6 retos de minijuegos (sin repetir) y 4 preguntas de
 * cultura general (2 argentinas, 1 del mundo y 1 de ciencia y cultura), en orden aleatorio.
 */
export function buildDuelDeck(rng: Rng = Math.random): DuelRound[] {
  const rounds: DuelRound[] = [];

  // 1) Retos de los minijuegos con opciones múltiples.
  const gameIds = shuffle(rng, [...QUIZ_GAME_IDS]).slice(0, DUEL_GAME_ROUNDS);
  const tiers = [0, 0, 1, 1, 2, 2];
  gameIds.forEach((gameId, index) => {
    const tier = tiers[index] ?? 0;
    const challenge = generateSurvivalChallenge(gameId, {
      id: index + 1,
      tier,
      timeScale: DUEL_TIME_SCALE,
      rng,
    });
    if (challenge.kind !== 'quiz') {
      throw new Error(`El reto de duelo para ${gameId} debe ser de opción múltiple`);
    }
    rounds.push(roundFromChallenge(index + 1, gameId, challenge));
  });

  // 2) Preguntas de cultura general.
  const usedTrivia = new Set<string>();
  const triviaQuestions = [
    ...pickTrivia(rng, 'argentina', 2, usedTrivia),
    ...pickTrivia(rng, 'mundo', 1, usedTrivia),
    ...pickTrivia(rng, 'ciencia', 1, usedTrivia),
  ];
  triviaQuestions.forEach((question, index) => {
    rounds.push(roundFromTrivia(DUEL_GAME_ROUNDS + index + 1, question, rng));
  });

  // 3) Mezcla final y numeración 1..N.
  return shuffle(rng, rounds).map((round, index) => ({ ...round, id: index + 1 }));
}

/* ==========================================================================
   Puntuación y resultado de rondas
   ========================================================================== */

export interface DuelAnswer {
  option: number | null;
  ms: number;
}

export interface PlayerRoundOutcome {
  option: number | null;
  ms: number;
  correct: boolean;
  points: number;
  speedBonus: number;
}

export interface DuelRoundResult {
  roundId: number;
  answer: number;
  host: PlayerRoundOutcome;
  guest: PlayerRoundOutcome;
}

export interface DuelMatchSummary {
  hostName: string;
  guestName: string;
  hostScore: number;
  guestScore: number;
  hostCorrect: number;
  guestCorrect: number;
  rounds: number;
  winner: 'host' | 'guest' | 'draw';
}

/** 100 puntos por acertar + hasta 50 de bonus por rapidez. */
export function scoreDuelAnswer(
  round: Pick<DuelRound, 'answer' | 'timeLimitMs'>,
  answer: DuelAnswer | null | undefined,
): PlayerRoundOutcome {
  const limit = Math.max(1, round.timeLimitMs);
  if (!answer || answer.option === null || answer.option === undefined) {
    return { option: null, ms: limit, correct: false, points: 0, speedBonus: 0 };
  }
  const ms = clamp(Math.round(Number.isFinite(answer.ms) ? answer.ms : limit), 0, limit);
  const correct = answer.option === round.answer;
  if (!correct) {
    return { option: answer.option, ms, correct: false, points: 0, speedBonus: 0 };
  }
  const speedBonus = Math.round(DUEL_SPEED_BONUS * clamp(1 - ms / limit, 0, 1));
  return {
    option: answer.option,
    ms,
    correct: true,
    points: DUEL_BASE_POINTS + speedBonus,
    speedBonus,
  };
}

export function resolveDuelRound(
  round: Pick<DuelRound, 'id' | 'answer' | 'timeLimitMs'>,
  hostAnswer: DuelAnswer | null | undefined,
  guestAnswer: DuelAnswer | null | undefined,
): DuelRoundResult {
  return {
    roundId: round.id,
    answer: round.answer,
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
}): DuelMatchSummary {
  return {
    ...params,
    winner: duelWinner(
      params.hostScore,
      params.guestScore,
      params.hostCorrect,
      params.guestCorrect,
    ),
  };
}

/* ==========================================================================
   Protocolo entre dispositivos
   ========================================================================== */

export interface GuestHello {
  type: 'hello';
  name: string;
}

export interface HostWelcome {
  type: 'welcome';
  hostName: string;
  totalRounds: number;
}

export interface HostStart {
  type: 'start';
  hostName: string;
  guestName: string;
  totalRounds: number;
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
  option: number | null;
  ms: number;
}

export interface GuestRematchRequest {
  type: 'rematch-request';
}

export type HostToGuest = HostWelcome | HostStart | HostRound | HostRoundResult | HostMatchEnd;
export type GuestToHost = GuestHello | GuestAnswer | GuestRematchRequest;
export type DuelWireMessage = HostToGuest | GuestToHost;

export const MAX_PLAYER_NAME_LENGTH = 16;

export function cleanPlayerName(raw: string, fallback: string): string {
  const trimmed = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return (trimmed || fallback).slice(0, MAX_PLAYER_NAME_LENGTH);
}
