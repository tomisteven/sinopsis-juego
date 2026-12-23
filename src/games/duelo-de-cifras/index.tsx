import { ArrowDown, ArrowUp, GitCompareArrows } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateDuelQuestion, type DueloConfig, type ResolvedDuelRule } from './logic';

const LEVELS: LevelDefinition<DueloConfig>[] = [
  {
    id: 1,
    name: 'Duelo sencillo',
    difficulty: 'Fácil',
    summary: 'Dos números entre 1 y 20 y una pregunta: ¿cuál es el mayor? Diez rondas.',
    config: {
      rounds: 10,
      timeLimitMs: 38_000,
      rule: 'greater',
      count: 2,
      kind: 'integer',
      includeNegatives: false,
      maxInt: 20,
    },
    targets: [290, 450, 600],
  },
  {
    id: 2,
    name: 'Mayor o menor',
    difficulty: 'Fácil',
    summary: 'Ahora la pregunta cambia en cada ronda y los números llegan hasta 99. 12 rondas.',
    config: {
      rounds: 12,
      timeLimitMs: 42_000,
      rule: 'mixed',
      count: 2,
      kind: 'integer',
      includeNegatives: false,
      maxInt: 99,
    },
    targets: [350, 540, 710],
  },
  {
    id: 3,
    name: 'Bajo cero',
    difficulty: 'Medio',
    summary: 'Aparecen números negativos. Recuerda: −12 es menor que −3. Doce rondas.',
    config: {
      rounds: 12,
      timeLimitMs: 42_000,
      rule: 'mixed',
      count: 2,
      kind: 'integer',
      includeNegatives: true,
      maxInt: 99,
    },
    targets: [360, 550, 730],
  },
  {
    id: 4,
    name: 'Primeros decimales',
    difficulty: 'Medio',
    summary: 'Compara números con una cifra decimal: 3,8 frente a 3,75. 14 rondas en 45 segundos.',
    config: {
      rounds: 14,
      timeLimitMs: 45_000,
      rule: 'mixed',
      count: 2,
      kind: 'decimal1',
      includeNegatives: false,
      maxInt: 9,
    },
    targets: [400, 610, 820],
  },
  {
    id: 5,
    name: 'Centésimas',
    difficulty: 'Medio',
    summary: 'Dos cifras decimales y números muy parecidos. Fíjate en cada dígito.',
    config: {
      rounds: 14,
      timeLimitMs: 45_000,
      rule: 'mixed',
      count: 2,
      kind: 'decimal2',
      includeNegatives: false,
      maxInt: 9,
    },
    targets: [410, 630, 840],
  },
  {
    id: 6,
    name: 'Tres pretendientes',
    difficulty: 'Difícil',
    summary: 'Tres números por ronda: encuentra el mayor o el menor entre los tres. 14 rondas.',
    config: {
      rounds: 14,
      timeLimitMs: 48_000,
      rule: 'mixed',
      count: 3,
      kind: 'integer',
      includeNegatives: false,
      maxInt: 99,
    },
    targets: [420, 640, 860],
  },
  {
    id: 7,
    name: 'Grandes cifras',
    difficulty: 'Difícil',
    summary: 'Números de cuatro y cinco cifras con separador de millares. Mira bien los primeros dígitos.',
    config: {
      rounds: 14,
      timeLimitMs: 48_000,
      rule: 'mixed',
      count: 3,
      kind: 'big',
      includeNegatives: false,
      maxInt: 99,
    },
    targets: [430, 660, 880],
  },
  {
    id: 8,
    name: 'Decimales negativos',
    difficulty: 'Difícil',
    summary: 'Tres números con un decimal… y algunos en negativo. 14 rondas en 48 segundos.',
    config: {
      rounds: 14,
      timeLimitMs: 48_000,
      rule: 'mixed',
      count: 3,
      kind: 'decimal1',
      includeNegatives: true,
      maxInt: 20,
    },
    targets: [440, 670, 900],
  },
  {
    id: 9,
    name: 'Precisión extrema',
    difficulty: 'Experto',
    summary: 'Tres números con dos decimales y signos negativos. 15 rondas en 50 segundos.',
    config: {
      rounds: 15,
      timeLimitMs: 50_000,
      rule: 'mixed',
      count: 3,
      kind: 'decimal2',
      includeNegatives: true,
      maxInt: 12,
    },
    targets: [460, 710, 950],
  },
  {
    id: 10,
    name: 'Duelo maestro',
    difficulty: 'Maestro',
    summary: 'Mezcla total: enteros, decimales, cifras gigantes y negativos. 16 rondas en 55 segundos.',
    config: {
      rounds: 16,
      timeLimitMs: 55_000,
      rule: 'mixed',
      count: 3,
      kind: 'mixed',
      includeNegatives: true,
      maxInt: 50,
    },
    targets: [500, 760, 980],
  },
];

