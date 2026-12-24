import { Percent } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import { generatePorcentajeQuestion, type PorcentajeConfig } from './logic';

function PorcentajeGame({ level, api }: GameProps<PorcentajeConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<{ prompt: string }>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const question = generatePorcentajeQuestion(config);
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
          { label: 'Porcentajes resueltos', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const correctText = quiz.round.options[quiz.round.answer];

  return (
    <div className="play-area quiz-game porcentaje-game">
      <QuizHud
        index={quiz.roundIndex}
        total={quiz.totalRounds}
        score={quiz.score}
        timeLeftMs={quiz.timeLeftMs}
        timeLimitMs={quiz.timeLimitMs}
      />

      <div
        className={`quiz-card porcentaje-card ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">Porcentaje exacto</span>
        <p className="porcentaje-prompt">{quiz.round.data.prompt}</p>
      </div>

      <QuizOptions
        options={quiz.round.options}
        selected={quiz.selected}
        answer={quiz.round.answer}
        onSelect={quiz.answer}
        columns={2}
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

const porcentajeExacto: GameDefinition<PorcentajeConfig> = {
  id: 'porcentaje-exacto',
  title: 'Porcentaje Exacto',
  tagline: 'Descuentos, aumentos y porcentajes a toda velocidad.',
  description:
    'Calcula porcentajes, descuentos y aumentos antes de que se acabe el tiempo. Niveles cada vez más largos con números más grandes y preguntas inversas.',
  category: 'matematicas',
  icon: Percent,
  accent: '#ffb23f',
  howTo: [
    'Lee la situación y calcula el porcentaje o el precio final.',
    'Elige una de las cuatro opciones: las respuestas rápidas suman más puntos.',
    'Completa todas las rondas antes de que el cronómetro llegue a cero.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'El 10 % es dividir por 10 y el 50 % es la mitad; desde ahí puedes calcular casi cualquier porcentaje.',
  levels: LEVELS,
  Component: PorcentajeGame,
};

export default porcentajeExacto;
