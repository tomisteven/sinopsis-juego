import { useEffect, useRef, useState } from 'react';
import { Eye, Hourglass, Timer, X, Zap } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { sfx } from '../../lib/audio';
import {
  planReaction,
  previewReflejoScore,
  reactionScore,
  summarizeReflejo,
  type ReflejoConfig,
} from './logic';

const LEVELS: LevelDefinition<ReflejoConfig>[] = [
  {
    id: 1,
    name: 'Instinto',
    difficulty: 'Fácil',
    summary: '4 rondas con esperas de 1,2 a 2,6 segundos. Sin trampas: solo espera el verde.',
    config: { rounds: 4, waitMinMs: 1200, waitMaxMs: 2600, decoyChance: 0, decoyMs: 0 },
    targets: [300, 550, 750],
  },
  {
    id: 2,
    name: 'Nervios firmes',
    difficulty: 'Fácil',
    summary: '5 rondas con esperas más irregulares, de 0,9 a 3 segundos.',
    config: { rounds: 5, waitMinMs: 900, waitMaxMs: 3000, decoyChance: 0, decoyMs: 0 },
    targets: [310, 560, 760],
  },
  {
    id: 3,
    name: 'El cebo',
    difficulty: 'Medio',
    summary: 'Cuidado: algunas rondas lanzan un aviso ámbar antes del verde. Si tocas ahí, salida falsa.',
    config: { rounds: 5, waitMinMs: 900, waitMaxMs: 2800, decoyChance: 0.5, decoyMs: 360 },
    targets: [320, 570, 770],
  },
  {
    id: 4,
    name: 'Reflejos de acero',
    difficulty: 'Difícil',
    summary: '6 rondas, más cebos y esperas que empiezan en 750 ms. Pulso de cirujano.',
    config: { rounds: 6, waitMinMs: 750, waitMaxMs: 2600, decoyChance: 0.6, decoyMs: 300 },
    targets: [330, 580, 780],
  },
  {
    id: 5,
    name: 'Relámpago',
    difficulty: 'Maestro',
    summary: '7 rondas, cebos de 280 ms y esperas desde 600 ms. Cada salida falsa cuesta 60 puntos.',
    config: { rounds: 7, waitMinMs: 600, waitMaxMs: 2400, decoyChance: 0.7, decoyMs: 280 },
    targets: [340, 590, 790],
  },
];

type ReflejoPhase = 'waiting' | 'decoy' | 'go' | 'result' | 'falseStart';

