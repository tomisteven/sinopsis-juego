import type { Rng } from '../../lib/random';
import { clamp, pick, randInt, sampleUnique, shuffle } from '../../lib/random';
import { generateCalculoQuestion, type CalculoConfig } from '../calculo-relampago/logic';
import { generateEcuacionQuestion, type EcuacionConfig } from '../ecuacion-x/logic';
import { generatePatronPuzzle, type PatronConfig, type PatternType } from '../patron-perdido/logic';
import { generateBalanzaPuzzle, type BalanzaConfig } from '../balanza-oculta/logic';
import { evaluateGuess, type GuessMark } from '../codigo-secreto/logic';
import { generateDuelQuestion, type DueloConfig } from '../duelo-de-cifras/logic';
import { generateTablaBoard } from '../tabla-veloz/logic';
import { generateCazaRound, type CazaConfig, type CazaRule } from '../caza-numeros/logic';
import { planReaction, type ReactionPlan, type ReflejoConfig } from '../reflejo-verde/logic';
import { generateScramble } from '../puzzle-deslizante/logic';
import { fillSolvedGrid } from '../sudoku-estelar/logic';
import { getCluesFromGrid, patternToGrid, type NonogramClues } from '../nonograma-numerico/logic';
import { generateSumaBoard } from '../suma-exacta/logic';
import { MEMORY_SYMBOLS } from '../memoria-gemela/logic';
import { generateDigits } from '../camara-de-digitos/logic';
import { moveFusion } from '../fusion-2048/logic';

/** Los 17 juegos que rotan en la modalidad de supervivencia. */
export const SURVIVAL_GAME_IDS = [
  'calculo-relampago',
  'suma-exacta',
  'ecuacion-x',
  'patron-perdido',
  'codigo-secreto',
  'balanza-oculta',
  'fusion-2048',
  'sudoku-estelar',
  'nonograma-numerico',
  'camara-de-digitos',
  'duelo-de-cifras',
  'memoria-gemela',
  'simon-numerico',
  'tabla-veloz',
  'caza-numeros',
  'reflejo-verde',
  'puzzle-deslizante',
] as const;

export type SurvivalGameId = (typeof SURVIVAL_GAME_IDS)[number];

export const SURVIVAL_GAME_META: Record<SurvivalGameId, { title: string; accent: string }> = {
  'calculo-relampago': { title: 'Cálculo Relámpago', accent: '#5cd6ff' },
  'suma-exacta': { title: 'Suma Exacta', accent: '#62a8ff' },
  'ecuacion-x': { title: 'Ecuación X', accent: '#45e0c1' },
  'patron-perdido': { title: 'Patrón Perdido', accent: '#b39dff' },
  'codigo-secreto': { title: 'Código Secreto', accent: '#c084fc' },
  'balanza-oculta': { title: 'Balanza Oculta', accent: '#8f9dff' },
  'fusion-2048': { title: '2048 Fusión', accent: '#ffc857' },
  'sudoku-estelar': { title: 'Sudoku Estelar', accent: '#63c7ff' },
  'nonograma-numerico': { title: 'Nonograma Numérico', accent: '#c4a1ff' },
  'camara-de-digitos': { title: 'Cámara de Dígitos', accent: '#5eead4' },
  'duelo-de-cifras': { title: 'Duelo de Cifras', accent: '#ff7a8a' },
  'memoria-gemela': { title: 'Memoria Gemela', accent: '#ff7f9f' },
  'simon-numerico': { title: 'Simón Numérico', accent: '#ff9d7a' },
  'tabla-veloz': { title: 'Tabla Veloz', accent: '#ffc24b' },
  'caza-numeros': { title: 'Caza Números', accent: '#ff9248' },
  'reflejo-verde': { title: 'Reflejo Verde', accent: '#b8ee4a' },
  'puzzle-deslizante': { title: 'Puzzle Deslizante', accent: '#e879f9' },
};

export const MARATHON_MAX_TIER = 4;

export interface MarathonConfig {
  /** Nivel de dificultad inicial de los retos (0 = más fácil, 4 = maestro). */
  startTier: number;
  /** Multiplicador del tiempo disponible en cada reto. */
  timeScale: number;
}

export interface SurvivalChallengeBase {
  id: number;
  gameId: SurvivalGameId;
  tier: number;
  timeLimitMs: number;
}

export interface CodeClueRow {
  guess: number[];
  marks: GuessMark[];
  exact: number;
  misplaced: number;
}

export type QuizDisplay =
  | { type: 'none' }
  | { type: 'equation'; text: string }
  | { type: 'sequence'; chips: (number | null)[] }
  | { type: 'balance'; lines: string[]; targetSymbol: string }
  | {
      type: 'sudoku';
      size: number;
      boxRows: number;
      boxCols: number;
      cells: number[];
      missingIndex: number;
    }
  | {
      type: 'nonogram';
      size: number;
      clues: NonogramClues;
      cells: number[];
      hiddenRow: number;
    }
  | { type: 'f2048'; size: number; board: number[] }
  | { type: 'code-clues'; rows: CodeClueRow[] };

