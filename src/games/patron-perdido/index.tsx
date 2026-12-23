import { Puzzle } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { useSpeedQuiz } from '../../hooks/useSpeedQuiz';
import { QuizFeedback, QuizHud, QuizOptions } from '../../components/quiz/QuizUI';
import { formatSeconds } from '../../lib/format';
import { generatePatronPuzzle, type PatronConfig } from './logic';

const LEVELS: LevelDefinition<PatronConfig>[] = [
  {
    id: 1,
    name: 'Ritmo constante',
    difficulty: 'Fácil',
    summary: 'Progresiones aritméticas y geométricas sencillas. Ocho secuencias.',
    config: {
      rounds: 8,
      timeLimitMs: 50_000,
      types: ['arithmetic', 'geometric'],
      maxStep: 8,
    },
    targets: [250, 380, 500],
  },
  {
    id: 2,
    name: 'Saltos raros',
    difficulty: 'Fácil',
    summary: 'Se suman patrones que alternan suma y multiplicación. Diez rondas.',
    config: {
      rounds: 10,
      timeLimitMs: 55_000,
      types: ['arithmetic', 'geometric', 'alternating'],
      maxStep: 9,
    },
    targets: [330, 500, 650],
  },
  {
    id: 3,
    name: 'Cuadrados y sumas',
    difficulty: 'Medio',
    summary: 'Números al cuadrado y sucesiones tipo Fibonacci. 12 secuencias.',
    config: {
      rounds: 12,
      timeLimitMs: 60_000,
      types: ['arithmetic', 'geometric', 'alternating', 'squares', 'fibonacci'],
      maxStep: 10,
    },
    targets: [420, 620, 780],
  },
  {
    id: 4,
    name: 'Doble ritmo',
    difficulty: 'Difícil',
    summary: 'Dos secuencias entrelazadas y patrones cuadráticos. 14 rondas en 55 segundos.',
    config: {
      rounds: 14,
      timeLimitMs: 55_000,
      types: ['squares', 'fibonacci', 'interleaved', 'quadratic', 'alternating'],
      maxStep: 10,
    },
    targets: [480, 700, 880],
  },
  {
    id: 5,
    name: 'Caos ordenado',
    difficulty: 'Maestro',
    summary: 'Todos los patrones mezclados sin piedad. 16 secuencias en 60 segundos.',
    config: {
      rounds: 16,
      timeLimitMs: 60_000,
      types: ['arithmetic', 'geometric', 'alternating', 'squares', 'fibonacci', 'interleaved', 'quadratic'],
      maxStep: 12,
    },
    targets: [560, 800, 1000],
  },
];

interface PatronData {
  sequence: (number | null)[];
  missingIndex: number;
}

function PatronGame({ level, api }: GameProps<PatronConfig>) {
  const config = level.config;
  const quiz = useSpeedQuiz<PatronData>({
    rounds: config.rounds,
    timeLimitMs: config.timeLimitMs,
    makeRound: () => {
      const puzzle = generatePatronPuzzle(config);
      return {
        data: { sequence: puzzle.sequence, missingIndex: puzzle.missingIndex },
        options: puzzle.options,
        answer: puzzle.answerIndex,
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
          { label: 'Patrones resueltos', value: `${correct}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsedMs) },
        ],
      });
    },
  });

  const { sequence, missingIndex } = quiz.round.data;
  const correctText = quiz.round.options[quiz.round.answer];
  const ariaSequence = sequence
    .map((value, index) => (index === missingIndex ? 'interrogación' : value))
    .join(', ');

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
        className={`quiz-card quiz-card--sequence ${
          quiz.selected !== null ? (quiz.isCorrect ? 'is-correct' : 'is-wrong') : ''
        }`}
      >
        <span className="quiz-eyebrow">¿Qué número continúa la secuencia?</span>
        <div className="sequence-row" role="img" aria-label={`Secuencia: ${ariaSequence}`}>
          {sequence.map((value, index) => (
            <div
              key={index}
              className={`sequence-chip ${value === null ? 'sequence-chip--missing' : ''}`}
              aria-hidden="true"
            >
              {value === null ? '?' : value}
            </div>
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

const patronPerdido: GameDefinition<PatronConfig> = {
  id: 'patron-perdido',
  title: 'Patrón Perdido',
  tagline: 'Descubre la regla oculta tras los números.',
  description:
    'Una secuencia, un número que falta y cuatro opciones. Encuentra la lógica que conecta las cifras: sumas constantes, multiplicaciones, cuadrados, Fibonacci y hasta dos ritmos entrelazados.',
  category: 'logica',
  icon: Puzzle,
  accent: '#b39dff',
  howTo: [
    'Observa todos los números de la secuencia y busca la regla que los genera.',
    'Deduce qué número ocupa la casilla marcada con «?» y elige una opción.',
    'Cada patrón tiene una única respuesta correcta; las secuencias se complican en los niveles altos.',
  ],
  controls: ['Toca la respuesta', 'Teclas 1–4 o A–D'],
  tip: 'Si los saltos no son constantes, prueba a mirar las diferencias entre términos consecutivos o a separar las posiciones pares e impares.',
  levels: LEVELS,
  Component: PatronGame,
};

export default patronPerdido;
