import { LEVELS } from './levels';
import { Scale } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generateBalanzaPuzzle, type BalanzaConfig } from './logic';


interface BalanzaData {
  lines: string[];
  targetSymbol: string;
}

function BalanzaGame({ level, api }: GameProps<BalanzaConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<BalanzaData>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const puzzle = generateBalanzaPuzzle(config);
      return {
        data: { lines: puzzle.lines, targetSymbol: puzzle.targetSymbol },
        options: puzzle.options,
        answer: puzzle.answerIndex,
      };
    },
    basePoints: 55,
    speedBonus: 20,
    speedWindowMs: 5000,
    feedbackMs: 600,
    onFinish: ({ score, correct, total, elapsedMs }) => {
      api.finish({
        score,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsedMs,
        details: [
          { label: 'Sistemas resueltos', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const { lines, targetSymbol } = quiz.round.data;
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
        className={`quiz-card quiz-card--balance ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">Descifra el valor de cada símbolo</span>
        <div className="balance-lines" role="img" aria-label={`Pistas: ${lines.join('. ')}`}>
          {lines.map((line, index) => (
            <div key={index} className="balance-line">
              {line}
            </div>
          ))}
        </div>
        <div className="balance-question">
          <span className="balance-question__symbol" aria-hidden="true">
            {targetSymbol}
          </span>
          <span>
            ¿Cuánto vale <strong>{targetSymbol}</strong>?
          </span>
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

const balanzaOculta: GameDefinition<BalanzaConfig> = {
  id: 'balanza-oculta',
  title: 'Balanza Oculta',
  tagline: 'Cada símbolo esconde un número. Dedúcelo.',
  description:
    'Un conjunto de ecuaciones con símbolos en lugar de números. Combina las pistas, despeja incógnitas y descubre cuánto vale el símbolo señalado.',
  category: 'logica',
  icon: Scale,
  accent: '#8f9dff',
  howTo: [
    'Lee todas las pistas de la balanza: cada símbolo vale siempre lo mismo.',
    'Sustituye los valores que ya conozcas en las demás ecuaciones para deducir el que falta.',
    'Elige entre las cuatro opciones numéricas. Algunos acertijos tienen pistas de más, otros esconden sistemas completos.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Empieza siempre por la pista más sencilla. En un sistema de tres parejas, suma las tres ecuaciones y divide entre dos para conocer el valor total.',
  levels: LEVELS,
  Component: BalanzaGame,
};

export default balanzaOculta;