export type QuizReveal =
  | { type: 'digits'; digits: number[]; showMs: number; instruction: string }
  | {
      type: 'cards';
      cols: number;
      cards: { symbol: string }[];
      askIndex: number;
      showMs: number;
    }
  | { type: 'simon'; pads: number; sequence: number[]; flashMs: number; gapMs: number };

export interface QuizChallenge extends SurvivalChallengeBase {
  kind: 'quiz';
  eyebrow: string;
  prompt: string;
  display: QuizDisplay;
  options: string[];
  answer: number;
  optionColumns: 2 | 3 | 4;
  optionSize: 'md' | 'lg';
  optionVariant: 'default' | 'duel' | 'code';
  reveal?: QuizReveal;
}

export interface SumaChallenge extends SurvivalChallengeBase {
  kind: 'suma';
  prompt: string;
  target: number;
  tiles: number[];
  solutionIndices: number[];
  gridSize: 3 | 4;
}

export interface TablaChallenge extends SurvivalChallengeBase {
  kind: 'tabla';
  prompt: string;
  size: 3 | 4;
  order: 'asc' | 'desc';
  numbers: number[];
}

export interface CazaChallenge extends SurvivalChallengeBase {
  kind: 'caza';
  prompt: string;
  rule: CazaRule;
  holes: 9 | 12 | 16;
  columns: 3 | 4;
  cards: { hole: number; value: number }[];
  targetHole: number;
}

export interface ReflejoChallenge extends SurvivalChallengeBase {
  kind: 'reflejo';
  prompt: string;
  plan: ReactionPlan;
  maxReactionMs: number;
}

export interface DeslizanteChallenge extends SurvivalChallengeBase {
  kind: 'deslizante';
  prompt: string;
  tiles: number[];
  maxMoves: number;
}

export type SurvivalChallenge =
  | QuizChallenge
  | SumaChallenge
  | TablaChallenge
  | CazaChallenge
  | ReflejoChallenge
  | DeslizanteChallenge;

export interface ChallengeSuccess {
  timeLeftMs: number;
  /** Opcional: ratio de velocidad 0-1 si el reto lo calcula de forma propia (Reflejo). */
  speedRatio?: number;
}

export interface ChallengeContext {
  id: number;
  tier: number;
  timeScale: number;
  rng: Rng;
}

interface SurvivalNonogram {
  size: 5 | 6 | 8;
  pattern: string[];
}

/** Patrones de solución única para los retos de Nonograma (verificado en tests). */
export const SURVIVAL_NONOGRAMS: readonly SurvivalNonogram[] = [
  { size: 5, pattern: ['00100', '01110', '11111', '01110', '00100'] },
  { size: 5, pattern: ['01010', '11111', '11111', '01110', '00100'] },
  { size: 6, pattern: ['001100', '011110', '111111', '011110', '011110', '011110'] },
  { size: 6, pattern: ['001100', '011110', '111111', '001100', '011110', '001100'] },
  {
    size: 8,
    pattern: [
      '10100101',
      '10000001',
      '11000011',
      '10000001',
      '10000001',
      '11000011',
      '10000001',
      '10100101',
    ],
  },
];

function clampTier(tier: number): number {
  return clamp(Math.round(tier), 0, MARATHON_MAX_TIER);
}

function timed(ms: number, timeScale: number): number {
  return Math.max(2500, Math.round(ms * timeScale));
}

function tierTime(base: number, perTier: number, tier: number): number {
  return base - perTier * tier;
}

function makeOptions(
  rng: Rng,
  correct: string,
  candidates: readonly string[],
  count = 4,
): { options: string[]; answer: number } {
  const chosen = [correct];
  for (const candidate of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(candidate)) chosen.push(candidate);
  }
  let fallback = 1;
  while (chosen.length < count) {
    const option = String(fallback);
    if (!chosen.includes(option)) chosen.push(option);
    fallback += 1;
  }
  const options = shuffle(rng, chosen);
  return { options, answer: options.indexOf(correct) };
}

function baseChallenge(ctx: ChallengeContext, gameId: SurvivalGameId) {
  return { id: ctx.id, gameId, tier: ctx.tier };
}

/** Nivel de los retos según los superados: sube un escalón cada 4 aciertos. */
export function tierForCompleted(completed: number, startTier: number): number {
  return clamp(startTier + Math.floor(completed / 4), 0, MARATHON_MAX_TIER);
}

/** Puntos que otorga un reto superado: base por nivel + bonus de velocidad. */
export function rewardForChallenge(
  challenge: Pick<SurvivalChallenge, 'tier' | 'timeLimitMs'>,
  outcome: ChallengeSuccess,
): number {
  const speed =
    outcome.speedRatio ?? outcome.timeLeftMs / Math.max(1, challenge.timeLimitMs);
  return 60 + 15 * challenge.tier + Math.round(35 * clamp(speed, 0, 1));
}

