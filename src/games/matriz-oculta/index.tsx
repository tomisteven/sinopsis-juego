import type { CSSProperties } from 'react';
import { Table2 } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import { generateMatrizPuzzle, type MatrizConfig } from './logic';

interface MatrizData {
  size: number;
  cells: (number | null)[];
}

function MatrizGame({ level, api }: GameProps<MatrizConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<MatrizData>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const puzzle = generateMatrizPuzzle(config);
      return {
        data: { size: puzzle.size, cells: puzzle.cells },
        options: puzzle.options,
        answer: puzzle.answerIndex,
      };
    },
    basePoints: 55,
    speedBonus: 20,
    speedWindowMs: 5000,
    onFinish: ({ score, correct, total, elapsedMs }) => {
      api.finish({
        score,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsedMs,
        details: [
          { label: 'Matrices resueltas', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const { size, cells } = quiz.round.data;
  const correctText = quiz.round.options[quiz.round.answer];

  return (
    <div className="play-area quiz-game matriz-game">
      <QuizHud
        index={quiz.roundIndex}
        total={quiz.totalRounds}
        score={quiz.score}
        timeLeftMs={quiz.timeLeftMs}
        timeLimitMs={quiz.timeLimitMs}
      />

      <div
        className={`quiz-card matriz-card ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">Matriz oculta · ¿qué número falta?</span>
        <div
          className={`matriz-grid matriz-grid--size-${size}`}
          style={{ ['--n' as string]: size } as CSSProperties}
          role="img"
          aria-label={`Matriz de ${size} por ${size} con una casilla oculta`}
        >
          {cells.map((value, index) => (
            <span key={index} className={`matriz-cell ${value === null ? 'is-missing' : ''}`}>
              {value === null ? '?' : value}
            </span>
          ))}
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

const matrizOculta: GameDefinition<MatrizConfig> = {
  id: 'matriz-oculta',
  title: 'Matriz Oculta',
  tagline: 'Descubre el número que falta en la cuadrícula.',
  description:
    'Observa la matriz de números, deduce el patrón que siguen sus filas y columnas y elige la casilla que falta. Cada nivel trae más rondas y patrones nuevos.',
  category: 'logica',
  icon: Table2,
  accent: '#b39dff',
  howTo: [
    'Mira los números de la matriz y busca la relación entre filas y columnas.',
    'Deduce el valor de la casilla marcada con «?» y elige una de las cuatro opciones.',
    'Acierta rápido para sumar el bonus de velocidad y completa todas las rondas.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Prueba varias hipótesis: suma constante por fila, columnas que crecen, productos o una tabla de sumas.',
  levels: LEVELS,
  Component: MatrizGame,
};

export default matrizOculta;
