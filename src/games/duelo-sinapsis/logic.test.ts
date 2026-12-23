import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import {
  DUEL_BASE_POINTS,
  DUEL_GAME_ROUNDS,
  DUEL_ROUNDS,
  DUEL_SPEED_BONUS,
  DUEL_TRIVIA_ROUNDS,
  QUIZ_GAME_IDS,
  TRIVIA_BANK,
  TRIVIA_META,
  buildDuelDeck,
  buildMatchSummary,
  cleanPlayerName,
  duelWinner,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  resolveDuelRound,
  roomPeerId,
  scoreDuelAnswer,
} from './logic';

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
    expect(roomPeerId('pato')).toBe('sinapsis-duelo-v1-PATO');
    expect(roomPeerId(' ab-cd ')).toBe('sinapsis-duelo-v1-ABCD');
  });
});

describe('Duelo Sinapsis · baraja de rondas', () => {
  it('arma 10 rondas: 6 retos de juegos distintos y 4 de cultura general', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const deck = buildDuelDeck(mulberry32(seed * 7919));
      expect(deck).toHaveLength(DUEL_ROUNDS);
      expect(deck.map((round) => round.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

      const games = deck.filter((round) => round.source === 'juego');
      const trivia = deck.filter((round) => round.source === 'trivia');
      expect(games).toHaveLength(DUEL_GAME_ROUNDS);
      expect(trivia).toHaveLength(DUEL_TRIVIA_ROUNDS);

      const gameIds = games.map((round) => round.gameId);
      expect(new Set(gameIds).size).toBe(DUEL_GAME_ROUNDS);
      for (const gameId of gameIds) {
        expect(QUIZ_GAME_IDS).toContain(gameId);
      }

      const triviaCategories = trivia.map((round) => round.gameId);
      expect(triviaCategories.filter((id) => id === 'trivia-argentina')).toHaveLength(2);
      expect(triviaCategories.filter((id) => id === 'trivia-mundo')).toHaveLength(1);
      expect(triviaCategories.filter((id) => id === 'trivia-ciencia')).toHaveLength(1);

      for (const round of deck) {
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
        expect(round.timeLimitMs).toBeGreaterThanOrEqual(7000);
        expect(round.timeLimitMs).toBeLessThanOrEqual(20000);
        if (round.source === 'trivia') {
          expect(round.display).toEqual({ type: 'none' });
          expect(round.timeLimitMs).toBe(9000);
        }
      }
    }
  });

  it('es determinista con la misma semilla y cambia con otra', () => {
    const a = buildDuelDeck(mulberry32(2026));
    const b = buildDuelDeck(mulberry32(2026));
    const c = buildDuelDeck(mulberry32(2027));
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('las preguntas de trivia barajan sus opciones sin perder la respuesta correcta', () => {
    let sawShuffled = false;
    for (let seed = 1; seed <= 30; seed += 1) {
      const deck = buildDuelDeck(mulberry32(seed * 131));
      for (const round of deck.filter((item) => item.source === 'trivia')) {
        const bankQuestion = TRIVIA_BANK.find((question) => question.prompt === round.prompt);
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
      const deck = buildDuelDeck(mulberry32(seed * 977));
      for (const round of deck) {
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
    // En 40 partidas deben aparecer revelaciones de cámara, memoria y Simón.
    expect([...reveals].some((item) => item.startsWith('camara-de-digitos:'))).toBe(true);
    expect([...reveals].some((item) => item.startsWith('memoria-gemela:'))).toBe(true);
    expect([...reveals].some((item) => item.startsWith('simon-numerico:'))).toBe(true);
  });
});

describe('Duelo Sinapsis · puntuación', () => {
  const round = { id: 1, answer: 2, timeLimitMs: 10_000 };

  it('da 100 puntos por acierto y hasta 50 de bonus por velocidad', () => {
    expect(scoreDuelAnswer(round, { option: 2, ms: 0 })).toEqual({
      option: 2,
      ms: 0,
      correct: true,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
      speedBonus: DUEL_SPEED_BONUS,
    });
    expect(scoreDuelAnswer(round, { option: 2, ms: 5000 })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS + 25,
      speedBonus: 25,
    });
    expect(scoreDuelAnswer(round, { option: 2, ms: 10_000 })).toMatchObject({
      correct: true,
      points: DUEL_BASE_POINTS,
      speedBonus: 0,
    });
    // El tiempo se acota al límite de la ronda.
    expect(scoreDuelAnswer(round, { option: 2, ms: 99_000 })).toMatchObject({
      ms: 10_000,
      points: DUEL_BASE_POINTS,
    });
    expect(scoreDuelAnswer(round, { option: 2, ms: -50 })).toMatchObject({
      ms: 0,
      points: DUEL_BASE_POINTS + DUEL_SPEED_BONUS,
    });
  });

  it('no da puntos por fallar, no responder o recibir una opción inválida', () => {
    expect(scoreDuelAnswer(round, { option: 1, ms: 1200 })).toEqual({
      option: 1,
      ms: 1200,
      correct: false,
      points: 0,
      speedBonus: 0,
    });
    expect(scoreDuelAnswer(round, { option: null, ms: 10_000 })).toEqual({
      option: null,
      ms: 10_000,
      correct: false,
      points: 0,
      speedBonus: 0,
    });
    expect(scoreDuelAnswer(round, null)).toMatchObject({ option: null, ms: 10_000, points: 0 });
    expect(scoreDuelAnswer(round, { option: 99, ms: 10 })).toMatchObject({ correct: false, points: 0 });
  });

  it('resuelve una ronda para ambos jugadores', () => {
    const result = resolveDuelRound(round, { option: 2, ms: 2500 }, { option: 0, ms: 800 });
    expect(result.roundId).toBe(1);
    expect(result.answer).toBe(2);
    expect(result.host).toMatchObject({ option: 2, correct: true, points: 138, speedBonus: 38 });
    expect(result.guest).toMatchObject({ option: 0, correct: false, points: 0 });
    expect(result.host.points).toBe(DUEL_BASE_POINTS + Math.round(DUEL_SPEED_BONUS * 0.75));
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
      rounds: DUEL_ROUNDS,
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