/* --------------------------------------------------------------------------
   Generadores por juego
   -------------------------------------------------------------------------- */

function calculoChallenge(ctx: ChallengeContext): QuizChallenge {
  const table: CalculoConfig[] = [
    { rounds: 1, timeLimitMs: 0, operations: ['sum', 'sub'], maxOperand: 20, maxFactor: 10 },
    { rounds: 1, timeLimitMs: 0, operations: ['sum', 'sub', 'mul'], maxOperand: 30, maxFactor: 10 },
    { rounds: 1, timeLimitMs: 0, operations: ['sum', 'sub', 'mul', 'div'], maxOperand: 50, maxFactor: 12 },
    { rounds: 1, timeLimitMs: 0, operations: ['sum', 'sub', 'mul', 'div'], maxOperand: 80, maxFactor: 15 },
    {
      rounds: 1,
      timeLimitMs: 0,
      operations: ['sum', 'sub', 'mul', 'div', 'twoStepAdd', 'twoStepSub'],
      maxOperand: 40,
      maxFactor: 12,
      allowNegative: true,
    },
  ];
  const q = generateCalculoQuestion(table[ctx.tier], ctx.rng);
  return {
    ...baseChallenge(ctx, 'calculo-relampago'),
    kind: 'quiz',
    eyebrow: 'Calcula el resultado',
    prompt: '¿Cuál es el resultado?',
    display: { type: 'equation', text: `${q.prompt} = ?` },
    options: q.options,
    answer: q.answerIndex,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(10000, 600, ctx.tier), ctx.timeScale),
  };
}

function ecuacionChallenge(ctx: ChallengeContext): QuizChallenge {
  const table: EcuacionConfig[] = [
    { rounds: 1, timeLimitMs: 0, forms: ['mul', 'add'], maxCoeff: 6, maxX: 10 },
    { rounds: 1, timeLimitMs: 0, forms: ['add', 'sub'], maxCoeff: 9, maxX: 12 },
    { rounds: 1, timeLimitMs: 0, forms: ['add', 'sub', 'paren', 'both'], maxCoeff: 8, maxX: 12 },
    {
      rounds: 1,
      timeLimitMs: 0,
      forms: ['paren', 'both', 'sub', 'add'],
      maxCoeff: 12,
      maxX: 15,
      allowNegative: true,
    },
    {
      rounds: 1,
      timeLimitMs: 0,
      forms: ['both', 'paren'],
      maxCoeff: 15,
      maxX: 20,
      allowNegative: true,
    },
  ];
  const q = generateEcuacionQuestion(table[ctx.tier], ctx.rng);
  return {
    ...baseChallenge(ctx, 'ecuacion-x'),
    kind: 'quiz',
    eyebrow: 'Despeja la incógnita',
    prompt: '¿Cuánto vale x?',
    display: { type: 'equation', text: q.prompt },
    options: q.options,
    answer: q.answerIndex,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(10500, 600, ctx.tier), ctx.timeScale),
  };
}

function patronChallenge(ctx: ChallengeContext): QuizChallenge {
  const typesTable: PatternType[][] = [
    ['arithmetic', 'geometric'],
    ['arithmetic', 'geometric', 'alternating'],
    ['arithmetic', 'geometric', 'alternating', 'squares', 'fibonacci'],
    ['squares', 'fibonacci', 'interleaved', 'quadratic', 'alternating'],
    ['arithmetic', 'geometric', 'alternating', 'squares', 'fibonacci', 'interleaved', 'quadratic'],
  ];
  const config: PatronConfig = {
    rounds: 1,
    timeLimitMs: 0,
    types: typesTable[ctx.tier],
    maxStep: ctx.tier >= 4 ? 12 : ctx.tier >= 1 ? 10 : 9,
  };
  const puzzle = generatePatronPuzzle(config, ctx.rng);
  return {
    ...baseChallenge(ctx, 'patron-perdido'),
    kind: 'quiz',
    eyebrow: 'Descubre el patrón',
    prompt: '¿Qué número falta?',
    display: { type: 'sequence', chips: puzzle.sequence },
    options: puzzle.options,
    answer: puzzle.answerIndex,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(10000, 600, ctx.tier), ctx.timeScale),
  };
}