function ReflejoGame({ level, api }: GameProps<ReflejoConfig>) {
  const config = level.config;
  const [phase, setPhase] = useState<ReflejoPhase>('waiting');
  const [roundIndex, setRoundIndex] = useState(0);
  const [results, setResults] = useState<(number | null)[]>([]);
  const [lastReaction, setLastReaction] = useState<number | null>(null);
  const [lastRoundScore, setLastRoundScore] = useState(0);

  const phaseRef = useRef<ReflejoPhase>('waiting');
  const roundIndexRef = useRef(0);
  const resultsRef = useRef<(number | null)[]>([]);
  const finishedRef = useRef(false);
  const readyRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const goAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const beginRoundRef = useRef<(index: number) => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const inputRef = useRef<() => void>(() => {});

  const clearTimers = () => {
    for (const timer of timersRef.current) window.clearTimeout(timer);
    timersRef.current = [];
  };

  const schedule = (callback: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((timer) => timer !== id);
      callback();
    }, delay);
    timersRef.current.push(id);
  };

  const finishRun = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimers();
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const summary = summarizeReflejo(resultsRef.current);
    api.finish({
      score: summary.score,
      accuracy: (config.rounds > 0 ? (config.rounds - summary.falseStarts) / config.rounds : 0) * 100,
      correct: config.rounds - summary.falseStarts,
      total: config.rounds,
      durationMs: elapsed,
      details: [
        {
          label: 'Reacción media',
          value: summary.averageMs !== null ? `${Math.round(summary.averageMs)} ms` : '—',
        },
        {
          label: 'Mejor reacción',
          value: summary.bestMs !== null ? `${Math.round(summary.bestMs)} ms` : '—',
        },
        { label: 'Salidas falsas', value: `${summary.falseStarts}` },
      ],
    });
  };
  finishRef.current = finishRun;

  const beginRound = (index: number) => {
    if (finishedRef.current) return;
    clearTimers();
    roundIndexRef.current = index;
    setRoundIndex(index);
    phaseRef.current = 'waiting';
    setPhase('waiting');
    setLastReaction(null);
    setLastRoundScore(0);

    const plan = planReaction(config);
    if (plan.decoyAtMs !== null) {
      schedule(() => {
        if (phaseRef.current !== 'waiting') return;
        phaseRef.current = 'decoy';
        setPhase('decoy');
        sfx.play('tick');
      }, plan.decoyAtMs);
      schedule(() => {
        if (phaseRef.current !== 'decoy') return;
        phaseRef.current = 'waiting';
        setPhase('waiting');
      }, plan.decoyAtMs + plan.decoyMs);
    }

    schedule(() => {
      if (phaseRef.current !== 'waiting') return;
      goAtRef.current = performance.now();
      phaseRef.current = 'go';
      setPhase('go');
      sfx.play('go');
    }, plan.waitMs);
  };
  beginRoundRef.current = beginRound;

  const advanceAfterRound = () => {
    const nextIndex = roundIndexRef.current + 1;
    if (nextIndex >= config.rounds) {
      finishRef.current();
      return;
    }
    beginRoundRef.current(nextIndex);
  };

  const handleInput = () => {
    if (finishedRef.current || !readyRef.current) return;
    const currentPhase = phaseRef.current;

    if (currentPhase === 'waiting' || currentPhase === 'decoy') {
      // Salida falsa: cuenta como ronda con 0 puntos y penalización.
      clearTimers();
      resultsRef.current = [...resultsRef.current, null];
      setResults(resultsRef.current);
      setLastReaction(null);
      setLastRoundScore(0);
      phaseRef.current = 'falseStart';
      setPhase('falseStart');
      sfx.play('wrong');
      schedule(advanceAfterRound, 1150);
      return;
    }

    if (currentPhase === 'go') {
      clearTimers();
      const reaction = Math.max(0, performance.now() - goAtRef.current);
      const score = reactionScore(reaction);
      resultsRef.current = [...resultsRef.current, reaction];
      setResults(resultsRef.current);
      setLastReaction(reaction);
      setLastRoundScore(score);
      phaseRef.current = 'result';
      setPhase('result');
      sfx.play('correct');
      schedule(advanceAfterRound, 1050);
    }
  };
  inputRef.current = handleInput;

  useEffect(() => {
    startedAtRef.current = performance.now();
    readyRef.current = true;
    beginRoundRef.current(0);
    return () => {
      readyRef.current = false;
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Space' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        inputRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const falseStarts = results.filter((reaction) => reaction === null).length;
  const previewScore = previewReflejoScore(results);
  const currentRoundResult = results[roundIndex];

  let title = 'Espera…';
  let subtitle = 'No toques hasta que el panel se ponga verde.';
  if (phase === 'decoy') {
    title = 'Casi…';
    subtitle = 'Todavía no. Este aviso ámbar es un cebo.';
  } else if (phase === 'go') {
    title = '¡AHORA!';
    subtitle = 'Toca el panel o pulsa Espacio.';
  } else if (phase === 'result') {
    title = `${Math.round(lastReaction ?? 0)} ms`;
    subtitle = `+${lastRoundScore} pts · ${lastRoundScore >= 800 ? 'Reflejo de élite' : lastRoundScore >= 550 ? 'Muy rápido' : lastRoundScore >= 300 ? 'Buen tiempo' : 'Puedes ir más rápido'}`;
  } else if (phase === 'falseStart') {
    title = '¡Demasiado pronto!';
    subtitle = 'Salida nula: 0 pts y −60 de penalización. Espera la siguiente ronda.';
  }

  const padIcon =
    phase === 'go' ? (
      <Zap size={48} strokeWidth={2.4} aria-hidden="true" />
    ) : phase === 'decoy' ? (
      <Eye size={42} aria-hidden="true" />
    ) : phase === 'result' ? (
      <Timer size={42} aria-hidden="true" />
    ) : phase === 'falseStart' ? (
      <X size={46} strokeWidth={2.6} aria-hidden="true" />
    ) : (
      <Hourglass size={42} aria-hidden="true" />
    );

  return (
    <div className="play-area reflejo-game">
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
            <span className="hud-chip__label">Media</span>
            <strong>{previewScore}</strong>
          </div>
          <div className={`hud-chip ${falseStarts > 0 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Salidas falsas</span>
            <strong>{falseStarts}</strong>
          </div>
        </div>
        <div className="reflejo-rounds" aria-label={`Ronda ${roundIndex + 1} de ${config.rounds}`}>
          {Array.from({ length: config.rounds }, (_, index) => {
            const hasResult = index < results.length;
            const reaction = results[index];
            return (
              <span
                key={index}
                className={`reflejo-rounds__dot ${
                  hasResult
                    ? reaction === null
                      ? 'is-bad'
                      : 'is-done'
                    : index === roundIndex
                      ? 'is-current'
                      : ''
                }`}
              />
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className={`reflejo-pad reflejo-pad--${phase}`}
        onClick={handleInput}
        aria-label={`Panel de reacción: ${title}. ${subtitle}`}
      >
        <span className="reflejo-pad__glow" aria-hidden="true" />
        <span className="reflejo-pad__icon">{padIcon}</span>
        <span className="reflejo-pad__text" aria-live="assertive">
          <strong className="reflejo-pad__title">{title}</strong>
          <span className="reflejo-pad__subtitle">{subtitle}</span>
        </span>
        {phase === 'waiting' && (
          <span className="reflejo-wait-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        {phase === 'go' && <span className="reflejo-pad__pulse" aria-hidden="true" />}
      </button>

      <p className="reflejo-help">
        {currentRoundResult === undefined
          ? 'Espera sin tocar. En cuanto el panel se vuelva verde, toca lo más rápido que puedas.'
          : currentRoundResult === null
            ? 'Las salidas falsas se pagan: 0 puntos en la ronda y 60 de penalización.'
            : `Última reacción: ${Math.round(currentRoundResult)} ms (${reactionScore(currentRoundResult)} pts).`}{' '}
        También funciona con <kbd>Espacio</kbd>.
      </p>
    </div>
  );
}

const reflejoVerde: GameDefinition<ReflejoConfig> = {
  id: 'reflejo-verde',
  title: 'Reflejo Verde',
  tagline: 'El pulso se entrena. Espera el verde y dispara.',
  description:
    'Mide y entrena tu tiempo de reacción. El panel cambia de color cuando menos lo esperas: en cuanto se ponga verde, tócalo o pulsa Espacio lo antes posible. Los niveles altos añaden cebos ámbar para poner a prueba tu autocontrol.',
  category: 'destreza',
  icon: Zap,
  accent: '#b8ee4a',
  howTo: [
    'Cada ronda empieza en espera. El panel se pondrá verde de forma impredecible.',
    'En cuanto aparezca «¡AHORA!» en verde, toca el panel o pulsa Espacio. Cuanto más rápido, más puntos (200 ms = 1000).',
    'Si tocas durante la espera o durante un cebo ámbar, es una salida falsa: 0 puntos en esa ronda y 60 de penalización.',
  ],
  controls: ['Toca el panel', 'Barra espaciadora o Enter'],
  tip: 'No intentes adivinar el momento: los tiempos son aleatorios. Mantén el dedo listo y reacciona solo cuando veas el verde brillante y la palabra «¡AHORA!».',
  levels: LEVELS,
  Component: ReflejoGame,
};

export default reflejoVerde;
