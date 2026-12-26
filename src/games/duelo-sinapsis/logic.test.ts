import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { CRUCI_DUEL_LEVELS, CRUCI_DUEL_POOL } from './crucigrama';
import {
  DEFAULT_DUEL_DIFFICULTY,
  DEFAULT_DUEL_MODE,
  DUEL_BASE_POINTS,
  DUEL_DIFFICULTIES,
  DUEL_DIFFICULTY_META,
  DUEL_MODES,
  DUEL_MODE_META,
  DUEL_SPEED_BONUS,
  QUIZ_GAME_IDS,
  RPS_CHOICES,
  SOPA_TIMINGS,
  SOPA_TIMING_META,
  TRIVIA_BANK,
  TRIVIA_META,
  buildDuelDeck,
  buildMatchSummary,
  cleanPlayerName,
  describeDuelSetup,
  duelCorrectAnswer,
  duelRoundCount,
  duelWinner,
  generateRoomCode,
  isDuelDifficulty,
  isDuelMode,
  isSopaTiming,
  isValidRoomCode,
  normalizeDuelAnswerValue,
  normalizeDuelWord,
  normalizeRoomCode,
  resolveDuelRound,
  roomPeerId,
  rpsBeats,
  rpsChoiceLabel,
  scoreDuelAnswer,
  type DuelAnagramaRound,
  type DuelCruciRound,
  type DuelDifficulty,
  type DuelMode,
  type DuelQuizRound,
  type DuelReflejoRound,
  type DuelRound,
  type DuelRpsRound,
  type DuelSimonRound,
  type DuelSopaBoardRound,
  type DuelSopaWordRound,
  type DuelTablaRound,
  type SopaTiming,
} from './logic';
import {
  SOPA_LEVELS,
  SOPA_WORD_BANK,
  findWordForSelection,
  generateSopaPuzzle,
  lineBetween,
} from './sopa';

const TRIVIA_CATEGORIES = ['argentina', 'mundo', 'ciencia'] as const;

function quizRounds(deck: DuelRound[]): DuelQuizRound[] {
  return deck.filter((round): round is DuelQuizRound => round.kind === 'quiz');
}

function sopaWordRounds(deck: DuelRound[]): DuelSopaWordRound[] {
  return deck.filter(
    (round): round is DuelSopaWordRound => round.kind === 'sopa' && round.sopaMode === 'palabra',
  );
}

function sopaBoardRounds(deck: DuelRound[]): DuelSopaBoardRound[] {
  return deck.filter(
    (round): round is DuelSopaBoardRound => round.kind === 'sopa' && round.sopaMode === 'completa',
  );
}

function cruciRounds(deck: DuelRound[]): DuelCruciRound[] {
  return deck.filter((round): round is DuelCruciRound => round.kind === 'crucigrama');
}

function roundsOfKind<K extends DuelRound['kind']>(
  deck: DuelRound[],
  kind: K,
): Extract<DuelRound, { kind: K }>[] {
  return deck.filter((round) => round.kind === kind) as Extract<DuelRound, { kind: K }>[];
}

function triviaQuestionFor(round: DuelQuizRound) {
  return TRIVIA_BANK.find((question) => question.prompt === round.prompt);
}

