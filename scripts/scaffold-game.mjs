#!/usr/bin/env node
/**
 * Crea un minijuego nuevo funcional, con 30 niveles y tests.
 *
 * Uso:
 *   npm run new:game -- mi-juego "Mi Juegazo" logica
 *
 * Al crear `src/games/mi-juego/index.tsx`, el registro lo descubre solo:
 * aparece en el catálogo, rankings, reto diario y estadísticas sin tocar
 * ningún otro archivo. La pantalla completa la aporta GamePage.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const CATEGORIES = new Set(['matematicas', 'logica', 'memoria', 'destreza']);
const [, , rawSlug, rawTitle, rawCategory = 'logica'] = process.argv;

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  console.error('Uso: npm run new:game -- <slug> "<Título>" [matematicas|logica|memoria|destreza]\n');
  process.exit(1);
}

if (!rawSlug) fail('Falta el slug del juego (kebab-case, por ejemplo: mi-juego).');
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)) {
  fail('El slug debe estar en kebab-case: minúsculas, números y guiones (ej.: calculo-mental).');
}
if (!CATEGORIES.has(rawCategory)) {
  fail(`Categoría no válida: "${rawCategory}". Usa: ${[...CATEGORIES].join(', ')}.`);
}

const slug = rawSlug;
const title = (rawTitle || slug.replace(/-/g, ' ')).replace(/\s+/g, ' ').trim();
if (title.length < 3) fail('El título debe tener al menos 3 caracteres.');
if (title.includes("'") || title.includes('\\')) {
  fail('El título no puede contener comillas simples ni barras invertidas.');
}

const root = resolve(process.cwd());
const gameDir = join(root, 'src', 'games', slug);
if (existsSync(gameDir)) {
  fail(`Ya existe la carpeta src/games/${slug}. Elige otro slug.`);
}

mkdirSync(gameDir, { recursive: true });

const logic = `import type { Rng } from '../../lib/random';
import { buildDistractors, buildOptions, randInt } from '../../lib/random';

export interface StarterConfig {
  rounds: number;
  timeLimitMs: number;
  maxValue: number;
}

export interface StarterQuestion {
  prompt: string;
  answer: number;
  options: string[];
  answerIndex: number;
}

/** Genera una pregunta de ejemplo: "El doble de N". Cámbiala por tu mecánica. */
export function generateStarterQuestion(
  config: StarterConfig,
  rng: Rng = Math.random,
): StarterQuestion {
  const number = randInt(rng, 2, config.maxValue);
  const answer = number * 2;
  const distractors = buildDistractors(
    rng,
    answer,
    [answer + 2, answer - 2, number, answer + 1, answer - 1],
    { min: 0, max: config.maxValue * 3 },
  );
  const { options, answerIndex } = buildOptions(rng, answer, distractors);
  return { prompt: \`El doble de \${number}\`, answer, options, answerIndex };
}
`;

const levels = `import type { LevelDefinition } from '../../types/game';
import { LEVEL_COUNT, lerpInt, makeLevel, progressForLevel, tieredTargets } from '../levelHelpers';
import type { StarterConfig } from './logic';

const NAMES = [
  'Primer paso',
  'Calentando',
  'Buen ritmo',
  'Números grandes',
  'Contrarreloj',
  'Mente maestra',
];

/**
 * Todos los juegos del catálogo tienen 30 niveles con 10 partidas cada uno (300 partidas).
 * Ajusta la progresión dentro de \`buildLevels\` y la lógica en \`logic.ts\`.
 */
function buildLevels(): LevelDefinition<StarterConfig>[] {
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const id = index + 1;
    const t = progressForLevel(id);
    const rounds = lerpInt(5, 16, t);
    const timeLimitMs = lerpInt(30, 80, t) * 1000;
    const maxValue = lerpInt(10, 80, t);
    const config: StarterConfig = { rounds, timeLimitMs, maxValue };
    const summary = \`\${rounds} preguntas con números hasta \${maxValue}. \${Math.round(
      timeLimitMs / 1000,
    )} segundos.\`;
    return makeLevel(id, NAMES, config, summary, tieredTargets(id, [360, 520, 700]));
  });
}

export const LEVELS = buildLevels();
`;

const component = `import { Sparkles } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import { generateStarterQuestion, type StarterConfig } from './logic';

function StarterGame({ level, api }: GameProps<StarterConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<{ prompt: string }>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const question = generateStarterQuestion(config);
      return {
        data: { prompt: question.prompt },
        options: question.options,
        answer: question.answerIndex,
      };
    },
    basePoints: 55,
    speedBonus: 20,
    speedWindowMs: 4000,
    onFinish: ({ score, correct, total, elapsedMs }) => {
      api.finish({
        score,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsedMs,
        details: [
          { label: 'Aciertos', value: \`\${correct}/\${total}\` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  return (
    <div className="play-area quiz-game">
      <QuizHud
        index={quiz.roundIndex}
        total={quiz.totalRounds}
        score={quiz.score}
        timeLeftMs={quiz.timeLeftMs}
        timeLimitMs={quiz.timeLimitMs}
      />
      <div
        className={\`quiz-card \${quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''}\`}
      >
        <span className="quiz-eyebrow">¿Cuánto es?</span>
        <div className="equation equation--xl">{quiz.round.data.prompt}</div>
      </div>
      <QuizOptions
        options={quiz.round.options}
        selected={quiz.selected}
        answer={quiz.round.answer}
        onSelect={quiz.answer}
        columns={4}
        size="lg"
      />
      <QuizFeedback
        selected={quiz.selected}
        isCorrect={quiz.isCorrect}
        lastGain={quiz.lastGain}
        correctText={quiz.round.options[quiz.round.answer]}
      />
    </div>
  );
}

const starterGame: GameDefinition<StarterConfig> = {
  id: '${slug}',
  title: '${title}',
  tagline: 'Describe tu juego en una frase corta y potente.',
  description:
    'Explica en dos o tres líneas qué hace especial a este minijuego. Este texto aparece en la tarjeta del catálogo.',
  category: '${rawCategory}',
  icon: Sparkles,
  accent: '#7dd3fc',
  howTo: [
    'Explica el objetivo de cada ronda en una frase clara.',
    'Resume la regla de puntuación o de tiempo.',
    'Indica cómo se termina la partida y qué premia el ranking.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Comparte un consejo útil y concreto para mejorar la puntuación.',
  levels: LEVELS,
  Component: StarterGame,
};

export default starterGame;
`;

const test = `import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import { generateStarterQuestion, type StarterConfig } from './logic';

const config: StarterConfig = { rounds: 5, timeLimitMs: 30_000, maxValue: 20 };

describe('${title}', () => {
  it('genera preguntas con cuatro opciones únicas y la respuesta correcta incluida', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const question = generateStarterQuestion(config, mulberry32(seed));
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(question.options[question.answerIndex]).toBe(String(question.answer));
      expect(question.answer).toBeGreaterThan(0);
      expect(question.prompt).toContain('El doble de');
    }
  });

  it('tiene 300 partidas (30 niveles × 10) con dificultad y umbrales crecientes', () => {
    expect(LEVELS).toHaveLength(300);
    for (const level of LEVELS) {
      const [one, two, three] = level.targets;
      expect(one).toBeLessThan(two);
      expect(two).toBeLessThan(three);
      expect(three).toBeLessThanOrEqual(1000);
    }
  });
});
`;

writeFileSync(join(gameDir, 'logic.ts'), logic, 'utf8');
writeFileSync(join(gameDir, 'levels.ts'), levels, 'utf8');
writeFileSync(join(gameDir, 'logic.test.ts'), test, 'utf8');
writeFileSync(join(gameDir, 'index.tsx'), component, 'utf8');

console.log(`\n✔ Juego creado en src/games/${slug}/`);
console.log('  ├─ index.tsx    (definición y componente)');
console.log('  ├─ levels.ts    (300 partidas: 30 niveles × 10, generadas con levelHelpers)');
console.log('  ├─ logic.ts     (lógica pura, fácil de testear)');
console.log('  └─ logic.test.ts');
console.log('\nSiguientes pasos:');
console.log('  1. Edita los niveles en levels.ts y la lógica en logic.ts.');
console.log('  2. Ejecuta npm test y npm run dev.');
console.log('  3. El catálogo, rankings, reto diario y pantalla completa lo detectan automáticamente.');
console.log('  4. Documentación completa en docs/ADDING_GAMES.md.\n');