function balanzaChallenge(ctx: ChallengeContext): QuizChallenge {
  const typesTable: BalanzaConfig['types'][] = [
    ['direct', 'double'],
    ['double', 'chain'],
    ['chain', 'system', 'multiples'],
    ['system', 'multiples', 'chain'],
    ['direct', 'double', 'chain', 'system', 'multiples'],
  ];
  const config: BalanzaConfig = {
    rounds: 1,
    timeLimitMs: 0,
    types: typesTable[ctx.tier],
    maxValue: [12, 15, 16, 20, 25][ctx.tier],
  };
  const puzzle = generateBalanzaPuzzle(config, ctx.rng);
  return {
    ...baseChallenge(ctx, 'balanza-oculta'),
    kind: 'quiz',
    eyebrow: 'Deduce el valor de cada símbolo',
    prompt: `¿Cuánto vale ${puzzle.targetSymbol}?`,
    display: { type: 'balance', lines: puzzle.lines, targetSymbol: puzzle.targetSymbol },
    options: puzzle.options,
    answer: puzzle.answerIndex,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(10500, 600, ctx.tier), ctx.timeScale),
  };
}

function codigoChallenge(ctx: ChallengeContext): QuizChallenge {
  const length = ctx.tier <= 1 ? 3 : 4;
  const maxDigit = ctx.tier === 0 ? 6 : ctx.tier <= 2 ? 8 : 9;
  const guessCount = ctx.tier >= 4 ? 3 : 2;
  const digits = Array.from({ length: maxDigit }, (_, index) => index + 1);
  const secret = sampleUnique(ctx.rng, digits, length);
  const secretLabel = secret.join(' ');

  const rows: CodeClueRow[] = [];
  let guard = 0;
  while (rows.length < guessCount && guard < 200) {
    guard += 1;
    const guess = sampleUnique(ctx.rng, digits, length);
    if (rows.some((row) => row.guess.join(',') === guess.join(','))) continue;
    const evaluation = evaluateGuess(secret, guess);
    if (evaluation.exact === length) continue;
    rows.push({
      guess,
      marks: evaluation.marks,
      exact: evaluation.exact,
      misplaced: evaluation.misplaced,
    });
  }

  const distractors: string[] = [];
  guard = 0;
  while (distractors.length < 3 && guard < 600) {
    guard += 1;
    const candidate = sampleUnique(ctx.rng, digits, length);
    const label = candidate.join(' ');
    if (label === secretLabel || distractors.includes(label)) continue;
    const compatible = rows.every((row) => {
      const evaluation = evaluateGuess(candidate, row.guess);
      return evaluation.exact === row.exact && evaluation.misplaced === row.misplaced;
    });
    if (!compatible) distractors.push(label);
  }

  const { options, answer } = makeOptions(ctx.rng, secretLabel, distractors, 4);
  return {
    ...baseChallenge(ctx, 'codigo-secreto'),
    kind: 'quiz',
    eyebrow: 'Código Secreto · descarta y deduce',
    prompt: '¿Cuál de estos códigos es compatible con las pistas?',
    display: { type: 'code-clues', rows },
    options,
    answer,
    optionColumns: 2,
    optionSize: 'lg',
    optionVariant: 'code',
    timeLimitMs: timed(tierTime(15000, 800, ctx.tier), ctx.timeScale),
  };
}

const FUSION_LABELS = [
  'Horizontal: ← o →',
  'Vertical: ↑ o ↓',
  'Las cuatro direcciones',
  'Ninguna suma puntos',
];

/**
 * En 2048, deslizar a izquierda o derecha suma exactamente los mismos puntos
 * (y arriba o abajo también). Por eso la pregunta compara ejes: horizontal,
 * vertical, los cuatro o ninguno, y la respuesta correcta siempre es única.
 */
function fusionChallenge(ctx: ChallengeContext): QuizChallenge {
  const size = ctx.tier <= 1 ? 3 : 4;
  const zeroChance = ctx.tier <= 1 ? 0.22 : 0.28;
  const pool = [2, 2, 2, 4];
  if (ctx.tier >= 2) pool.push(4, 8);
  if (ctx.tier >= 3) pool.push(8, 16);
  if (ctx.tier >= 4) pool.push(16, 32);

  let board: number[] = [];
  let answer = 0;

  for (let attempt = 0; attempt < 200 && board.length === 0; attempt += 1) {
    const candidate = Array.from({ length: size * size }, () =>
      ctx.rng() < zeroChance ? 0 : pick(ctx.rng, pool),
    );
    if (candidate.filter((value) => value !== 0).length < 3) continue;
    const horizontal = moveFusion(candidate, size, 'left').gained;
    const vertical = moveFusion(candidate, size, 'up').gained;
    if (horizontal === 0 && vertical === 0) continue;
    board = candidate;
    answer = horizontal > vertical ? 0 : vertical > horizontal ? 1 : 2;
  }

  // Respaldo determinista por si ninguna candidata tuviera fusiones.
  if (board.length === 0) {
    board = new Array<number>(size * size).fill(0);
    board[0] = 2;
    board[1] = 2;
    board[size + size - 1] = 4;
    answer = 0;
  }

  return {
    ...baseChallenge(ctx, 'fusion-2048'),
    kind: 'quiz',
    eyebrow: '2048 Fusión · elige la mejor dirección',
    prompt: '¿Qué direcciones suman más puntos al deslizar?',
    display: { type: 'f2048', size, board },
    options: FUSION_LABELS,
    answer,
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(13000, 600, ctx.tier), ctx.timeScale),
  };
}