describe('Duelo Sinapsis · banco de cultura general', () => {
  it('tiene 48 preguntas únicas, 16 por categoría, con opciones distintas', () => {
    expect(TRIVIA_BANK).toHaveLength(48);
    const categories = { argentina: 0, mundo: 0, ciencia: 0 };
    const ids = new Set<string>();
    const prompts = new Set<string>();
    for (const question of TRIVIA_BANK) {
      categories[question.category] += 1;
      expect(ids.has(question.id), `id repetido ${question.id}`).toBe(false);
      ids.add(question.id);
      const prompt = question.prompt.toLowerCase();
      expect(prompts.has(prompt), `pregunta repetida: ${question.prompt}`).toBe(false);
      prompts.add(prompt);
      expect(question.prompt.length).toBeGreaterThan(15);
      expect(question.correct.length).toBeGreaterThan(0);
      expect(question.wrong).toHaveLength(3);
      const options = [question.correct, ...question.wrong];
      expect(options.every((option) => option.length > 0)).toBe(true);
      expect(new Set(options).size, `opciones repetidas en ${question.id}`).toBe(4);
      expect(TRIVIA_META[question.category].title.length).toBeGreaterThan(4);
      expect(TRIVIA_META[question.category].accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(categories).toEqual({ argentina: 16, mundo: 16, ciencia: 16 });
  });
});

describe('Duelo Sinapsis · códigos de sala', () => {
  it('genera códigos de 4 letras válidas', () => {
    const rng = mulberry32(123);
    const codes = new Set<string>();
    for (let index = 0; index < 200; index += 1) {
      const code = generateRoomCode(rng);
      expect(code).toMatch(/^[A-Z]{4}$/);
      expect(isValidRoomCode(code)).toBe(true);
      codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(180);
  });

  it('normaliza lo que escribe el jugador y valida', () => {
    expect(normalizeRoomCode(' ab-cd ')).toBe('ABCD');
    expect(normalizeRoomCode('pato')).toBe('PATO');
    expect(normalizeRoomCode('a1b2c3d4e5')).toBe('ABCD');
    expect(normalizeRoomCode('')).toBe('');
    expect(isValidRoomCode('ABCD')).toBe(true);
    expect(isValidRoomCode('PATO')).toBe(true);
    expect(isValidRoomCode('ABC')).toBe(false);
    expect(isValidRoomCode('ABCDE')).toBe(false);
    expect(isValidRoomCode('AB D')).toBe(false);
    expect(isValidRoomCode('AB12')).toBe(false);
    expect(roomPeerId('pato')).toBe('sinapsis-duelo-v2-PATO');
    expect(roomPeerId(' ab-cd ')).toBe('sinapsis-duelo-v2-ABCD');
  });
});

describe('Duelo Sinapsis · modos y dificultad', () => {
  it('ofrece 10 juegos y 4 dificultades con metadatos completos', () => {
    expect(DUEL_MODES).toEqual([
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
    ]);
    expect(DUEL_DIFFICULTIES).toEqual(['facil', 'normal', 'dificil', 'maestro']);
    expect(DUEL_MODES).toContain(DEFAULT_DUEL_MODE);
    expect(DUEL_DIFFICULTIES).toContain(DEFAULT_DUEL_DIFFICULTY);
    for (const mode of DUEL_MODES) {
      const meta = DUEL_MODE_META[mode];
      expect(meta.name.length).toBeGreaterThan(3);
      expect(meta.tagline.length).toBeGreaterThan(10);
      expect(meta.accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
    DUEL_DIFFICULTIES.forEach((difficulty, index) => {
      const meta = DUEL_DIFFICULTY_META[difficulty];
      expect(meta.level).toBe(index + 1);
      expect(meta.label.length).toBeGreaterThan(3);
      expect(meta.tagline.length).toBeGreaterThan(5);
      expect(meta.description.length).toBeGreaterThan(15);
      expect(meta.accent).toMatch(/^#[0-9a-f]{6}$/i);
    });
  });

  it('valida modos y dificultades que llegan por la red', () => {
    expect(isDuelMode('sopa')).toBe(true);
    expect(isDuelMode('crucigrama')).toBe(true);
    expect(isDuelMode('preguntados')).toBe(true);
    expect(isDuelMode('rapido')).toBe(true);
    expect(isDuelMode('mixto')).toBe(true);
    expect(isDuelMode('rps')).toBe(true);
    expect(isDuelMode('reflejo')).toBe(true);
    expect(isDuelMode('simon')).toBe(true);
    expect(isDuelMode('anagrama')).toBe(true);
    expect(isDuelMode('tabla')).toBe(true);
    expect(isDuelMode('ajedrez')).toBe(false);
    expect(isDuelMode(null)).toBe(false);
    expect(isDuelMode(3)).toBe(false);
    expect(isDuelDifficulty('maestro')).toBe(true);
    expect(isDuelDifficulty('normal')).toBe(true);
    expect(isDuelDifficulty('experto')).toBe(false);
    expect(isDuelDifficulty(undefined)).toBe(false);
    expect(SOPA_TIMINGS).toEqual(['palabra', 'completa']);
    expect(isSopaTiming('palabra')).toBe(true);
    expect(isSopaTiming('completa')).toBe(true);
    expect(isSopaTiming('total')).toBe(false);
    expect(isSopaTiming(undefined)).toBe(false);
    expect(SOPA_TIMING_META.palabra.label).toBe('Por palabra');
    expect(SOPA_TIMING_META.completa.label).toBe('Tiempo completo');
    expect(SOPA_TIMING_META.completa.description.length).toBeGreaterThan(15);
  });

  it('calcula las rondas y describe cada combinación de juego y dificultad', () => {
    expect(duelRoundCount('mixto', 'normal')).toBe(10);
    expect(duelRoundCount('mixto', 'facil')).toBe(8);
    expect(duelRoundCount('mixto', 'maestro')).toBe(12);
    expect(duelRoundCount('rapido', 'normal')).toBe(10);
    expect(duelRoundCount('preguntados', 'facil')).toBe(8);
    expect(duelRoundCount('preguntados', 'maestro')).toBe(12);
    expect(duelRoundCount('sopa', 'facil')).toBe(8);
    expect(duelRoundCount('sopa', 'normal')).toBe(10);
    expect(duelRoundCount('sopa', 'dificil')).toBe(12);
    expect(duelRoundCount('sopa', 'maestro')).toBe(14);
    for (const difficulty of DUEL_DIFFICULTIES) {
      expect(duelRoundCount('sopa', difficulty, 'completa')).toBe(1);
      expect(duelRoundCount('mixto', difficulty, 'completa')).toBe(
        duelRoundCount('mixto', difficulty),
      );
    }
    expect(duelRoundCount('crucigrama', 'facil')).toBe(6);
    expect(duelRoundCount('crucigrama', 'maestro')).toBe(10);
    expect(duelRoundCount('rps', 'facil')).toBe(5);
    expect(duelRoundCount('rps', 'maestro')).toBe(11);
    expect(duelRoundCount('reflejo', 'normal')).toBe(6);
    expect(duelRoundCount('simon', 'dificil')).toBe(7);
    expect(duelRoundCount('anagrama', 'maestro')).toBe(10);
    expect(duelRoundCount('tabla', 'facil')).toBe(5);

    for (const mode of DUEL_MODES) {
      for (const difficulty of DUEL_DIFFICULTIES) {
        const text = describeDuelSetup(mode, difficulty);
        expect(text.length).toBeGreaterThan(20);
        expect(text).toContain(String(duelRoundCount(mode, difficulty)));
      }
    }
    expect(describeDuelSetup('sopa', 'facil')).toContain('12×12');
    expect(describeDuelSetup('sopa', 'facil')).toContain('8 palabras');
    expect(describeDuelSetup('sopa', 'facil')).toContain('30 s para cada una');
    expect(describeDuelSetup('sopa', 'facil', 'completa')).toContain('12×12');
    expect(describeDuelSetup('sopa', 'facil', 'completa')).toContain('8 palabras');
    expect(describeDuelSetup('sopa', 'facil', 'completa')).toContain('150 s para encontrarlas todas');
    expect(describeDuelSetup('sopa', 'maestro', 'completa')).toContain('18×18');
    expect(describeDuelSetup('preguntados', 'facil')).toContain('3 opciones');
    expect(describeDuelSetup('preguntados', 'facil')).toContain('20 s cada una');
    expect(describeDuelSetup('preguntados', 'maestro')).toContain('20 s cada una');
    expect(describeDuelSetup('crucigrama', 'maestro')).toContain('10 pistas');
    expect(describeDuelSetup('rps', 'normal')).toContain('piedra, papel o tijera');
    expect(describeDuelSetup('reflejo', 'facil')).toContain('reflejos');
    expect(describeDuelSetup('simon', 'normal')).toContain('5 luces');
    expect(describeDuelSetup('anagrama', 'dificil')).toContain('palabras revueltas');
    expect(describeDuelSetup('tabla', 'maestro')).toContain('del 25 al 1');
  });
});

describe('Duelo Sinapsis · modo Mixto', () => {
  const expected = {
    facil: { gameRounds: 4, total: 8, triviaTime: 12_000 },
    normal: { gameRounds: 6, total: 10, triviaTime: 9000 },
    dificil: { gameRounds: 6, total: 10, triviaTime: 8000 },
    maestro: { gameRounds: 8, total: 12, triviaTime: 7000 },
  } as const;

  it('arma la baraja clásica y respeta las rondas y categorías por dificultad', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = expected[difficulty];
      for (let seed = 1; seed <= 15; seed += 1) {
        const deck = buildDuelDeck('mixto', difficulty, mulberry32(seed * 7919));
        expect(deck).toHaveLength(config.total);
        expect(deck.map((round) => round.id)).toEqual(
          Array.from({ length: config.total }, (_, index) => index + 1),
        );
        expect(deck.every((round) => round.kind === 'quiz')).toBe(true);

        const games = quizRounds(deck).filter((round) => round.source === 'juego');
        const trivia = quizRounds(deck).filter((round) => round.source === 'trivia');
        expect(games).toHaveLength(config.gameRounds);
        expect(trivia).toHaveLength(4);

        const gameIds = games.map((round) => round.gameId);
        expect(new Set(gameIds).size).toBe(config.gameRounds);
        for (const gameId of gameIds) expect(QUIZ_GAME_IDS).toContain(gameId);

        const triviaCategories = trivia.map((round) => round.gameId);
        expect(triviaCategories.filter((id) => id === 'trivia-argentina')).toHaveLength(2);
        expect(triviaCategories.filter((id) => id === 'trivia-mundo')).toHaveLength(1);
        expect(triviaCategories.filter((id) => id === 'trivia-ciencia')).toHaveLength(1);

        for (const round of quizRounds(deck)) {
          expect(round.title.length).toBeGreaterThan(3);
          expect(round.eyebrow.length).toBeGreaterThan(5);
          expect(round.prompt.length).toBeGreaterThan(8);
          expect(round.accent).toMatch(/^#[0-9a-f]{6}$/i);
          expect(round.options.length).toBeGreaterThanOrEqual(2);
          expect(new Set(round.options).size, `opciones repetidas en ronda ${round.id}`).toBe(
            round.options.length,
          );
          expect(round.answer).toBeGreaterThanOrEqual(0);
          expect(round.answer).toBeLessThan(round.options.length);
          expect([2, 3, 4]).toContain(round.optionColumns);
          expect(round.timeLimitMs).toBeGreaterThanOrEqual(3500);
          expect(round.timeLimitMs).toBeLessThanOrEqual(20000);
          if (round.source === 'trivia') {
            expect(round.display).toEqual({ type: 'none' });
            expect(round.options).toHaveLength(4);
            expect(round.timeLimitMs).toBe(config.triviaTime);
          }
        }
      }
    }
  });

  it('es determinista con la misma semilla y cambia con otra', () => {
    const a = buildDuelDeck('mixto', 'normal', mulberry32(2026));
    const b = buildDuelDeck('mixto', 'normal', mulberry32(2026));
    const c = buildDuelDeck('mixto', 'normal', mulberry32(2027));
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
    expect(buildDuelDeck('mixto', 'normal', mulberry32(2026))).not.toEqual(
      buildDuelDeck('mixto', 'maestro', mulberry32(2026)),
    );
  });

  it('las preguntas de trivia barajan sus opciones sin perder la respuesta correcta', () => {
    let sawShuffled = false;
    for (let seed = 1; seed <= 30; seed += 1) {
      const deck = buildDuelDeck('mixto', 'normal', mulberry32(seed * 131));
      for (const round of quizRounds(deck).filter((item) => item.source === 'trivia')) {
        const bankQuestion = triviaQuestionFor(round);
        expect(bankQuestion).toBeDefined();
        const options = [bankQuestion!.correct, ...bankQuestion!.wrong];
        expect([...round.options].sort()).toEqual([...options].sort());
        expect(round.options[round.answer]).toBe(bankQuestion!.correct);
        if (round.options[0] !== bankQuestion!.correct) sawShuffled = true;
      }
    }
    expect(sawShuffled).toBe(true);
  });

  it('incluye retos de opción múltiple con revelación cuando corresponde', () => {
    const reveals = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const deck = buildDuelDeck('mixto', 'normal', mulberry32(seed * 977));
      for (const round of quizRounds(deck)) {
        if (round.reveal) reveals.add(`${round.gameId}:${round.reveal.type}`);
        if (round.reveal) {
          expect(round.source).toBe('juego');
          if (round.reveal.type === 'simon') {
            expect(round.reveal.sequence.length).toBeGreaterThanOrEqual(3);
            expect(round.reveal.flashMs).toBeGreaterThan(0);
          } else {
            expect(round.reveal.showMs).toBeGreaterThan(0);
          }
        }
      }
    }
    expect([...reveals].some((item) => item.startsWith('camara-de-digitos:'))).toBe(true);
    expect([...reveals].some((item) => item.startsWith('memoria-gemela:'))).toBe(true);
    expect([...reveals].some((item) => item.startsWith('simon-numerico:'))).toBe(true);
  });
});

describe('Duelo Sinapsis · Mente rápida', () => {
  it('arma solo retos de los juegos de Sinapsis, sin repetir, según la dificultad', () => {
    const expectedRounds = { facil: 8, normal: 10, dificil: 12, maestro: 12 } as const;
    for (const difficulty of DUEL_DIFFICULTIES) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const deck = buildDuelDeck('rapido', difficulty, mulberry32(seed * 613));
        expect(deck).toHaveLength(expectedRounds[difficulty]);
        expect(deck).toHaveLength(duelRoundCount('rapido', difficulty));
        expect(deck.every((round) => round.kind === 'quiz')).toBe(true);
        const rounds = quizRounds(deck);
        expect(rounds.every((round) => round.source === 'juego')).toBe(true);
        const gameIds = rounds.map((round) => round.gameId);
        expect(new Set(gameIds).size).toBe(rounds.length);
        for (const gameId of gameIds) expect(QUIZ_GAME_IDS).toContain(gameId);
        for (const round of rounds) {
          expect(round.options.length).toBeGreaterThanOrEqual(2);
          expect(round.answer).toBeGreaterThanOrEqual(0);
          expect(round.answer).toBeLessThan(round.options.length);
          expect(round.timeLimitMs).toBeGreaterThanOrEqual(3500);
          expect(round.timeLimitMs).toBeLessThanOrEqual(20000);
        }
        expect(deck.map((round) => round.id)).toEqual(
          Array.from({ length: rounds.length }, (_, index) => index + 1),
        );
      }
    }
    const a = buildDuelDeck('rapido', 'dificil', mulberry32(99));
    const b = buildDuelDeck('rapido', 'dificil', mulberry32(99));
    expect(a).toEqual(b);
    // Con 12 rondas se usan los 12 juegos de opción múltiple disponibles.
    expect(new Set(quizRounds(a).map((round) => round.gameId)).size).toBe(QUIZ_GAME_IDS.length);
  });
});

describe('Duelo Sinapsis · Preguntados', () => {
  const config = {
    facil: { mix: [3, 3, 2], options: 3, time: 20_000 },
    normal: { mix: [4, 3, 3], options: 4, time: 20_000 },
    dificil: { mix: [4, 3, 3], options: 4, time: 20_000 },
    maestro: { mix: [4, 4, 4], options: 4, time: 20_000 },
  } as const;

  it('arma solo preguntas de cultura general con opciones y tiempo por nivel', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const cfg = config[difficulty];
      const total = cfg.mix[0] + cfg.mix[1] + cfg.mix[2];
      for (let seed = 1; seed <= 12; seed += 1) {
        const deck = buildDuelDeck('preguntados', difficulty, mulberry32(seed * 419));
        expect(deck).toHaveLength(total);
        expect(deck.every((round) => round.kind === 'quiz')).toBe(true);
        const rounds = quizRounds(deck);
        expect(rounds.every((round) => round.source === 'trivia')).toBe(true);
        TRIVIA_CATEGORIES.forEach((category, index) => {
          expect(rounds.filter((round) => round.gameId === `trivia-${category}`)).toHaveLength(
            cfg.mix[index],
          );
        });
        expect(new Set(rounds.map((round) => round.prompt)).size).toBe(rounds.length);
        for (const round of rounds) {
          const bankQuestion = triviaQuestionFor(round);
          expect(bankQuestion).toBeDefined();
          expect(bankQuestion!.category).toBe(round.gameId.replace('trivia-', ''));
          expect(round.options).toHaveLength(cfg.options);
          expect(new Set(round.options).size).toBe(cfg.options);
          expect(round.options).toContain(bankQuestion!.correct);
          expect(round.options[round.answer]).toBe(bankQuestion!.correct);
          for (const option of round.options) {
            expect([bankQuestion!.correct, ...bankQuestion!.wrong]).toContain(option);
          }
          expect(round.display).toEqual({ type: 'none' });
          expect(round.timeLimitMs).toBe(cfg.time);
        }
      }
    }
  });

  it('en Fácil usa 3 opciones y en el resto 4, con respuestas siempre válidas', () => {
    const easy = buildDuelDeck('preguntados', 'facil', mulberry32(7));
    const hard = buildDuelDeck('preguntados', 'normal', mulberry32(7));
    expect(quizRounds(easy).every((round) => round.options.length === 3)).toBe(true);
    expect(quizRounds(hard).every((round) => round.options.length === 4)).toBe(true);
    expect(quizRounds(easy).every((round) => round.optionColumns === 3)).toBe(true);
    expect(quizRounds(hard).every((round) => round.optionColumns === 2)).toBe(true);
  });
});

