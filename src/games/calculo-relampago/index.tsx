import { Calculator } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateCalculoQuestion, type CalculoConfig } from './logic';

const LEVELS: LevelDefinition<CalculoConfig>[] = [
  {
    id: 1,
    name: 'Calentamiento',
    difficulty: 'Fácil',
    summary: 'Sumas y restas hasta 20. Diez preguntas para entrar en calor.',
    config: {
      rounds: 10,
      timeLimitMs: 50_000,
      operations: ['sum', 'sub'],
      maxOperand: 20,
      maxFactor: 10,
    },
    targets: [250, 380, 500],
  },
  {
    id: 2,
    name: 'Tablas de multiplicar',
    difficulty: 'Fácil',
    summary: 'Suma, resta y multiplicación hasta la tabla del 10.',
    config: {
      rounds: 10,
      timeLimitMs: 55_000,
      operations: ['sum', 'sub', 'mul'],
      maxOperand: 30,
      maxFactor: 10,
    },
    targets: [330, 500, 650],
  },
  {
    id: 3,
    name: 'Mente ágil',
    difficulty: 'Medio',
    summary: 'Las cuatro operaciones, incluidas divisiones exactas. 12 preguntas.',
    config: {
      rounds: 12,
      timeLimitMs: 60_000,
      operations: ['sum', 'sub', 'mul', 'div'],
      maxOperand: 50,
      maxFactor: 12,
    },
    targets: [420, 620, 780],
  },
  {
    id: 4,
    name: 'Velocidad punta',
    difficulty: 'Difícil',
    summary: 'Números más grandes y tablas hasta el 15. 14 preguntas en 55 segundos.',
    config: {
      rounds: 14,
      timeLimitMs: 55_000,
      operations: ['sum', 'sub', 'mul', 'div'],
      maxOperand: 80,
      maxFactor: 15,
    },
    targets: [480, 700, 880],
  },
  {
    id: 5,
    name: 'Modo maestro',
    difficulty: 'Maestro',
    summary: 'Dos operaciones por pregunta y resultados negativos. 16 preguntas en 60 segundos.',
    config: {
      rounds: 16,
      timeLimitMs: 60_000,
      operations: ['sum', 'sub', 'mul', 'div', 'twoStepAdd', 'twoStepSub'],
      maxOperand: 40,
      maxFactor: 12,
      allowNegative: true,
    },
    targets: [560, 800, 1000],
  },
];

function CalculoGame({ level, api }: GameProps<CalculoConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<{ prompt: string }>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const question = generateCalculoQuestion(config);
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
          { label: 'Aciertos', value: `${correct}/${total}` },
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

      <div className={`quiz-card quiz-card--equation ${quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''}`}>
        <span className="quiz-eyebrow">Calcula el resultado</span>
        <div className="equation equation--xl" aria-label={`${quiz.round.data.prompt} igual a qué`}>
          <span>{quiz.round.data.prompt}</span>
          <span className="equation__eq">=</span>
          <span className="equation__unknown">?</span>
        </div>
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
        correctText={correctText}
      />
    </div>
  );
}

const calculoRelampago: GameDefinition<CalculoConfig> = {
  id: 'calculo-relampago',
  title: 'Cálculo Relámpago',
  tagline: 'Cuentas claras, mente rápida.',
  description:
    'Resuelve sumas, restas, multiplicaciones y divisiones antes de que se agote el tiempo. Cuanto más rápido aciertes, más puntos ganas.',
  category: 'matematicas',
  icon: Calculator,
  accent: '#5cd6ff',
  howTo: [
    'Resuelve la operación y elige una de las cuatro opciones.',
    'Acierto rápido = más puntos. Los fallos no restan, pero consumen tiempo.',
    'Termina todas las preguntas antes de que el cronómetro llegue a cero.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Las tablas de multiplicar hasta el 15 son tu mejor atajo en los niveles altos.',
  levels: LEVELS,
  Component: CalculoGame,
};

export default calculoRelampago;