function sudokuChallenge(ctx: ChallengeContext): QuizChallenge {
  const size = ctx.tier <= 1 ? 4 : ctx.tier <= 3 ? 6 : 9;
  const boxRows = size === 4 ? 2 : size === 6 ? 2 : 3;
  const boxCols = size === 4 ? 2 : 3;
  const solution = fillSolvedGrid({ size, boxRows, boxCols }, ctx.rng);
  const missingIndex = randInt(ctx.rng, 0, size * size - 1);
  const correct = solution[missingIndex];
  const cells = [...solution];
  cells[missingIndex] = 0;
  const others = shuffle(
    ctx.rng,
    Array.from({ length: size }, (_, index) => index + 1).filter((value) => value !== correct),
  ).map(String);
  const { options, answer } = makeOptions(ctx.rng, String(correct), others, 4);
  return {
    ...baseChallenge(ctx, 'sudoku-estelar'),
    kind: 'quiz',
    eyebrow: 'Sudoku Estelar · hueco único',
    prompt: '¿Qué número falta en la casilla marcada?',
    display: { type: 'sudoku', size, boxRows, boxCols, cells, missingIndex },
    options,
    answer,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(12500, 600, ctx.tier), ctx.timeScale),
  };
}

function nonogramChallenge(ctx: ChallengeContext): QuizChallenge {
  const { size, pattern } = SURVIVAL_NONOGRAMS[ctx.tier];
  const grid = patternToGrid(pattern, size);
  const clues = getCluesFromGrid(grid, size);
  const mixedRows: number[] = [];
  for (let row = 0; row < size; row += 1) {
    const values = grid.slice(row * size, row * size + size);
    if (values.some((value) => value === 1) && values.some((value) => value === 0)) {
      mixedRows.push(row);
    }
  }
  const hiddenRow = pick(ctx.rng, mixedRows);
  const cells = grid.map((value, index) =>
    Math.floor(index / size) === hiddenRow ? -1 : value,
  );
  const toLabel = (bits: readonly number[]) =>
    bits.map((bit) => (bit === 1 ? '█' : '·')).join('');
  const correctBits = grid.slice(hiddenRow * size, hiddenRow * size + size);
  const correctLabel = toLabel(correctBits);

  const distractors: string[] = [];
  let guard = 0;
  while (distractors.length < 3 && guard < 300) {
    guard += 1;
    const mutated = [...correctBits];
    const flips = randInt(ctx.rng, 1, Math.min(2, size));
    for (let flip = 0; flip < flips; flip += 1) {
      const index = randInt(ctx.rng, 0, size - 1);
      mutated[index] = mutated[index] === 1 ? 0 : 1;
    }
    const label = toLabel(mutated);
    if (label !== correctLabel && !distractors.includes(label)) distractors.push(label);
  }
  const { options, answer } = makeOptions(ctx.rng, correctLabel, distractors, 4);
  return {
    ...baseChallenge(ctx, 'nonograma-numerico'),
    kind: 'quiz',
    eyebrow: 'Nonograma Numérico · fila oculta',
    prompt: '¿Qué patrón completa la fila marcada?',
    display: { type: 'nonogram', size, clues, cells, hiddenRow },
    options,
    answer,
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    timeLimitMs: timed(tierTime(16000, 500, ctx.tier), ctx.timeScale),
  };
}

function mutateDigits(digits: readonly number[], rng: Rng): number[] {
  const copy = [...digits];
  const mode = randInt(rng, 0, 2);
  if (mode === 0 && copy.length > 1) {
    const index = randInt(rng, 0, copy.length - 2);
    [copy[index], copy[index + 1]] = [copy[index + 1], copy[index]];
  } else if (mode === 1) {
    const index = randInt(rng, 0, copy.length - 1);
    copy[index] = (copy[index] + randInt(rng, 1, 9)) % 10;
  } else {
    const a = randInt(rng, 0, copy.length - 1);
    const b = randInt(rng, 0, copy.length - 1);
    if (a === b) copy[a] = (copy[a] + 1) % 10;
    else [copy[a], copy[b]] = [copy[b], copy[a]];
  }
  return copy;
}