describe('Duelo Sinapsis · Sopa de letras', () => {
  const allowedDirections: Record<DuelDifficulty, Set<string>> = {
    facil: new Set(['0,1', '1,0', '1,1']),
    normal: new Set(['0,1', '1,0', '1,1', '-1,1']),
    dificil: new Set(['0,1', '1,0', '1,1', '-1,1', '0,-1', '-1,0', '-1,-1', '1,-1']),
    maestro: new Set([
      '0,1',
      '1,0',
      '1,1',
      '-1,1',
      '0,-1',
      '-1,0',
      '-1,-1',
      '1,-1',
    ]),
  };

  it('el banco de palabras está limpio y alcanza para todos los niveles', () => {
    expect(SOPA_WORD_BANK.length).toBeGreaterThan(150);
    expect(new Set(SOPA_WORD_BANK).size).toBe(SOPA_WORD_BANK.length);
    for (const word of SOPA_WORD_BANK) {
      expect(word).toMatch(/^[A-ZÑ]{4,9}$/);
    }
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = SOPA_LEVELS[difficulty];
      const pool = SOPA_WORD_BANK.filter(
        (word) => word.length >= config.minLen && word.length <= config.maxLen,
      );
      expect(pool.length).toBeGreaterThanOrEqual(config.wordCount * 10);
      expect(config.rows).toBe(config.cols);
      expect(config.rows).toBeGreaterThanOrEqual(12);
      expect(config.wordCount).toBeGreaterThanOrEqual(8);
      expect(config.timePerWordMs).toBeGreaterThanOrEqual(15_000);
      expect(config.timeTotalMs).toBeGreaterThanOrEqual(120_000);
      expect(config.timeTotalMs).toBeGreaterThan(config.timePerWordMs * 4);
    }
    // Cada nivel es más grande y más difícil que el anterior.
    expect(SOPA_LEVELS.facil.rows).toBeLessThan(SOPA_LEVELS.normal.rows);
    expect(SOPA_LEVELS.normal.rows).toBeLessThan(SOPA_LEVELS.dificil.rows);
    expect(SOPA_LEVELS.dificil.rows).toBeLessThan(SOPA_LEVELS.maestro.rows);
    expect(SOPA_LEVELS.facil.wordCount).toBeLessThan(SOPA_LEVELS.maestro.wordCount);
    expect(SOPA_LEVELS.facil.diagonals).toBe(true);
    expect(SOPA_LEVELS.normal.upDiagonals).toBe(true);
    expect(SOPA_LEVELS.dificil.reverse).toBe(true);
    expect(SOPA_LEVELS.maestro.reverse).toBe(true);
  });

  it('genera tableros válidos con palabras colocadas en línea y direcciones permitidas', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = SOPA_LEVELS[difficulty];
      for (let seed = 1; seed <= 20; seed += 1) {
        const puzzle = generateSopaPuzzle(difficulty, new Set(), mulberry32(seed * 3571 + 11));
        expect(puzzle.rows).toBe(config.rows);
        expect(puzzle.cols).toBe(config.cols);
        expect(puzzle.timePerWordMs).toBe(config.timePerWordMs);
        expect(puzzle.timeTotalMs).toBe(config.timeTotalMs);
        expect(puzzle.grid).toHaveLength(puzzle.rows * puzzle.cols);
        expect(puzzle.grid).toMatch(/^[A-ZÑ]+$/);
        expect(puzzle.words).toHaveLength(config.wordCount);
        expect(puzzle.placements).toHaveLength(config.wordCount);
        expect(new Set(puzzle.words.map((word) => word.word)).size).toBe(config.wordCount);

        puzzle.placements.forEach((placement, index) => {
          const word = puzzle.words.find((item) => item.id === placement.wordId);
          expect(word).toBeDefined();
          expect(word!.word.length).toBeGreaterThanOrEqual(config.minLen);
          expect(word!.word.length).toBeLessThanOrEqual(config.maxLen);
          expect(placement.cells).toHaveLength(word!.word.length);
          const spelled = placement.cells.map((cell) => puzzle.grid[cell]).join('');
          expect(spelled).toBe(word!.word);

          const first = placement.cells[0];
          const second = placement.cells[1];
          const dr = Math.floor(second / puzzle.cols) - Math.floor(first / puzzle.cols);
          const dc = (second % puzzle.cols) - (first % puzzle.cols);
          expect(Math.abs(dr)).toBeLessThanOrEqual(1);
          expect(Math.abs(dc)).toBeLessThanOrEqual(1);
          expect(allowedDirections[difficulty].has(`${dr},${dc}`)).toBe(true);
          for (let step = 2; step < placement.cells.length; step += 1) {
            const previous = placement.cells[step - 1];
            const current = placement.cells[step];
            expect(Math.floor(current / puzzle.cols) - Math.floor(previous / puzzle.cols)).toBe(dr);
            expect((current % puzzle.cols) - (previous % puzzle.cols)).toBe(dc);
          }

          const start = placement.cells[0];
          const end = placement.cells[placement.cells.length - 1];
          expect(lineBetween(start, end, puzzle.rows, puzzle.cols)).toEqual(placement.cells);
          expect(findWordForSelection(puzzle, start, end)).toBe(placement.wordId);
          expect(findWordForSelection(puzzle, end, start)).toBe(placement.wordId);
          expect(index).toBeGreaterThanOrEqual(0);
        });

        // Una línea que no es palabra del tablero no debe devolver ninguna palabra.
        expect(findWordForSelection(puzzle, 0, 1)).toBeNull();
      }
    }
  });

  it('no repite palabras ya usadas en la partida', () => {
    const used = new Set<string>(SOPA_WORD_BANK.slice(0, 40));
    for (const difficulty of DUEL_DIFFICULTIES) {
      const puzzle = generateSopaPuzzle(difficulty, used, mulberry32(4242));
      for (const word of puzzle.words) {
        expect(used.has(word.word)).toBe(false);
      }
    }
  });

  it('arma una ronda por palabra con el mismo tablero y la palabra bien marcada', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = SOPA_LEVELS[difficulty];
      for (let seed = 1; seed <= 8; seed += 1) {
        const deck = buildDuelDeck('sopa', difficulty, mulberry32(seed * 271 + 3));
        const rounds = sopaWordRounds(deck);
        expect(deck).toHaveLength(config.wordCount);
        expect(rounds).toHaveLength(config.wordCount);
        expect(sopaBoardRounds(deck)).toHaveLength(0);
        expect(deck.map((round) => round.id)).toEqual(
          Array.from({ length: config.wordCount }, (_, index) => index + 1),
        );
        const first = rounds[0];
        expect(first.title).toBe('Sopa de letras');
        expect(first.eyebrow).toBe(`Sopa de letras · ${DUEL_DIFFICULTY_META[difficulty].label}`);
        expect(first.accent).toBe(DUEL_MODE_META.sopa.accent);
        expect(new Set(rounds.map((round) => round.targetWord)).size).toBe(config.wordCount);
        for (const round of rounds) {
          expect(round.kind).toBe('sopa');
          expect(round.sopaMode).toBe('palabra');
          expect(round.rows).toBe(config.rows);
          expect(round.cols).toBe(config.cols);
          expect(round.rows).toBe(first.rows);
          expect(round.cols).toBe(first.cols);
          expect(round.grid).toBe(first.grid);
          expect(round.grid).toHaveLength(config.rows * config.cols);
          expect(round.words).toEqual(first.words);
          expect(round.timeLimitMs).toBe(config.timePerWordMs);
          expect(round.prompt).toBe(`Encontrá ${round.targetWord}`);
          expect(round.answerCells).toHaveLength(round.targetWord.length);
          expect(round.answerCells.map((cell) => round.grid[cell]).join('')).toBe(round.targetWord);
          expect(round.answerCells.every((cell) => cell >= 0 && cell < round.grid.length)).toBe(
            true,
          );
          expect(round.words.map((word) => word.word)).toContain(round.targetWord);
        }
      }
    }
    expect(buildDuelDeck('sopa', 'normal', mulberry32(5))).toEqual(
      buildDuelDeck('sopa', 'normal', mulberry32(5)),
    );
    expect(buildDuelDeck('sopa', 'facil', mulberry32(5))).not.toEqual(
      buildDuelDeck('sopa', 'maestro', mulberry32(5)),
    );
  });

  it('arma una sola ronda de tiempo completo con todo el tablero y sus palabras colocadas', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = SOPA_LEVELS[difficulty];
      for (let seed = 1; seed <= 8; seed += 1) {
        const deck = buildDuelDeck(
          'sopa',
          difficulty,
          mulberry32(seed * 613 + 7),
          'completa',
        );
        expect(deck).toHaveLength(1);
        expect(duelRoundCount('sopa', difficulty, 'completa')).toBe(1);
        const rounds = sopaBoardRounds(deck);
        expect(rounds).toHaveLength(1);
        expect(sopaWordRounds(deck)).toHaveLength(0);
        const round = rounds[0];
        expect(round.id).toBe(1);
        expect(round.kind).toBe('sopa');
        expect(round.sopaMode).toBe('completa');
        expect(round.source).toBe('sopa');
        expect(round.gameId).toBe('sopa');
        expect(round.title).toBe('Sopa de letras');
        expect(round.accent).toBe(DUEL_MODE_META.sopa.accent);
        expect(round.eyebrow).toBe(
          `Sopa de letras · Tiempo completo · ${DUEL_DIFFICULTY_META[difficulty].label}`,
        );
        expect(round.prompt).toBe(`Encontrá las ${config.wordCount} palabras escondidas`);
        expect(round.timeLimitMs).toBe(config.timeTotalMs);
        expect(round.rows).toBe(config.rows);
        expect(round.cols).toBe(config.cols);
        expect(round.grid).toHaveLength(config.rows * config.cols);
        expect(round.words).toHaveLength(config.wordCount);
        expect(round.placements).toHaveLength(config.wordCount);
        expect(new Set(round.placements.map((placement) => placement.wordId)).size).toBe(
          config.wordCount,
        );
        for (const placement of round.placements) {
          const word = round.words.find((item) => item.id === placement.wordId);
          expect(word).toBeDefined();
          expect(placement.cells).toHaveLength(word!.word.length);
          expect(placement.cells.map((cell) => round.grid[cell]).join('')).toBe(word!.word);
          expect(placement.cells.every((cell) => cell >= 0 && cell < round.grid.length)).toBe(
            true,
          );
          expect(
            findWordForSelection(round, placement.cells[0], placement.cells[placement.cells.length - 1]),
          ).toBe(placement.wordId);
        }
        // No se puede colocar la misma palabra dos veces en el mismo tablero.
        expect(
          new Set(round.placements.map((placement) => placement.cells.join(','))).size,
        ).toBe(config.wordCount);
      }
    }
    const normalBoard = buildDuelDeck('sopa', 'normal', mulberry32(5), 'completa');
    expect(normalBoard).toEqual(buildDuelDeck('sopa', 'normal', mulberry32(5), 'completa'));
    expect(normalBoard).not.toEqual(
      buildDuelDeck('sopa', 'normal', mulberry32(5), 'palabra'),
    );
    expect(buildDuelDeck('sopa', 'facil', mulberry32(5), 'completa')).not.toEqual(
      buildDuelDeck('sopa', 'maestro', mulberry32(5), 'completa'),
    );
  });
});

