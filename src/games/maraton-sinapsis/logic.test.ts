import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { hasExactSum } from '../suma-exacta/logic';
import { isSolved } from '../puzzle-deslizante/logic';
import { evaluateGuess } from '../codigo-secreto/logic';
import { moveFusion } from '../fusion-2048/logic';
import {
  MARATHON_MAX_TIER,
  SURVIVAL_GAME_IDS,
  SURVIVAL_GAME_META,
  SURVIVAL_NONOGRAMS,
  generateSurvivalChallenge,
  nextSurvivalGame,
  rewardForChallenge,
  startSurvivalRun,
  tierForCompleted,
  type CazaChallenge,
  type MarathonConfig,
  type QuizChallenge,
  type SurvivalChallenge,
} from './logic';

function cardsMatchingRule(challenge: CazaChallenge): number[] {
  const values = challenge.cards.map((card) => card.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  let matches: (card: { hole: number; value: number }) => boolean;
  const prompt = challenge.prompt;
  const exact = /^Toca el (\d+)$/.exec(prompt);
  const multiple = /^Toca el múltiplo de (\d+)$/.exec(prompt);
  if (exact) {
    const target = Number(exact[1]);
    matches = (card) => card.value === target;
  } else if (multiple) {
    const divisor = Number(multiple[1]);
    matches = (card) => card.value % divisor === 0;
  } else if (challenge.rule === 'max') {
    matches = (card) => card.value === max;
  } else if (challenge.rule === 'min') {
    matches = (card) => card.value === min;
  } else if (challenge.rule === 'onlyEven') {
    matches = (card) => card.value % 2 === 0;
  } else {
    matches = (card) => card.value % 2 === 1;
  }
  return challenge.cards.filter(matches).map((card) => card.hole);
}

function assertQuiz(challenge: QuizChallenge, label: string) {
  expect(challenge.options.length, `${label} opciones`).toBeGreaterThanOrEqual(2);
  expect(new Set(challenge.options).size, `${label} opciones únicas`).toBe(challenge.options.length);
  expect(challenge.answer, `${label} respuesta`).toBeGreaterThanOrEqual(0);
  expect(challenge.answer, `${label} respuesta`).toBeLessThan(challenge.options.length);
  expect([2, 3, 4], `${label} columnas`).toContain(challenge.optionColumns);

  const { display } = challenge;
  switch (display.type) {
    case 'equation':
      expect(display.text.length, `${label} ecuación`).toBeGreaterThan(2);
      expect(display.text, `${label} ecuación`).toContain('=');
      break;
    case 'sequence':
      expect(display.chips, `${label} secuencia`).toContain(null);
      break;
    case 'balance':
      expect(display.lines.length, `${label} balanza`).toBeGreaterThan(0);
      expect(display.targetSymbol.length, `${label} símbolo`).toBeGreaterThan(0);
      break;
    case 'sudoku': {
      expect(display.cells.length).toBe(display.size * display.size);
      expect(display.cells[display.missingIndex]).toBe(0);
      expect(Number(challenge.options[challenge.answer])).toBeGreaterThanOrEqual(1);
      expect(Number(challenge.options[challenge.answer])).toBeLessThanOrEqual(display.size);
      break;
    }
    case 'nonogram': {
      expect(display.cells.length).toBe(display.size * display.size);
      const hidden = display.cells
        .slice(display.hiddenRow * display.size, display.hiddenRow * display.size + display.size)
        .every((value) => value === -1);
      expect(hidden).toBe(true);
      expect(challenge.options[challenge.answer]).toMatch(/^[█·]+$/);
      expect(challenge.options[challenge.answer].length).toBe(display.size);
      const sourcePattern = SURVIVAL_NONOGRAMS[challenge.tier].pattern;
      expect(sourcePattern.length).toBe(display.size);
      const expectedRow = [...sourcePattern[display.hiddenRow]]
        .map((bit) => (bit === '1' ? '█' : '·'))
        .join('');
      expect(challenge.options[challenge.answer], `${label} fila oculta`).toBe(expectedRow);
      break;
    }
    case 'f2048': {
      expect(display.board.length).toBe(display.size * display.size);
      expect(display.board.some((value) => value > 0)).toBe(true);
      const size = display.size;
      // Izquierda/derecha (y arriba/abajo) siempre suman lo mismo; la pregunta compara ejes.
      const left = moveFusion(display.board, size, 'left').gained;
      const right = moveFusion(display.board, size, 'right').gained;
      const up = moveFusion(display.board, size, 'up').gained;
      const down = moveFusion(display.board, size, 'down').gained;
      expect(left, `${label} simetría horizontal`).toBe(right);
      expect(up, `${label} simetría vertical`).toBe(down);
      expect(Math.max(left, up), `${label} alguna fusión`).toBeGreaterThan(0);
      const expected = left > up ? 0 : up > left ? 1 : 2;
      expect(challenge.answer, `${label} dirección correcta`).toBe(expected);
      expect(challenge.options).toEqual([
        'Horizontal: ← o →',
        'Vertical: ↑ o ↓',
        'Las cuatro direcciones',
        'Ninguna suma puntos',
      ]);
      break;
    }
    case 'code-clues': {
      expect(display.rows.length).toBeGreaterThan(0);
      const answer = challenge.options[challenge.answer];
      const digits = answer.split(' ').map(Number);
      expect(digits.every((digit) => digit >= 1 && digit <= 9)).toBe(true);
      expect(new Set(digits).size).toBe(digits.length);
      for (const row of display.rows) {
        const evaluation = evaluateGuess(digits, row.guess);
        expect(evaluation.exact, `${label} pista exacta`).toBe(row.exact);
        expect(evaluation.misplaced, `${label} pista desubicada`).toBe(row.misplaced);
      }
      for (const [index, option] of challenge.options.entries()) {
        if (index === challenge.answer) continue;
        const other = option.split(' ').map(Number);
        const compatible = display.rows.every((row) => {
          const evaluation = evaluateGuess(other, row.guess);
          return evaluation.exact === row.exact && evaluation.misplaced === row.misplaced;
        });
        expect(compatible, `${label} distractor ${option} incompatible`).toBe(false);
      }
      break;
    }
    case 'none':
      break;
  }

  if (challenge.reveal) {
    switch (challenge.reveal.type) {
      case 'digits':
        expect(challenge.reveal.digits.length).toBeGreaterThanOrEqual(4);
        expect(challenge.reveal.showMs).toBeGreaterThan(0);
        expect(challenge.options[challenge.answer], `${label} dígitos correctos`).toBe(
          challenge.reveal.digits.join(''),
        );
        break;
      case 'cards':
        expect(challenge.reveal.cards.length).toBeGreaterThanOrEqual(4);
        expect(challenge.reveal.askIndex).toBeGreaterThanOrEqual(0);
        expect(challenge.reveal.askIndex).toBeLessThan(challenge.reveal.cards.length);
        expect(challenge.options[challenge.answer], `${label} símbolo correcto`).toBe(
          challenge.reveal.cards[challenge.reveal.askIndex].symbol,
        );
        break;
      case 'simon':
        expect(challenge.reveal.sequence.length).toBeGreaterThanOrEqual(3);
        expect(challenge.reveal.pads).toBeGreaterThanOrEqual(4);
        expect(challenge.options[challenge.answer], `${label} secuencia correcta`).toBe(
          challenge.reveal.sequence.map((pad) => pad + 1).join(' - '),
        );
        break;
    }
  }
}

function assertChallenge(challenge: SurvivalChallenge, label: string) {
  expect(challenge.gameId, label).toBeTruthy();
  expect(challenge.tier, label).toBeGreaterThanOrEqual(0);
  expect(challenge.tier, label).toBeLessThanOrEqual(MARATHON_MAX_TIER);
  expect(challenge.timeLimitMs, label).toBeGreaterThanOrEqual(challenge.kind === 'reflejo' ? 1400 : 2500);

  switch (challenge.kind) {
    case 'quiz':
      assertQuiz(challenge, label);
      break;
    case 'suma': {
      expect(challenge.tiles.length).toBe(challenge.gridSize * challenge.gridSize);
      expect(challenge.solutionIndices.length).toBeGreaterThan(0);
      const sum = challenge.solutionIndices.reduce((total, index) => total + challenge.tiles[index], 0);
      expect(sum, `${label} suma exacta`).toBe(challenge.target);
      expect(hasExactSum(challenge.tiles, challenge.target), `${label} suma exacta`).toBe(true);
      break;
    }
    case 'tabla': {
      const sorted = [...challenge.numbers].sort((a, b) => a - b);
      const expected = Array.from({ length: challenge.size * challenge.size }, (_, index) => index + 1);
      expect(sorted).toEqual(expected);
      break;
    }
    case 'caza': {
      expect(challenge.cards.length, `${label} cartas`).toBeGreaterThanOrEqual(3);
      const matches = cardsMatchingRule(challenge);
      expect(matches, `${label} objetivo único`).toEqual([challenge.targetHole]);
      expect(challenge.cards.some((card) => card.hole === challenge.targetHole)).toBe(true);
      break;
    }
    case 'reflejo': {
      expect(challenge.plan.waitMs).toBeGreaterThan(0);
      expect(challenge.maxReactionMs).toBeGreaterThan(0);
      if (challenge.plan.decoyAtMs !== null) {
        expect(challenge.plan.decoyAtMs).toBeGreaterThanOrEqual(0);
        expect(challenge.plan.decoyAtMs + challenge.plan.decoyMs).toBeLessThan(challenge.plan.waitMs);
      }
      break;
    }
    case 'deslizante': {
      expect(challenge.tiles.length).toBe(9);
      expect([...challenge.tiles].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      expect(isSolved(challenge.tiles), `${label} desordenado`).toBe(false);
      expect(challenge.maxMoves).toBeGreaterThanOrEqual(4);
      break;
    }
  }
}

describe('Maratón Sinapsis · lógica', () => {
  it('rota por los 17 juegos con metadatos completos', () => {
    expect(SURVIVAL_GAME_IDS).toHaveLength(17);
    expect(new Set(SURVIVAL_GAME_IDS).size).toBe(17);
    for (const id of SURVIVAL_GAME_IDS) {
      expect(SURVIVAL_GAME_META[id].title.length).toBeGreaterThan(3);
      expect(SURVIVAL_GAME_META[id].accent).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('genera retos válidos para los 17 juegos en los 30 niveles de dificultad', () => {
    let total = 0;
    for (const gameId of SURVIVAL_GAME_IDS) {
      for (let tier = 0; tier <= MARATHON_MAX_TIER; tier += 1) {
        for (let seed = 1; seed <= 6; seed += 1) {
          const rng = mulberry32(tier * 1000 + seed * 97 + gameId.length * 13);
          const ctx = { id: seed, tier, timeScale: 1, rng };
          const challenge = generateSurvivalChallenge(gameId, ctx);
          const label = `${gameId}·T${tier}·S${seed}`;
          expect(challenge.gameId, label).toBe(gameId);
          expect(challenge.id, label).toBe(ctx.id);
          expect(challenge.tier, label).toBe(tier);
          assertChallenge(challenge, label);
          total += 1;
        }
      }
    }
    expect(total).toBe(17 * 5 * 6);
  });

  it('es determinista con la misma semilla y acota el nivel', () => {
    const a = generateSurvivalChallenge('codigo-secreto', { id: 7, tier: 9, timeScale: 1, rng: mulberry32(99) });
    const b = generateSurvivalChallenge('codigo-secreto', { id: 7, tier: 9, timeScale: 1, rng: mulberry32(99) });
    expect(a).toEqual(b);
    expect(a.tier).toBe(MARATHON_MAX_TIER);
  });

  it('los nonogramas de supervivencia tienen solución única', () => {
    for (const item of SURVIVAL_NONOGRAMS) {
      expect(item.pattern).toHaveLength(item.size);
      expect(item.pattern.every((row) => row.length === item.size && /^[01]+$/.test(row))).toBe(true);
      expect(item.pattern.some((row) => row.includes('1'))).toBe(true);
      expect(item.pattern.some((row) => row.includes('0'))).toBe(true);
    }
  });

  it('el nivel sube cada 4 aciertos y se limita a Maestro', () => {
    expect(tierForCompleted(0, 0)).toBe(0);
    expect(tierForCompleted(3, 0)).toBe(0);
    expect(tierForCompleted(4, 0)).toBe(1);
    expect(tierForCompleted(8, 0)).toBe(2);
    expect(tierForCompleted(4, 2)).toBe(3);
    expect(tierForCompleted(999, 0)).toBe(MARATHON_MAX_TIER);
    expect(tierForCompleted(1, 4)).toBe(4);
  });

  it('la recompensa crece con la dificultad y la velocidad', () => {
    const base = { tier: 0, timeLimitMs: 10000 };
    expect(rewardForChallenge(base, { timeLeftMs: 0 })).toBe(60);
    expect(rewardForChallenge(base, { timeLeftMs: 10000 })).toBe(95);
    expect(rewardForChallenge({ tier: 4, timeLimitMs: 10000 }, { timeLeftMs: 10000 })).toBe(155);
    expect(rewardForChallenge(base, { timeLeftMs: 5000 })).toBe(78);
    expect(rewardForChallenge(base, { timeLeftMs: 99999 })).toBe(95);
    expect(rewardForChallenge(base, { timeLeftMs: 0, speedRatio: 1 })).toBe(95);
    expect(rewardForChallenge(base, { timeLeftMs: 99999, speedRatio: -3 })).toBe(60);
  });

  it('la bolsa recorre los 17 juegos sin repetir y evita repetir al reiniciar', () => {
    const config: MarathonConfig = { startTier: 1, timeScale: 1 };
    const rng = mulberry32(2026);
    const start = startSurvivalRun(config, rng);
    expect(start.challenge.gameId).toBe(start.lastGame);
    expect(start.remaining).toHaveLength(16);
    expect(start.nextId).toBe(2);

    const seen = [start.lastGame];
    let { remaining, lastGame } = start;
    for (let index = 0; index < 16; index += 1) {
      const next = nextSurvivalGame(remaining, lastGame, rng);
      expect(next.remaining).toHaveLength(15 - index);
      expect(next.gameId).not.toBe(lastGame);
      expect(seen).not.toContain(next.gameId);
      seen.push(next.gameId);
      remaining = next.remaining;
      lastGame = next.gameId;
    }
    expect(new Set(seen).size).toBe(17);
    expect(remaining).toHaveLength(0);

    const reset = nextSurvivalGame(remaining, lastGame, rng);
    expect(reset.remaining).toHaveLength(16);
    expect(reset.gameId).not.toBe(lastGame);
    expect(reset.remaining).not.toContain(reset.gameId);
    expect(new Set([lastGame, reset.gameId, ...reset.remaining]).size).toBe(17);
    expect(new Set([reset.gameId, ...reset.remaining]).size).toBe(17);
  });

  it('los retos iniciales respetan la dificultad y el tiempo configurados', () => {
    const config: MarathonConfig = { startTier: 2, timeScale: 1.5 };
    const start = startSurvivalRun(config, mulberry32(5));
    expect(start.challenge.tier).toBe(2);
    expect(start.challenge.id).toBe(1);
    expect(SURVIVAL_GAME_IDS).toContain(start.challenge.gameId);
    expect(start.remaining).toHaveLength(16);
    expect(start.remaining).not.toContain(start.challenge.gameId);

    const rapido = generateSurvivalChallenge('calculo-relampago', {
      id: 1,
      tier: 0,
      timeScale: 1,
      rng: mulberry32(11),
    });
    const lento = generateSurvivalChallenge('calculo-relampago', {
      id: 1,
      tier: 0,
      timeScale: 1.5,
      rng: mulberry32(11),
    });
    expect(lento.timeLimitMs).toBe(Math.round(rapido.timeLimitMs * 1.5));
  });
});