function camaraChallenge(ctx: ChallengeContext): QuizChallenge {
  const length = 4 + ctx.tier;
  const showMs = [3200, 2900, 2600, 2300, 2000][ctx.tier];
  const digits = generateDigits(length, ctx.rng);
  const correct = digits.join('');
  const distractors: string[] = [];
  let guard = 0;
  while (distractors.length < 3 && guard < 300) {
    guard += 1;
    const candidate = mutateDigits(digits, ctx.rng).join('');
    if (candidate !== correct && !distractors.includes(candidate)) distractors.push(candidate);
  }
  const { options, answer } = makeOptions(ctx.rng, correct, distractors, 4);
  return {
    ...baseChallenge(ctx, 'camara-de-digitos'),
    kind: 'quiz',
    eyebrow: 'Cámara de Dígitos · memoria visual',
    prompt: '¿Qué número viste?',
    display: { type: 'none' },
    options,
    answer,
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    reveal: { type: 'digits', digits, showMs, instruction: 'Memoriza el número' },
    timeLimitMs: timed(tierTime(9500, 400, ctx.tier), ctx.timeScale),
  };
}

function dueloChallenge(ctx: ChallengeContext): QuizChallenge {
  const table: DueloConfig[] = [
    { rounds: 1, timeLimitMs: 0, rule: 'mixed', count: 2, kind: 'integer', includeNegatives: false, maxInt: 20 },
    { rounds: 1, timeLimitMs: 0, rule: 'mixed', count: 2, kind: 'integer', includeNegatives: false, maxInt: 99 },
    { rounds: 1, timeLimitMs: 0, rule: 'mixed', count: 3, kind: 'decimal1', includeNegatives: true, maxInt: 20 },
    { rounds: 1, timeLimitMs: 0, rule: 'mixed', count: 3, kind: 'decimal2', includeNegatives: true, maxInt: 12 },
    { rounds: 1, timeLimitMs: 0, rule: 'mixed', count: 3, kind: 'mixed', includeNegatives: true, maxInt: 50 },
  ];
  const config = table[ctx.tier];
  const question = generateDuelQuestion(config, ctx.rng);
  return {
    ...baseChallenge(ctx, 'duelo-de-cifras'),
    kind: 'quiz',
    eyebrow: 'Duelo de Cifras · comparación rápida',
    prompt: question.prompt,
    display: { type: 'none' },
    options: question.options,
    answer: question.answerIndex,
    optionColumns: config.count,
    optionSize: 'lg',
    optionVariant: 'duel',
    timeLimitMs: timed(tierTime(9000, 500, ctx.tier), ctx.timeScale),
  };
}

function memoriaChallenge(ctx: ChallengeContext): QuizChallenge {
  const cardCount = [4, 6, 6, 8, 8][ctx.tier];
  const cols = [2, 3, 3, 4, 4][ctx.tier];
  const showMs = [2800, 2800, 2500, 2600, 2300][ctx.tier];
  const pairs = cardCount / 2;
  const symbols = sampleUnique(ctx.rng, MEMORY_SYMBOLS, pairs);
  const deck = shuffle(
    ctx.rng,
    symbols.flatMap((symbol) => [symbol, symbol]),
  ).slice(0, cardCount);
  const askIndex = randInt(ctx.rng, 0, cardCount - 1);
  const correct = deck[askIndex];
  const distractors: string[] = [];
  const extras = shuffle(ctx.rng, MEMORY_SYMBOLS.filter((symbol) => symbol !== correct));
  for (const candidate of [...deck, ...extras]) {
    if (distractors.length >= 3) break;
    if (candidate !== correct && !distractors.includes(candidate)) distractors.push(candidate);
  }
  const { options, answer } = makeOptions(ctx.rng, correct, distractors, 4);
  return {
    ...baseChallenge(ctx, 'memoria-gemela'),
    kind: 'quiz',
    eyebrow: 'Memoria Gemela · recuerda la posición',
    prompt: '¿Qué símbolo estaba en la casilla marcada?',
    display: { type: 'none' },
    options,
    answer,
    optionColumns: 4,
    optionSize: 'lg',
    optionVariant: 'default',
    reveal: {
      type: 'cards',
      cols,
      cards: deck.map((symbol) => ({ symbol })),
      askIndex,
      showMs,
    },
    timeLimitMs: timed(tierTime(9000, 350, ctx.tier), ctx.timeScale),
  };
}

function simonChallenge(ctx: ChallengeContext): QuizChallenge {
  const length = [3, 3, 4, 4, 5][ctx.tier];
  const pads = ctx.tier <= 1 ? 4 : 6;
  const flashMs = [560, 500, 460, 420, 380][ctx.tier];
  const gapMs = [220, 200, 180, 160, 140][ctx.tier];
  const sequence = Array.from({ length }, () => randInt(ctx.rng, 0, pads - 1));
  const correct = sequence.map((pad) => pad + 1).join(' - ');
  const distractorSet = new Set<string>();
  let guard = 0;
  while (distractorSet.size < 3 && guard < 300) {
    guard += 1;
    const mutated = [...sequence];
    const mode = randInt(ctx.rng, 0, 2);
    if (mode === 0 && mutated.length > 1) {
      const index = randInt(ctx.rng, 0, mutated.length - 2);
      [mutated[index], mutated[index + 1]] = [mutated[index + 1], mutated[index]];
    } else if (mode === 1) {
      const index = randInt(ctx.rng, 0, mutated.length - 1);
      let next = randInt(ctx.rng, 0, pads - 1);
      if (next === mutated[index]) next = (next + 1) % pads;
      mutated[index] = next;
    } else {
      mutated.reverse();
    }
    const label = mutated.map((pad) => pad + 1).join(' - ');
    if (label !== correct) distractorSet.add(label);
  }
  const { options, answer } = makeOptions(ctx.rng, correct, [...distractorSet], 4);
  return {
    ...baseChallenge(ctx, 'simon-numerico'),
    kind: 'quiz',
    eyebrow: 'Simón Numérico · memoria de secuencias',
    prompt: '¿Qué secuencia se iluminó?',
    display: { type: 'none' },
    options,
    answer,
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    reveal: { type: 'simon', pads, sequence, flashMs, gapMs },
    timeLimitMs: timed(tierTime(10000, 500, ctx.tier), ctx.timeScale),
  };
}