describe('Duelo Sinapsis · Crucigrama', () => {
  it('el banco de pistas tiene palabras únicas en mayúsculas y sin tildes', () => {
    expect(CRUCI_DUEL_POOL.length).toBeGreaterThan(150);
    expect(new Set(CRUCI_DUEL_POOL.map((entry) => entry.answer)).size).toBe(
      CRUCI_DUEL_POOL.length,
    );
    for (const entry of CRUCI_DUEL_POOL) {
      expect(entry.answer).toMatch(/^[A-ZÑ]+$/);
      expect(entry.clue.length).toBeGreaterThan(15);
      expect(entry.sourceLevel).toBeGreaterThan(0);
    }
    expect(CRUCI_DUEL_POOL.some((entry) => entry.answer.includes('Ñ'))).toBe(true);
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = CRUCI_DUEL_LEVELS[difficulty];
      const pool = CRUCI_DUEL_POOL.filter(
        (entry) => entry.answer.length >= config.minLen && entry.answer.length <= config.maxLen,
      );
      expect(pool.length).toBeGreaterThanOrEqual(config.rounds * 5);
    }
  });

  it('arma las pistas con longitudes, letras reveladas y tiempos de cada nivel', () => {
    const revealCounts = { two: 2, first: 1, inner: 1, none: 0 } as const;
    for (const difficulty of DUEL_DIFFICULTIES) {
      const config = CRUCI_DUEL_LEVELS[difficulty];
      for (let seed = 1; seed <= 12; seed += 1) {
        const deck = buildDuelDeck('crucigrama', difficulty, mulberry32(seed * 523 + 17));
        const rounds = cruciRounds(deck);
        expect(deck).toHaveLength(config.rounds);
        expect(rounds).toHaveLength(config.rounds);
        expect(deck.map((round) => round.id)).toEqual(
          Array.from({ length: config.rounds }, (_, index) => index + 1),
        );
        expect(new Set(rounds.map((round) => round.answerWord)).size).toBe(config.rounds);
        for (const round of rounds) {
          const entry = CRUCI_DUEL_POOL.find((item) => item.answer === round.answerWord);
          expect(entry).toBeDefined();
          expect(round.prompt).toBe(entry!.clue);
          expect(round.title).toBe('Crucigrama Criollo');
          expect(round.eyebrow).toBe(
            `Crucigrama · ${DUEL_DIFFICULTY_META[difficulty].label}`,
          );
          expect(round.accent).toBe(DUEL_MODE_META.crucigrama.accent);
          expect(round.timeLimitMs).toBe(config.timeLimitMs);
          expect(round.answerWord.length).toBeGreaterThanOrEqual(config.minLen);
          expect(round.answerWord.length).toBeLessThanOrEqual(config.maxLen);
          expect(round.revealIndices).toHaveLength(revealCounts[config.revealMode]);
          expect(new Set(round.revealIndices).size).toBe(round.revealIndices.length);
          expect([...round.revealIndices].sort((a, b) => a - b)).toEqual(round.revealIndices);
          for (const index of round.revealIndices) {
            expect(index).toBeGreaterThanOrEqual(0);
            expect(index).toBeLessThan(round.answerWord.length);
          }
          if (config.revealMode === 'first') expect(round.revealIndices).toEqual([0]);
          if (config.revealMode === 'two') expect(round.revealIndices[0]).toBe(0);
        }
      }
    }
    expect(buildDuelDeck('crucigrama', 'dificil', mulberry32(8))).toEqual(
      buildDuelDeck('crucigrama', 'dificil', mulberry32(8)),
    );
  });
});

