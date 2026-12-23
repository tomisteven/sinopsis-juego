import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Eye, Hand, Repeat, X } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatNumber } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  appendSimonStep,
  createSimonSequence,
  roundPoints,
  type SimonConfig,
} from './logic';

const LEVELS: LevelDefinition<SimonConfig>[] = [
  {
    id: 1,
    name: 'Cuatro luces',
    difficulty: 'Fácil',
    summary: '4 paneles, secuencias de 3 a 7 pasos y un ritmo tranquilo. Cinco rondas.',
    config: { pads: 4, startLength: 3, rounds: 5, flashMs: 520, gapMs: 260 },
    targets: [250, 450, 620],
  },
  {
    id: 2,
    name: 'Más rápido',
    difficulty: 'Fácil',
    summary: 'Empiezas con 4 pasos y los destellos son más breves. Cinco rondas.',
    config: { pads: 4, startLength: 4, rounds: 5, flashMs: 430, gapMs: 200 },
    targets: [280, 480, 650],
  },
  {
    id: 3,
    name: 'Seis paneles',
    difficulty: 'Medio',
    summary: 'El tablero crece a 6 paneles. Secuencias de 3 a 7 pasos a ritmo medio.',
    config: { pads: 6, startLength: 3, rounds: 5, flashMs: 480, gapMs: 230 },
    targets: [260, 460, 640],
  },
  {
    id: 4,
    name: 'Ritmo exigente',
    difficulty: 'Difícil',
    summary: '6 paneles, secuencias de 4 a 8 pasos y destellos de menos de medio segundo.',
    config: { pads: 6, startLength: 4, rounds: 5, flashMs: 390, gapMs: 170 },
    targets: [300, 500, 660],
  },
  {
    id: 5,
    name: 'Sinapsis total',
    difficulty: 'Maestro',
    summary: '6 paneles, seis rondas (hasta 9 pasos) y un ritmo endiablado de 330 ms.',
    config: { pads: 6, startLength: 4, rounds: 6, flashMs: 330, gapMs: 140 },
    targets: [350, 580, 800],
  },
];

const PAD_COLORS = [
  { base: '#ff6b7a', glow: '#ff6b7a' },
  { base: '#4cc9ff', glow: '#4cc9ff' },
  { base: '#ffc24b', glow: '#ffc24b' },
  { base: '#a991ff', glow: '#a991ff' },
  { base: '#53e0a8', glow: '#53e0a8' },
  { base: '#ff8fcf', glow: '#ff8fcf' },
];

type SimonPhase = 'watch' | 'input' | 'correct' | 'error';