function sumaChallenge(ctx: ChallengeContext): SumaChallenge {
  const configs = [
    { gridSize: 3 as const, maxValue: 9, solutionTiles: 2 as const, time: 20000 },
    { gridSize: 3 as const, maxValue: 12, solutionTiles: 2 as const, time: 18500 },
    { gridSize: 4 as const, maxValue: 15, solutionTiles: 3 as const, time: 27000 },
    { gridSize: 4 as const, maxValue: 20, solutionTiles: 3 as const, time: 24500 },
    { gridSize: 4 as const, maxValue: 26, solutionTiles: 3 as const, time: 22500 },
  ];
  const config = configs[ctx.tier];
  const board = generateSumaBoard(config, ctx.rng);
  return {
    ...baseChallenge(ctx, 'suma-exacta'),
    kind: 'suma',
    prompt: 'Toca las fichas que sumen exactamente el objetivo',
    target: board.target,
    tiles: board.tiles,
    solutionIndices: board.solutionIndices,
    gridSize: config.gridSize,
    timeLimitMs: timed(config.time, ctx.timeScale),
  };
}

function tablaChallenge(ctx: ChallengeContext): TablaChallenge {
  const size = ctx.tier <= 2 ? 3 : 4;
  const order: 'asc' | 'desc' = ctx.tier === 2 ? 'desc' : 'asc';
  const baseTimes = [16000, 14000, 14000, 24000, 21000];
  const total = size * size;
  return {
    ...baseChallenge(ctx, 'tabla-veloz'),
    kind: 'tabla',
    prompt:
      order === 'asc'
        ? `Toca los números del 1 al ${total} en orden`
        : `Toca los números del ${total} al 1 en orden`,
    size,
    order,
    numbers: generateTablaBoard(size, ctx.rng),
    timeLimitMs: timed(baseTimes[ctx.tier], ctx.timeScale),
  };
}

function cazaChallenge(ctx: ChallengeContext): CazaChallenge {
  const holes = ([9, 12, 16, 16, 16] as const)[ctx.tier];
  const activeCount = [3, 4, 5, 6, 7][ctx.tier];
  const maxValue = [30, 50, 70, 99, 120][ctx.tier];
  const rulesTable: CazaRule[][] = [
    ['exact'],
    ['exact', 'max', 'min'],
    ['exact', 'max', 'min', 'multiple'],
    ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'],
    ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'],
  ];
  const config: CazaConfig = {
    timeLimitMs: 0,
    holes,
    activeCount,
    lifetimeMs: 1000,
    gapMs: 0,
    parHits: 1,
    maxValue,
    rules: rulesTable[ctx.tier],
  };
  const round = generateCazaRound(config, ctx.rng);
  return {
    ...baseChallenge(ctx, 'caza-numeros'),
    kind: 'caza',
    prompt: round.challenge,
    rule: round.rule,
    holes,
    columns: holes === 9 ? 3 : 4,
    cards: round.cards,
    targetHole: round.targetHole,
    timeLimitMs: timed(tierTime(13000, 300, ctx.tier), ctx.timeScale),
  };
}

function reflejoChallenge(ctx: ChallengeContext): ReflejoChallenge {
  const table = [
    { waitMinMs: 1200, waitMaxMs: 2400, decoyChance: 0, decoyMs: 0, maxReactionMs: 1050 },
    { waitMinMs: 1050, waitMaxMs: 2600, decoyChance: 0, decoyMs: 0, maxReactionMs: 950 },
    { waitMinMs: 900, waitMaxMs: 2500, decoyChance: 0.45, decoyMs: 320, maxReactionMs: 880 },
    { waitMinMs: 780, waitMaxMs: 2350, decoyChance: 0.6, decoyMs: 280, maxReactionMs: 820 },
    { waitMinMs: 650, waitMaxMs: 2150, decoyChance: 0.7, decoyMs: 240, maxReactionMs: 760 },
  ];
  const item = table[ctx.tier];
  const config: ReflejoConfig = {
    rounds: 1,
    waitMinMs: item.waitMinMs,
    waitMaxMs: item.waitMaxMs,
    decoyChance: item.decoyChance,
    decoyMs: item.decoyMs,
  };
  const plan = planReaction(config, ctx.rng);
  const maxReactionMs = Math.round(item.maxReactionMs * ctx.timeScale);
  return {
    ...baseChallenge(ctx, 'reflejo-verde'),
    kind: 'reflejo',
    prompt: 'Espera el verde y toca lo más rápido posible',
    plan,
    maxReactionMs,
    timeLimitMs: plan.waitMs + maxReactionMs + 350,
  };
}

