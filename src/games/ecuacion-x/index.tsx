import { LEVELS } from './levels';
import { Variable } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateEcuacionQuestion, type EcuacionConfig } from './logic';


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