describe('Duelo Sinapsis · puntuación', () => {
  const quizRound: DuelQuizRound = {
    id: 1,
    kind: 'quiz',
    source: 'trivia',
    gameId: 'trivia-mundo',
    title: 'Cultura del mundo',
    accent: '#7dd3fc',
    eyebrow: 'Cultura general · Mundo',
    prompt: '¿Cuál es la capital de Egipto?',
    display: { type: 'none' },
    options: ['El Cairo', 'Alejandría', 'Luxor', 'Asuán'],
    answer: 0,
    optionColumns: 2,
    optionSize: 'md',
    optionVariant: 'default',
    timeLimitMs: 10_000,
  };

  const sopaRound: DuelSopaWordRound = {
    id: 1,
    kind: 'sopa',
    source: 'sopa',
    gameId: 'sopa',
    title: 'Sopa de letras',
    accent: '#5cd6ff',
    eyebrow: 'Sopa de letras · Fácil',
    prompt: 'Encontrá CASA',
    timeLimitMs: 10_000,
    sopaMode: 'palabra',
    rows: 4,
    cols: 4,
    grid: 'CASASALAOOSOSPATO',
    wordId: 0,
    targetWord: 'CASA',
    answerCells: [0, 1, 2, 3],
    words: [
      { id: 0, word: 'CASA' },
      { id: 1, word: 'SALA' },
      { id: 2, word: 'PATO' },
    ],
  };

  const sopaBoardRound: DuelSopaBoardRound = {
    id: 1,
    kind: 'sopa',
    source: 'sopa',
    gameId: 'sopa',
    title: 'Sopa de letras',
    accent: '#5cd6ff',
    eyebrow: 'Sopa de letras · Tiempo completo · Fácil',
    prompt: 'Encontrá las 3 palabras escondidas',
    timeLimitMs: 60_000,
    sopaMode: 'completa',
    rows: 4,
    cols: 4,
    grid: 'CASASALAOOSOSPATO',
    words: [
      { id: 0, word: 'CASA' },
      { id: 1, word: 'SALA' },
      { id: 2, word: 'PATO' },
    ],
    placements: [
      { wordId: 0, cells: [0, 1, 2, 3] },
      { wordId: 1, cells: [4, 5, 6, 7] },
      { wordId: 2, cells: [12, 13, 14, 15] },
    ],
  };

  const cruciRound: DuelCruciRound = {
    id: 1,
    kind: 'crucigrama',
    source: 'crucigrama',
    gameId: 'crucigrama',
    title: 'Crucigrama Criollo',
    accent: '#f7c948',
    eyebrow: 'Crucigrama · Normal',
    prompt: 'Monumento de piedra con punta piramidal',
    timeLimitMs: 10_000,
    answerWord: 'OBELISCO',
    revealIndices: [0, 4],
  };

  it('normaliza palabras con Ñ, tildes y signos', () => {
    expect(normalizeDuelWord('  Ñandú  ')).toBe('ÑANDU');
    expect(normalizeDuelWord('café')).toBe('CAFE');
    expect(normalizeDuelWord('A-b C.')).toBe('ABC');
    expect(normalizeDuelWord('n\u0303')).toBe('Ñ');
    expect(normalizeDuelWord('  123  ')).toBe('');
  });

  it('valida y normaliza respuestas según el tipo de ronda', () => {
    expect(normalizeDuelAnswerValue(quizRound, 0)).toBe(0);
    expect(normalizeDuelAnswerValue(quizRound, 3)).toBe(3);
    expect(normalizeDuelAnswerValue(quizRound, 4)).toBeNull();
    expect(normalizeDuelAnswerValue(quizRound, -1)).toBeNull();
    expect(normalizeDuelAnswerValue(quizRound, 1.5)).toBeNull();
    expect(normalizeDuelAnswerValue(quizRound, '0')).toBeNull();

    expect(normalizeDuelAnswerValue(sopaRound, [0, 1, 2, 3])).toEqual([0, 1, 2, 3]);
    expect(normalizeDuelAnswerValue(sopaRound, [3, 2, 1, 0])).toEqual([3, 2, 1, 0]);
    expect(normalizeDuelAnswerValue(sopaRound, [4, 5, 6, 7])).toEqual([4, 5, 6, 7]);
    expect(normalizeDuelAnswerValue(sopaRound, [0, 1, 2, 6])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaRound, [0, 99])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaRound, [0])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaRound, 'CASA')).toBeNull();

    // Tiempo completo: ids de palabras encontradas, sin duplicados y en orden.
    expect(normalizeDuelAnswerValue(sopaBoardRound, [2, 0, 2])).toEqual([0, 2]);
    expect(normalizeDuelAnswerValue(sopaBoardRound, [1, 0, 2])).toEqual([0, 1, 2]);
    expect(normalizeDuelAnswerValue(sopaBoardRound, [7, 0, 99])).toEqual([0]);
    expect(normalizeDuelAnswerValue(sopaBoardRound, [7, 99])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaBoardRound, [])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaBoardRound, [0.5])).toBeNull();
    expect(normalizeDuelAnswerValue(sopaBoardRound, 'CASA')).toBeNull();
    expect(normalizeDuelAnswerValue(sopaBoardRound, [0, 1, 2, 3])).toEqual([0, 1, 2]);

    expect(normalizeDuelAnswerValue(cruciRound, 'obelisco')).toBe('OBELISCO');
    expect(normalizeDuelAnswerValue(cruciRound, '  Obelísco ')).toBe('OBELISCO');
    expect(normalizeDuelAnswerValue(cruciRound, '   ')).toBeNull();
    expect(normalizeDuelAnswerValue(cruciRound, 7)).toBeNull();
  });

  it('da 100 puntos por acierto y hasta 50 de bonus por velocidad en opción múltiple', () => {
    expect(scoreDuelAnswer(quizRound, { value: 0, ms: 0 })).toEqual({
      value: 0,
      ms: 0,
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(quizRound, { value: 0, ms: 5000 })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS + 25,
      speedBonus: 25,
    });
    expect(scoreDuelAnswer(quizRound, { value: 0, ms: 10_000 })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS,
      speedBonus: 0,
    });
    // El tiempo se acota al límite de la ronda.
    expect(scoreDuelAnswer(quizRound, { value: 0, ms: 99_000 })).toMatchObject({
      ms: 10_000,
      points: DUEL_BASE_POINTS,
    });
    expect(scoreDuelAnswer(quizRound, { value: 0, ms: -50 })).toMatchObject({
      ms: 0,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
    });
  });

  it('no da puntos por fallar, no responder o recibir una respuesta inválida', () => {
    expect(scoreDuelAnswer(quizRound, { value: 1, ms: 1200 })).toEqual({
      value: 1,
      ms: 1200,
      correct: false,
      points: 0,
      speedBonus: 0,
    });
    expect(scoreDuelAnswer(quizRound, { value: null, ms: 10_000 })).toEqual({
      value: null,
      ms: 10_000,
      correct: false,
      points: 0,
      speedBonus: 0,
    });
    expect(scoreDuelAnswer(quizRound, null)).toMatchObject({
      value: null,
      ms: 10_000,
      points: 0,
    });
    expect(scoreDuelAnswer(quizRound, { value: 99, ms: 10 })).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
  });

  it('puntúa la sopa de letras: vale en cualquier sentido y solo si es la palabra objetivo', () => {
    const forward = scoreDuelAnswer(sopaRound, { value: [0, 1, 2, 3], ms: 0 });
    expect(forward).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    expect(forward.value).toEqual([0, 1, 2, 3]);
    const reversed = scoreDuelAnswer(sopaRound, { value: [3, 2, 1, 0], ms: 5000 });
    expect(reversed).toMatchObject({ correct: true, points: DUEL_BASE_POINTS + 25 });
    expect(reversed.value).toEqual([3, 2, 1, 0]);
    // SALA está en el tablero pero no es la palabra de esta ronda.
    expect(scoreDuelAnswer(sopaRound, { value: [4, 5, 6, 7], ms: 1000 })).toMatchObject({
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(sopaRound, { value: [0, 1, 2, 6], ms: 1000 })).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(sopaRound, null)).toMatchObject({ value: null, ms: 10_000, points: 0 });
  });

  it('puntúa la sopa de tiempo completo: 100 pts por palabra y bonus al completar el tablero', () => {
    // Dos de tres palabras: 200 pts, sin bonus.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [0, 1], ms: 50_000 })).toEqual({
      value: [0, 1],
      ms: 50_000,
      correct: false,
      points: 200,
      speedBonus: 0,
    });
    // Una sola palabra: 100 pts.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [2], ms: 59_000 })).toMatchObject({
      value: [2],
      correct: false,
      points: 100,
      speedBonus: 0,
    });
    // Todas al instante: 300 + 50 de bonus.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [2, 0, 1], ms: 0 })).toEqual({
      value: [0, 1, 2],
      ms: 0,
      correct: true,
      points: 3 * DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    // Todas a mitad de tiempo: 300 + 25.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [0, 2, 1], ms: 30_000 })).toMatchObject({
      correct: true,
      points: 3 * DUEL_BASE_POINTS + 25,
      speedBonus: 25,
    });
    // Todas al límite: 300 sin bonus.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [0, 1, 2], ms: 60_000 })).toMatchObject({
      correct: true,
      points: 300,
      speedBonus: 0,
    });
    // Respuestas inválidas o vacías: 0 pts y sin respuesta.
    expect(scoreDuelAnswer(sopaBoardRound, { value: [99], ms: 1000 })).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(sopaBoardRound, null)).toMatchObject({
      value: null,
      ms: 60_000,
      points: 0,
    });
    expect(duelCorrectAnswer(sopaBoardRound)).toEqual([0, 1, 2]);
  });

  it('puntúa el crucigrama aceptando mayúsculas, minúsculas y tildes', () => {
    expect(scoreDuelAnswer(cruciRound, { value: 'obelisco', ms: 0 })).toMatchObject({
      value: 'OBELISCO',
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(cruciRound, { value: 'Obelísco', ms: 2500 })).toMatchObject({
      value: 'OBELISCO',
      correct: true,
      points: 138,
      speedBonus: 38,
    });
    expect(scoreDuelAnswer(cruciRound, { value: 'OBELISCA', ms: 2000 })).toMatchObject({
      value: 'OBELISCA',
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(cruciRound, { value: 'OBEL', ms: 2000 })).toMatchObject({
      value: 'OBEL',
      correct: false,
      points: 0,
    });
    const nandu: DuelCruciRound = { ...cruciRound, answerWord: 'ÑANDU', revealIndices: [] };
    expect(scoreDuelAnswer(nandu, { value: 'ñandú', ms: 1000 })).toMatchObject({
      value: 'ÑANDU',
      correct: true,
    });
  });

  it('resuelve una ronda para ambos jugadores y devuelve la respuesta correcta', () => {
    const result = resolveDuelRound(
      quizRound,
      { value: 0, ms: 2500 },
      { value: 1, ms: 800 },
    );
    expect(result.roundId).toBe(1);
    expect(result.correct).toBe(0);
    expect(result.host).toMatchObject({ value: 0, correct: true, points: 138, speedBonus: 38 });
    expect(result.guest).toMatchObject({ value: 1, correct: false, points: 0 });
    expect(result.host.points).toBe(DUEL_BASE_POINTS + Math.round(DUEL_SPEED_BONUS * 0.75));

    const sopaResult = resolveDuelRound(
      sopaRound,
      { value: [3, 2, 1, 0], ms: 1000 },
      null,
    );
    expect(sopaResult.correct).toEqual([0, 1, 2, 3]);
    expect(sopaResult.host.correct).toBe(true);
    expect(sopaResult.guest).toMatchObject({ value: null, correct: false, points: 0 });

    const cruciResult = resolveDuelRound(
      cruciRound,
      null,
      { value: 'obelisco', ms: 4000 },
    );
    expect(cruciResult.correct).toBe('OBELISCO');
    expect(cruciResult.host.correct).toBe(false);
    expect(cruciResult.guest).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS + Math.round(DUEL_SPEED_BONUS * 0.6),
    });

    expect(duelCorrectAnswer(quizRound)).toBe(0);
    expect(duelCorrectAnswer(sopaRound)).toEqual([0, 1, 2, 3]);
    expect(duelCorrectAnswer(sopaBoardRound)).toEqual([0, 1, 2]);
    expect(duelCorrectAnswer(cruciRound)).toBe('OBELISCO');

    const boardResult = resolveDuelRound(
      sopaBoardRound,
      { value: [0, 1], ms: 55_000 },
      { value: [0, 1, 2], ms: 12_000 },
    );
    expect(boardResult.correct).toEqual([0, 1, 2]);
    expect(boardResult.host).toMatchObject({
      value: [0, 1],
      correct: false,
      points: 200,
      speedBonus: 0,
    });
    expect(boardResult.guest).toMatchObject({
      value: [0, 1, 2],
      correct: true,
      points: 3 * DUEL_BASE_POINTS + Math.round(DUEL_SPEED_BONUS * 0.8),
    });
  });

  it('decide el ganador por puntos y desempata por aciertos', () => {
    expect(duelWinner(900, 850, 7, 6)).toBe('host');
    expect(duelWinner(700, 950, 5, 7)).toBe('guest');
    expect(duelWinner(800, 800, 6, 5)).toBe('host');
    expect(duelWinner(800, 800, 4, 6)).toBe('guest');
    expect(duelWinner(800, 800, 5, 5)).toBe('draw');
    const summary = buildMatchSummary({
      hostName: 'Ana',
      guestName: 'Beto',
      hostScore: 1200,
      guestScore: 1100,
      hostCorrect: 8,
      guestCorrect: 8,
      rounds: 10,
    });
    expect(summary.winner).toBe('host');
    expect(summary.rounds).toBe(10);
    expect(summary.hostName).toBe('Ana');
  });

  it('limpia los nombres de los jugadores', () => {
    expect(cleanPlayerName('  Ana   María  ', 'Jugador')).toBe('Ana María');
    expect(cleanPlayerName('', 'Jugador')).toBe('Jugador');
    expect(cleanPlayerName('   ', 'Rival')).toBe('Rival');
    expect(cleanPlayerName('Nombre larguísimo de jugador', 'Jugador')).toHaveLength(16);
  });
});

