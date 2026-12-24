import { LEVELS } from './levels';
import { ArrowDown, ArrowUp, GitCompareArrows } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateDuelQuestion, type DueloConfig, type ResolvedDuelRule } from './logic';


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