interface DueloData {
  prompt: string;
  rule: ResolvedDuelRule;
}

function DueloGame({ level, api }: GameProps<DueloConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<DueloData>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const question = generateDuelQuestion(config);
      return {
        data: { prompt: question.prompt, rule: question.rule },
        options: question.options,
        answer: question.answerIndex,
      };
    },
    basePoints: 55,
    speedBonus: 20,
    speedWindowMs: 3800,
    onFinish: ({ score, correct, total, elapsedMs }) => {
      api.finish({
        score,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsedMs,
        details: [
          { label: 'Aciertos', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const { prompt, rule } = quiz.round.data;
  const correctText = quiz.round.options[quiz.round.answer];

  return (
    <div className="play-area quiz-game duelo-game">
      <QuizHud
        index={quiz.roundIndex}
        total={quiz.totalRounds}
        score={quiz.score}
        timeLeftMs={quiz.timeLeftMs}
        timeLimitMs={quiz.timeLimitMs}
      />

      <div
        className={`quiz-card quiz-card--duelo ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">
          {config.count === 2 ? 'Dos números, una decisión' : 'Tres números, una decisión'}
        </span>
        <div className={`duelo-question duelo-question--${rule}`}>
          <span className="duelo-question__icon" aria-hidden="true">
            {rule === 'greater' ? <ArrowUp size={26} strokeWidth={2.6} /> : <ArrowDown size={26} strokeWidth={2.6} />}
          </span>
          <strong>{prompt}</strong>
        </div>
        <p className="duelo-hint">
          {rule === 'greater'
            ? 'Toca el número con mayor valor.'
            : 'Toca el número con menor valor.'}
        </p>
      </div>

      <QuizOptions
        options={quiz.round.options}
        selected={quiz.selected}
        answer={quiz.round.answer}
        onSelect={quiz.answer}
        columns={config.count}
        size="lg"
        variant="duel"
        label="Números disponibles"
      />
      <QuizFeedback
        selected={quiz.selected}
        isCorrect={quiz.isCorrect}
        lastGain={quiz.lastGain}
        correctText={correctText}
        idleText={`Elige una respuesta · teclas 1–${config.count}`}
      />
    </div>
  );
}

const dueloDeCifras: GameDefinition<DueloConfig> = {
  id: 'duelo-de-cifras',
  title: 'Duelo de Cifras',
  tagline: 'Dos o tres números frente a frente. ¿Cuál es mayor? ¿Y el menor?',
  description:
    'Pon a prueba tu sentido numérico: compara enteros, decimales, negativos y cifras gigantes para encontrar el mayor o el menor antes de que se agote el tiempo. Diez niveles con dos y tres números, reglas que cambian y velocidad creciente.',
  category: 'numeros',
  icon: GitCompareArrows,
  accent: '#ff7a8a',
  howTo: [
    'Lee la pregunta de la tarjeta central: puede pedir el número mayor o el menor, y la regla cambia entre rondas.',
    'Elige entre los dos o tres números que aparecen debajo. Los números usan el formato español: punto para los millares y coma para los decimales.',
    'Acierta rápido para sumar el bonus de velocidad. Si el tiempo llega a cero o terminas todas las rondas, la partida acaba.',
  ],
  controls: ['Toca el número correcto', 'Teclas 1–3 o A–C'],
  tip: 'Con decimales, compara primero la parte entera y luego los decimales rellenando con ceros mentalmente (3,8 = 3,80). Con negativos, cuanto mayor es la cifra sin signo, menor es el número (−12 < −3).',
  levels: LEVELS,
  Component: DueloGame,
};

export default dueloDeCifras;