describe('Duelo Sinapsis · cobertura de todos los modos', () => {
  it('ningún modo/dificultad falla al armar la baraja ni deja rondas vacías', () => {
    const modes: DuelMode[] = [...DUEL_MODES];
    const difficulties: DuelDifficulty[] = [...DUEL_DIFFICULTIES];
    for (const mode of modes) {
      for (const difficulty of difficulties) {
        const deck = buildDuelDeck(mode, difficulty, mulberry32(1234));
        expect(deck.length).toBe(duelRoundCount(mode, difficulty));
        expect(deck.length).toBeGreaterThanOrEqual(5);
        for (const round of deck) {
          expect(round.prompt.trim().length).toBeGreaterThan(3);
          expect(round.title.trim().length).toBeGreaterThan(3);
          expect(round.timeLimitMs).toBeGreaterThanOrEqual(3500);
          expect([
            'quiz',
            'sopa',
            'crucigrama',
            'rps',
            'reflejo',
            'simon',
            'anagrama',
            'tabla',
          ]).toContain(round.kind);
        }
      }
    }
  });

  it('la sopa de tiempo completo genera una ronda válida en todas las dificultades', () => {
    const timings: SopaTiming[] = [...SOPA_TIMINGS];
    for (const difficulty of DUEL_DIFFICULTIES as DuelDifficulty[]) {
      for (const timing of timings) {
        const deck = buildDuelDeck('sopa', difficulty, mulberry32(987), timing);
        expect(deck.length).toBe(duelRoundCount('sopa', difficulty, timing));
        expect(deck.length).toBeGreaterThanOrEqual(1);
        for (const round of deck) {
          expect(round.kind).toBe('sopa');
          expect(round.prompt.trim().length).toBeGreaterThan(3);
          expect(round.title.trim().length).toBeGreaterThan(3);
          expect(round.timeLimitMs).toBeGreaterThanOrEqual(10_000);
          if (round.kind === 'sopa') expect(round.sopaMode).toBe(timing);
        }
      }
    }
  });
});