function deslizanteChallenge(ctx: ChallengeContext): DeslizanteChallenge {
  const configs = [
    { scrambleMoves: 1, minManhattan: 1, maxMoves: 4, baseTime: 12000 },
    { scrambleMoves: 2, minManhattan: 2, maxMoves: 5, baseTime: 14000 },
    { scrambleMoves: 2, minManhattan: 2, maxMoves: 5, baseTime: 12500 },
    { scrambleMoves: 3, minManhattan: 3, maxMoves: 6, baseTime: 15500 },
    { scrambleMoves: 4, minManhattan: 3, maxMoves: 7, baseTime: 14500 },
  ];
  const item = configs[ctx.tier];
  const tiles = generateScramble(
    { size: 3, scrambleMoves: item.scrambleMoves, minManhattan: item.minManhattan },
    ctx.rng,
  );
  return {
    ...baseChallenge(ctx, 'puzzle-deslizante'),
    kind: 'deslizante',
    prompt: 'Ordena las fichas del 1 al 8 deslizándolas al hueco',
    tiles,
    maxMoves: item.maxMoves,
    timeLimitMs: timed(item.baseTime, ctx.timeScale),
  };
}

/** Genera el reto de supervivencia para un juego y nivel de dificultad dados. */
export function generateSurvivalChallenge(
  gameId: SurvivalGameId,
  ctx: ChallengeContext,
): SurvivalChallenge {
  const normalized: ChallengeContext = { ...ctx, tier: clampTier(ctx.tier) };
  switch (gameId) {
    case 'calculo-relampago':
      return calculoChallenge(normalized);
    case 'suma-exacta':
      return sumaChallenge(normalized);
    case 'ecuacion-x':
      return ecuacionChallenge(normalized);
    case 'patron-perdido':
      return patronChallenge(normalized);
    case 'codigo-secreto':
      return codigoChallenge(normalized);
    case 'balanza-oculta':
      return balanzaChallenge(normalized);
    case 'fusion-2048':
      return fusionChallenge(normalized);
    case 'sudoku-estelar':
      return sudokuChallenge(normalized);
    case 'nonograma-numerico':
      return nonogramChallenge(normalized);
    case 'camara-de-digitos':
      return camaraChallenge(normalized);
    case 'duelo-de-cifras':
      return dueloChallenge(normalized);
    case 'memoria-gemela':
      return memoriaChallenge(normalized);
    case 'simon-numerico':
      return simonChallenge(normalized);
    case 'tabla-veloz':
      return tablaChallenge(normalized);
    case 'caza-numeros':
      return cazaChallenge(normalized);
    case 'reflejo-verde':
      return reflejoChallenge(normalized);
    case 'puzzle-deslizante':
    default:
      return deslizanteChallenge(normalized);
  }
}

export interface SurvivalRunStart {
  challenge: SurvivalChallenge;
  remaining: SurvivalGameId[];
  lastGame: SurvivalGameId;
  nextId: number;
}

/** Baraja los 17 juegos y prepara el primer reto de una partida. */
export function startSurvivalRun(
  config: MarathonConfig,
  rng: Rng = Math.random,
): SurvivalRunStart {
  const deck = shuffle(rng, [...SURVIVAL_GAME_IDS]);
  const first = deck.shift() as SurvivalGameId;
  const tier = tierForCompleted(0, config.startTier);
  const challenge = generateSurvivalChallenge(first, {
    id: 1,
    tier,
    timeScale: config.timeScale,
    rng,
  });
  return { challenge, remaining: deck, lastGame: first, nextId: 2 };
}

/** Saca el siguiente juego de la bolsa (sin repetir hasta agotar los 17). */
export function nextSurvivalGame(
  remaining: readonly SurvivalGameId[],
  lastGame: SurvivalGameId,
  rng: Rng = Math.random,
): { gameId: SurvivalGameId; remaining: SurvivalGameId[] } {
  let deck = [...remaining];
  if (deck.length === 0) {
    deck = shuffle(rng, [...SURVIVAL_GAME_IDS]);
    if (deck[0] === lastGame) {
      [deck[0], deck[1]] = [deck[1], deck[0]];
    }
  }
  const [gameId, ...rest] = deck;
  return { gameId, remaining: rest };
}