function SimonGame({ level, api }: GameProps<SimonConfig>) {
  const config = level.config;
  const [sequence, setSequence] = useState<number[]>(() =>
    createSimonSequence(config.startLength, config.pads),
  );
  const [roundIndex, setRoundIndex] = useState(0);
  const [phase, setPhase] = useState<SimonPhase>('watch');
  const [inputIndex, setInputIndex] = useState(0);
  const [activePad, setActivePad] = useState<number | null>(null);
  const [errorPad, setErrorPad] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [statusText, setStatusText] = useState('Observa la secuencia…');

  const sequenceRef = useRef(sequence);
  const roundIndexRef = useRef(0);
  const inputIndexRef = useRef(0);
  const phaseRef = useRef<SimonPhase>('watch');
  const scoreRef = useRef(0);
  const completedRoundsRef = useRef(0);
  const correctInputsRef = useRef(0);
  const totalInputsRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const actionTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const finishRun = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const totalInputs = totalInputsRef.current;
    api.finish({
      score: scoreRef.current,
      accuracy: totalInputs > 0 ? (correctInputsRef.current / totalInputs) * 100 : 0,
      correct: correctInputsRef.current,
      total: totalInputs,
      durationMs: elapsed,
      details: [
        { label: 'Rondas superadas', value: `${completedRoundsRef.current}/${config.rounds}` },
        { label: 'Pulsaciones correctas', value: `${correctInputsRef.current}` },
      ],
    });
  }, [api, config.rounds]);

  // Reproduce la secuencia de la ronda actual y cede el turno al jugador.
  useEffect(() => {
    const timers: number[] = [];
    phaseRef.current = 'watch';
    setPhase('watch');
    setActivePad(null);
    setErrorPad(null);
    setInputIndex(0);
    inputIndexRef.current = 0;
    setStatusText('Observa la secuencia…');

    const schedule = (callback: () => void, delay: number) => {
      timers.push(window.setTimeout(callback, delay));
    };

    let cursor = 620;
    for (const pad of sequence) {
      schedule(() => {
        setActivePad(pad);
        sfx.pad(pad);
      }, cursor);
      schedule(() => setActivePad(null), cursor + config.flashMs);
      cursor += config.flashMs + config.gapMs;
    }
    schedule(() => {
      phaseRef.current = 'input';
      setPhase('input');
      setStatusText('¡Tu turno! Repite la secuencia');
    }, cursor + 160);

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [sequence, roundIndex, config.flashMs, config.gapMs]);

  useEffect(() => {
    startedAtRef.current = performance.now();
    return () => {
      if (actionTimerRef.current !== null) window.clearTimeout(actionTimerRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const handlePad = (padIndex: number) => {
    if (phaseRef.current !== 'input' || finishedRef.current) return;
    const currentSequence = sequenceRef.current;
    const expected = currentSequence[inputIndexRef.current];
    totalInputsRef.current += 1;

    if (padIndex !== expected) {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = null;
      }
      phaseRef.current = 'error';
      setPhase('error');
      setActivePad(padIndex);
      setErrorPad(padIndex);
      setStatusText(`Secuencia incorrecta: era el panel ${expected + 1}`);
      sfx.play('wrong');
      finishTimerRef.current = window.setTimeout(() => {
        finishTimerRef.current = null;
        finishRun();
      }, 850);
      return;
    }

    correctInputsRef.current += 1;
    setActivePad(padIndex);
    sfx.pad(padIndex);
    if (actionTimerRef.current !== null) window.clearTimeout(actionTimerRef.current);
    actionTimerRef.current = window.setTimeout(() => {
      actionTimerRef.current = null;
      setActivePad(null);
    }, 190);

    const nextInput = inputIndexRef.current + 1;
    inputIndexRef.current = nextInput;
    setInputIndex(nextInput);

    if (nextInput < currentSequence.length) return;

    // Ronda completada
    phaseRef.current = 'correct';
    setPhase('correct');
    completedRoundsRef.current += 1;
    const gained = roundPoints(roundIndexRef.current + 1, currentSequence.length);
    scoreRef.current += gained;
    setScore(scoreRef.current);
    const isLastRound = roundIndexRef.current + 1 >= config.rounds;
    setStatusText(
      isLastRound
        ? `¡Ronda superada! +${gained} pts`
        : `¡Ronda superada! +${gained} pts · Prepárate para la siguiente`,
    );

    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      if (finishedRef.current) return;
      if (isLastRound) {
        finishRun();
        return;
      }
      const nextSequence = appendSimonStep(sequenceRef.current, config.pads);
      sequenceRef.current = nextSequence;
      roundIndexRef.current += 1;
      inputIndexRef.current = 0;
      setInputIndex(0);
      setSequence(nextSequence);
      setRoundIndex(roundIndexRef.current);
    }, 900);
  };

  const statusIcon =
    phase === 'watch' ? (
      <Eye size={18} aria-hidden="true" />
    ) : phase === 'input' ? (
      <Hand size={18} aria-hidden="true" />
    ) : phase === 'correct' ? (
      <Check size={18} aria-hidden="true" />
    ) : (
      <X size={18} aria-hidden="true" />
    );

  return (
    <div className="play-area simon-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Ronda</span>
            <strong>
              {roundIndex + 1}
              <span className="hud-chip__muted">/{config.rounds}</span>
            </strong>
          </div>
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{formatNumber(score)}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Secuencia</span>
            <strong>
              {sequence.length} <span className="hud-chip__muted">pasos</span>
            </strong>
          </div>
        </div>
        <div className="simon-rounds" aria-label={`Ronda ${roundIndex + 1} de ${config.rounds}`}>
          {Array.from({ length: config.rounds }, (_, index) => (
            <span
              key={index}
              className={`simon-rounds__dot ${
                index < completedRoundsRef.current
                  ? 'is-done'
                  : index === roundIndex
                    ? 'is-current'
                    : ''
              }`}
            />
          ))}
        </div>
      </div>

      <div className={`simon-status simon-status--${phase}`} aria-live="polite">
        {statusIcon}
        <span>{statusText}</span>
      </div>

      <div
        className={`simon-board simon-board--pads-${config.pads}`}
        role="group"
        aria-label="Paneles de la secuencia"
      >
        {Array.from({ length: config.pads }, (_, padIndex) => {
          const colors = PAD_COLORS[padIndex];
          const isActive = activePad === padIndex;
          const isError = errorPad === padIndex;
          return (
            <button
              key={padIndex}
              type="button"
              className={`simon-pad ${isActive ? 'is-active' : ''} ${isError ? 'is-error' : ''}`}
              style={
                {
                  '--pad-color': colors.base,
                  '--pad-glow': colors.glow,
                } as CSSProperties
              }
              onClick={() => handlePad(padIndex)}
              disabled={phase === 'watch' || phase === 'error' || phase === 'correct'}
              aria-label={`Panel ${padIndex + 1}`}
            >
              {padIndex + 1}
            </button>
          );
        })}
      </div>

      <div className="simon-steps" aria-hidden="true">
        {sequence.map((_, index) => (
          <span
            key={index}
            className={`simon-step ${index < inputIndex ? 'is-done' : ''} ${
              phase === 'input' && index === inputIndex ? 'is-next' : ''
            }`}
          />
        ))}
      </div>
      <p className="simon-help">
        {phase === 'watch'
          ? 'Memoriza el orden de los paneles que se iluminan.'
          : 'Toca los paneles en el mismo orden. Un fallo termina la partida.'}
      </p>
    </div>
  );
}

const simonNumerico: GameDefinition<SimonConfig> = {
  id: 'simon-numerico',
  title: 'Simón Numérico',
  tagline: 'Memoriza el ritmo. Repítelo sin fallar.',
  description:
    'Los paneles numerados se iluminan siguiendo una secuencia que crece en cada ronda. Observa con atención, memoriza el orden y repítelo. Un solo fallo y la partida termina.',
  category: 'memoria',
  icon: Repeat,
  accent: '#ff9d7a',
  howTo: [
    'Observa cómo se iluminan los paneles y escucha su tono: forman una secuencia.',
    'Cuando aparezca «¡Tu turno!», toca los paneles en el mismo orden.',
    'Cada ronda añade un paso nuevo. Si te equivocas, la partida acaba y te llevas los puntos de las rondas superadas.',
  ],
  controls: ['Toca los paneles'],
  tip: 'Agrupa la secuencia en bloques de dos o tres pasos y repítelos mentalmente como si fueran una melodía.',
  levels: LEVELS,
  Component: SimonGame,
};

export default simonNumerico;