describe('Duelo Sinapsis · juegos interactivos', () => {
  it('Piedra, papel o tijera: resuelve victorias, empates y ausencias', () => {
    expect(RPS_CHOICES.map((choice) => choice.name)).toEqual(['Piedra', 'Papel', 'Tijera']);
    expect(rpsBeats(0, 2)).toBe(true); // piedra vence a tijera
    expect(rpsBeats(1, 0)).toBe(true); // papel vence a piedra
    expect(rpsBeats(2, 1)).toBe(true); // tijera vence a papel
    expect(rpsBeats(0, 1)).toBe(false);
    expect(rpsBeats(1, 1)).toBe(false);
    expect(rpsChoiceLabel(0)).toContain('Piedra');
    expect(rpsChoiceLabel(null)).toBe('sin jugada');

    for (const difficulty of DUEL_DIFFICULTIES) {
      const deck = buildDuelDeck('rps', difficulty, mulberry32(11));
      expect(deck).toHaveLength(duelRoundCount('rps', difficulty));
      const rounds = roundsOfKind(deck, 'rps');
      expect(rounds).toHaveLength(deck.length);
      for (const round of rounds) {
        expect(round.title).toBe('Piedra, Papel o Tijera');
        expect(round.accent).toBe(DUEL_MODE_META.rps.accent);
        expect(round.prompt).toBe('Elegí tu jugada');
        expect(normalizeDuelAnswerValue(round, 0)).toBe(0);
        expect(normalizeDuelAnswerValue(round, 2)).toBe(2);
        expect(normalizeDuelAnswerValue(round, 3)).toBeNull();
        expect(normalizeDuelAnswerValue(round, '0')).toBeNull();
      }
    }
    const rpsRound: DuelRpsRound = roundsOfKind(
      buildDuelDeck('rps', 'normal', mulberry32(5)),
      'rps',
    )[0];
    expect(rpsRound.timeLimitMs).toBe(10_000);
    // Papel (host) vence a Piedra (guest): host suma 100 + bonus por rapidez.
    const win = resolveDuelRound(rpsRound, { value: 1, ms: 2000 }, { value: 0, ms: 500 });
    expect(win.host).toMatchObject({
      value: 1,
      correct: true,
      points: DUEL_BASE_POINTS + 40,
      speedBonus: 40,
    });
    expect(win.guest).toMatchObject({ value: 0, correct: false, points: 0, speedBonus: 0 });
    expect(win.correct).toBe(1);
    // Empate: nadie suma.
    const tie = resolveDuelRound(rpsRound, { value: 2, ms: 1000 }, { value: 2, ms: 1000 });
    expect(tie.host.points).toBe(0);
    expect(tie.guest.points).toBe(0);
    expect(tie.host.correct).toBe(false);
    expect(tie.guest.correct).toBe(false);
    // Si el rival no elige, gana quien eligió.
    const alone = resolveDuelRound(rpsRound, null, { value: 0, ms: 8000 });
    expect(alone.host).toMatchObject({ value: null, correct: false, points: 0 });
    expect(alone.guest).toMatchObject({
      value: 0,
      correct: true,
      points: DUEL_BASE_POINTS + 10,
    });
    const nobody = resolveDuelRound(rpsRound, null, null);
    expect(nobody.host.points + nobody.guest.points).toBe(0);
    // Tijera (guest) vence a Papel (host).
    const guestWin = resolveDuelRound(rpsRound, { value: 1, ms: 1000 }, { value: 2, ms: 1000 });
    expect(guestWin.host.correct).toBe(false);
    expect(guestWin.guest.correct).toBe(true);
    expect(guestWin.correct).toBe(2);
  });

  it('Reflejo Verde: esperas dentro del rango, salidas en falso y bonus por reacción', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const deck = buildDuelDeck('reflejo', difficulty, mulberry32(77));
      expect(deck).toHaveLength(duelRoundCount('reflejo', difficulty));
      const rounds = roundsOfKind(deck, 'reflejo');
      expect(rounds).toHaveLength(deck.length);
      for (const round of rounds) {
        expect(round.waitMs).toBeGreaterThanOrEqual(900);
        expect(round.waitMs).toBeLessThanOrEqual(3800);
        expect(round.waitMs % 100).toBe(0);
        expect(round.timeLimitMs).toBe(round.waitMs + round.maxReactionMs + 900);
        expect(round.timeLimitMs).toBeGreaterThanOrEqual(3500);
      }
    }
    const rounds = roundsOfKind(buildDuelDeck('reflejo', 'normal', mulberry32(8)), 'reflejo');
    const round: DuelReflejoRound = rounds[0];
    expect(round.maxReactionMs).toBe(2300);
    // Tocar a los 300 ms del verde: 100 pts + bonus proporcional.
    const fast = scoreDuelAnswer(round, { value: 1, ms: round.waitMs + 300 });
    expect(fast).toMatchObject({ value: 1, ms: 300, correct: true });
    expect(fast.speedBonus).toBe(Math.round(DUEL_SPEED_BONUS * (1 - 300 / 2300)));
    expect(fast.points).toBe(DUEL_BASE_POINTS + fast.speedBonus);
    // Tocar tarde: sin bonus.
    const slow = scoreDuelAnswer(round, {
      value: 1,
      ms: round.waitMs + round.maxReactionMs + 500,
    });
    expect(slow).toMatchObject({
      value: 1,
      ms: round.maxReactionMs,
      correct: true,
      points: DUEL_BASE_POINTS,
      speedBonus: 0,
    });
    // Salida en falso: 0 puntos.
    expect(scoreDuelAnswer(round, { value: 0, ms: 400 })).toMatchObject({
      value: 0,
      correct: false,
      points: 0,
      speedBonus: 0,
    });
    expect(normalizeDuelAnswerValue(round, 2)).toBeNull();
    expect(scoreDuelAnswer(round, null)).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
    expect(duelCorrectAnswer(round)).toBe(1);
    const result = resolveDuelRound(
      round,
      { value: 0, ms: 300 },
      { value: 1, ms: round.waitMs + 250 },
    );
    expect(result.host).toMatchObject({ value: 0, correct: false, points: 0 });
    expect(result.guest).toMatchObject({ value: 1, ms: 250, correct: true });
  });

  it('Simón Duelo: secuencias válidas, repetición exacta y errores', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const deck = buildDuelDeck('simon', difficulty, mulberry32(123));
      expect(deck).toHaveLength(duelRoundCount('simon', difficulty));
      const rounds = roundsOfKind(deck, 'simon');
      expect(rounds).toHaveLength(deck.length);
      for (const round of rounds) {
        expect(round.pads === 4 || round.pads === 6).toBe(true);
        expect(round.sequence.length).toBeGreaterThanOrEqual(4);
        expect(
          round.sequence.every(
            (pad) => Number.isInteger(pad) && pad >= 0 && pad < round.pads,
          ),
        ).toBe(true);
        expect(round.timeLimitMs).toBeGreaterThanOrEqual(4000);
        expect(round.flashMs).toBeGreaterThan(0);
        expect(round.gapMs).toBeGreaterThan(0);
      }
    }
    const round: DuelSimonRound = roundsOfKind(
      buildDuelDeck('simon', 'normal', mulberry32(9)),
      'simon',
    )[0];
    expect(round.pads).toBe(4);
    expect(round.sequence).toHaveLength(5);
    const correct = round.sequence.join('');
    expect(normalizeDuelAnswerValue(round, correct)).toBe(correct);
    expect(normalizeDuelAnswerValue(round, '')).toBeNull();
    expect(normalizeDuelAnswerValue(round, '01234')).toBeNull();
    expect(normalizeDuelAnswerValue(round, 'abc')).toBeNull();
    expect(duelCorrectAnswer(round)).toBe(correct);
    expect(scoreDuelAnswer(round, { value: correct, ms: 0 })).toMatchObject({
      value: correct,
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(round, { value: correct, ms: round.timeLimitMs })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS,
      speedBonus: 0,
    });
    const wrong = `${round.sequence.slice(0, -1).join('')}${
      (round.sequence[round.sequence.length - 1] + 1) % round.pads
    }`;
    expect(wrong).not.toBe(correct);
    expect(scoreDuelAnswer(round, { value: wrong, ms: 1000 })).toMatchObject({
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(round, { value: '0', ms: 1000 })).toMatchObject({
      value: '0',
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(round, null)).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
  });

  it('Palabras Revueltas: anagramas con pista, letras revueltas y validación', () => {
    for (const difficulty of DUEL_DIFFICULTIES) {
      const deck = buildDuelDeck('anagrama', difficulty, mulberry32(31));
      expect(deck).toHaveLength(duelRoundCount('anagrama', difficulty));
      const rounds = roundsOfKind(deck, 'anagrama');
      expect(rounds).toHaveLength(deck.length);
      expect(new Set(rounds.map((round) => round.answerWord)).size).toBe(rounds.length);
      for (const round of rounds) {
        expect(round.answerWord).toMatch(/^[A-ZÑ]{4,12}$/);
        expect(round.prompt.length).toBeGreaterThan(15);
        expect(round.letters).toHaveLength(round.answerWord.length);
        expect([...round.letters].sort().join('')).toBe([...round.answerWord].sort().join(''));
        expect(round.timeLimitMs).toBeGreaterThanOrEqual(10_000);
        if (new Set(round.answerWord).size > 1) {
          expect(round.letters.join('')).not.toBe(round.answerWord);
        }
        expect(normalizeDuelAnswerValue(round, round.answerWord.toLowerCase())).toBe(
          round.answerWord,
        );
        expect(duelCorrectAnswer(round)).toBe(round.answerWord);
      }
    }
    const round: DuelAnagramaRound = roundsOfKind(
      buildDuelDeck('anagrama', 'facil', mulberry32(4)),
      'anagrama',
    )[0];
    expect(round.timeLimitMs).toBe(14_000);
    expect(scoreDuelAnswer(round, { value: round.answerWord.toLowerCase(), ms: 0 })).toMatchObject({
      value: round.answerWord,
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(round, { value: 'ZZZZ', ms: 1000 })).toMatchObject({
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(round, { value: '   ', ms: 1000 })).toMatchObject({
      value: null,
      correct: false,
    });
    expect(scoreDuelAnswer(round, null)).toMatchObject({ value: null, points: 0 });
    expect(buildDuelDeck('anagrama', 'normal', mulberry32(55))).toEqual(
      buildDuelDeck('anagrama', 'normal', mulberry32(55)),
    );
  });

  it('Tabla Veloz: tableros permutados, orden y puntuación solo al completar', () => {
    const expected: Record<
      DuelDifficulty,
      { size: 3 | 4 | 5; order: 'asc' | 'desc'; limit: number }
    > = {
      facil: { size: 3, order: 'asc', limit: 12_000 },
      normal: { size: 4, order: 'asc', limit: 18_000 },
      dificil: { size: 4, order: 'desc', limit: 16_000 },
      maestro: { size: 5, order: 'desc', limit: 24_000 },
    };
    for (const difficulty of DUEL_DIFFICULTIES) {
      const deck = buildDuelDeck('tabla', difficulty, mulberry32(61));
      expect(deck).toHaveLength(duelRoundCount('tabla', difficulty));
      const rounds = roundsOfKind(deck, 'tabla');
      expect(rounds).toHaveLength(deck.length);
      for (const round of rounds) {
        const spec = expected[difficulty];
        const total = spec.size * spec.size;
        expect(round.size).toBe(spec.size);
        expect(round.order).toBe(spec.order);
        expect(round.timeLimitMs).toBe(spec.limit);
        expect(round.tiles).toHaveLength(total);
        expect([...round.tiles].sort((a, b) => a - b)).toEqual(
          Array.from({ length: total }, (_, index) => index + 1),
        );
        expect(round.prompt).toBe(
          spec.order === 'asc' ? `Tocá del 1 al ${total}` : `Tocá del ${total} al 1`,
        );
        expect(normalizeDuelAnswerValue(round, total)).toBe(total);
        expect(normalizeDuelAnswerValue(round, 0)).toBe(0);
        expect(normalizeDuelAnswerValue(round, total + 1)).toBeNull();
        expect(normalizeDuelAnswerValue(round, 1.5)).toBeNull();
        expect(normalizeDuelAnswerValue(round, '25')).toBeNull();
        expect(duelCorrectAnswer(round)).toBe(total);
      }
    }
    const round: DuelTablaRound = roundsOfKind(
      buildDuelDeck('tabla', 'facil', mulberry32(2)),
      'tabla',
    )[0];
    expect(scoreDuelAnswer(round, { value: 9, ms: 0 })).toMatchObject({
      value: 9,
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(round, { value: 9, ms: 6000 })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS + 25,
      speedBonus: 25,
    });
    expect(scoreDuelAnswer(round, { value: 8, ms: 1000 })).toMatchObject({
      value: 8,
      correct: false,
      points: 0,
    });
    expect(scoreDuelAnswer(round, null)).toMatchObject({
      value: null,
      correct: false,
      points: 0,
    });
    const deck = buildDuelDeck('tabla', 'facil', mulberry32(3));
    const boards = new Set(
      deck.map((item) => (item.kind === 'tabla' ? item.tiles.join(',') : '')),
    );
    expect(boards.size).toBeGreaterThan(1);
  });
});
