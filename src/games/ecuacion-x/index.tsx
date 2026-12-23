import { Variable } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateEcuacionQuestion, type EcuacionConfig } from './logic';

const LEVELS: LevelDefinition<EcuacionConfig>[] = [
  {
    id: 1,
    name: 'Primeros despejes',
    difficulty: 'Fácil',
    summary: 'Ecuaciones del tipo 4x = 28 y 3x + 5 = 20. Diez rondas.',
    config: {
      rounds: 10,
      timeLimitMs: 50_000,
      forms: ['mul', 'add'],
      maxCoeff: 6,
      maxX: 10,
    },
    targets: [250, 380, 500],
  },
  {
    id: 2,
    name: 'Sumar y restar',
    difficulty: 'Fácil',
    summary: 'Coeficientes más grandes y términos que se restan. Diez rondas.',
    config: {
      rounds: 10,
      timeLimitMs: 55_000,
      forms: ['add', 'sub'],
      maxCoeff: 9,
      maxX: 12,
    },
    targets: [330, 500, 650],
  },
  {
    id: 3,
    name: 'Paréntesis',
    difficulty: 'Medio',
    summary: 'Aparecen paréntesis y ecuaciones con x a ambos lados. 12 rondas.',
    config: {
      rounds: 12,
      timeLimitMs: 60_000,
      forms: ['add', 'sub', 'paren', 'both'],
      maxCoeff: 8,
      maxX: 12,
    },
    targets: [420, 620, 780],
  },
  {
    id: 4,
    name: 'Bajo cero',
    difficulty: 'Difícil',
    summary: 'Las soluciones pueden ser negativas. 14 ecuaciones en 55 segundos.',
    config: {
      rounds: 14,
      timeLimitMs: 55_000,
      forms: ['paren', 'both', 'sub', 'add'],
      maxCoeff: 12,
      maxX: 15,
      allowNegative: true,
    },
    targets: [480, 700, 880],
  },
  {
    id: 5,
    name: 'Álgebra total',
    difficulty: 'Maestro',
    summary: 'Solo paréntesis y x en ambos lados, con coeficientes hasta 15. 16 rondas.',
    config: {
      rounds: 16,
      timeLimitMs: 60_000,
      forms: ['both', 'paren'],
      maxCoeff: 15,
      maxX: 20,
      allowNegative: true,
    },
    targets: [560, 800, 1000],
  },
];

function EcuacionGame({ level, api }: GameProps<EcuacionConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<{ prompt: string }>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const question = generateEcuacionQuestion(config);
      return {
        data: { prompt: question.prompt },
        options: question.options,
        answer: question.answerIndex,
      };
    },
    basePoints: 55,
    speedBonus: 20,
    speedWindowMs: 4500,
    onFinish: ({ score, correct, total, elapsedMs }) => {
      api.finish({
        score,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsedMs,
        details: [
          { label: 'Ecuaciones resueltas', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const correctText = quiz.round.options[quiz.round.answer];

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
        className={`quiz-card quiz-card--equation ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">¿Cuánto vale x?</span>
        <div className="equation equation--algebra">{quiz.round.data.prompt}</div>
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
        correctText={`x = ${correctText}`}
      />
    </div>
  );
}

const ecuacionX: GameDefinition<EcuacionConfig> = {
  id: 'ecuacion-x',
  title: 'Ecuación X',
  tagline: 'Despeja la incógnita antes que nadie.',
  description:
    'Ecuaciones lineales de una sola incógnita: desde 3x = 12 hasta sistemas con x a ambos lados y soluciones negativas. Elige el valor correcto de x.',
  category: 'matematicas',
  icon: Variable,
  accent: '#45e0c1',
  howTo: [
    'Observa la ecuación y calcula mentalmente el valor de x.',
    'Elige una de las cuatro opciones. Si aciertas rápido, sumas un bonus de velocidad.',
    'Cada ecuación tiene una única solución entera; las rondas avanzan automáticamente.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Pasa los términos con x a un lado y los números al otro. Si el coeficiente es negativo, no olvides cambiar el signo al dividir.',
  levels: LEVELS,
  Component: EcuacionGame,
};

export default ecuacionX;
