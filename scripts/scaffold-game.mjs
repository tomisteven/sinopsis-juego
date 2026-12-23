#!/usr/bin/env node
/**
 * Crea un minijuego nuevo funcional y con tests.
 *
 * Uso:
 *   npm run new:game -- mi-juego "Mi Juegazo" logica
 *
 * Al crear `src/games/mi-juego/index.tsx`, el registro lo descubre solo:
 * aparece en el catálogo, rankings, reto diario y estadísticas sin tocar
 * ningún otro archivo.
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

const component = `import { Sparkles } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateStarterQuestion, type StarterConfig } from './logic';

/**
 * Cada nivel es un objeto de datos: añade, quita o edita niveles aquí.
 * \`targets\` son los umbrales [1★, 2★, 3★] y deben ser crecientes.
 */
const LEVELS: LevelDefinition<StarterConfig>[] = [
  {
    id: 1,
    name: 'Primer paso',
    difficulty: 'Fácil',
    summary: 'Cinco preguntas sencillas para empezar.',
    config: { rounds: 5, timeLimitMs: 30_000, maxValue: 10 },
    targets: [180, 260, 330],
  },
  {
    id: 2,
    name: 'Calentando',
    difficulty: 'Fácil',
    summary: 'Seis preguntas y números un poco más grandes.',
    config: { rounds: 6, timeLimitMs: 34_000, maxValue: 15 },
    targets: [220, 310, 400],
  },
  {
    id: 3,
    name: 'Buen ritmo',
    difficulty: 'Medio',
    summary: 'Ocho preguntas con menos tiempo por pregunta.',
    config: { rounds: 8, timeLimitMs: 36_000, maxValue: 25 },
    targets: [290, 410, 520],
  },
  {
    id: 4,
    name: 'Contrarreloj',
    difficulty: 'Difícil',
    summary: 'Diez preguntas y números hasta 40.',
    config: { rounds: 10, timeLimitMs: 40_000, maxValue: 40 },
    targets: [360, 520, 660],
  },
  {
    id: 5,
    name: 'Maestría',
    difficulty: 'Maestro',
    summary: 'Doce preguntas, números grandes y solo 42 segundos.',
    config: { rounds: 12, timeLimitMs: 42_000, maxValue: 60 },
    targets: [430, 620, 790],
  },
];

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
});
`;

writeFileSync(join(gameDir, 'logic.ts'), logic, 'utf8');
writeFileSync(join(gameDir, 'logic.test.ts'), test, 'utf8');
writeFileSync(join(gameDir, 'index.tsx'), component, 'utf8');

console.log(`\n✔ Juego creado en src/games/${slug}/`);
console.log('  ├─ index.tsx    (definición, niveles y componente)');
console.log('  ├─ logic.ts     (lógica pura, fácil de testear)');
console.log('  └─ logic.test.ts');
console.log('\nSiguientes pasos:');
console.log('  1. Edita los niveles y la lógica en src/games/' + slug + '/.');
console.log('  2. Ejecuta npm test y npm run dev.');
console.log('  3. El catálogo, rankings, reto diario y estadísticas lo detectan automáticamente.');
console.log('  4. Documentación completa en docs/ADDING_GAMES.md.\n');
