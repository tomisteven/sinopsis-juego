import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, ScanEye } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import { generateIntrusoRound, scoreIntruso, type IntrusoConfig, type IntrusoRound } from './logic';

function IntrusoGame({ level, api }: GameProps<IntrusoConfig>) {
  const config = level.config;
  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState<IntrusoRound>(() => generateIntrusoRound(config));
  const [completed, setCompleted] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState<{ index: number; correct: boolean } | null>(null);

  const roundRef = useRef(round);
  const completedRef = useRef(0);
  const mistakesRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    const elapsed = Math.min(config.timeLimitMs, Math.max(0, performance.now() - startedAtRef.current));
    const remainingMs = Math.max(0, deadlineRef.current - performance.now());
    apiRef.current.finish({
      score: scoreIntruso({
        roundsCompleted: completedRef.current,
        totalRounds: config.rounds,
        mistakes: mistakesRef.current,
        remainingMs,
        timeLimitMs: config.timeLimitMs,
      }),
      accuracy:
        completedRef.current + mistakesRef.current > 0
          ? (completedRef.current / (completedRef.current + mistakesRef.current)) * 100
          : 0,
      correct: completedRef.current,
      total: config.rounds,
      durationMs: elapsed,
      details: [
        { label: 'Rondas acertadas', value: `${completedRef.current}/${config.rounds}` },
        { label: 'Errores', value: `${mistakesRef.current}` },
        { label: 'Tiempo', value: formatSeconds(elapsed) },
      ],
    });
  }, [config.rounds, config.timeLimitMs]);
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(left);
      if (left <= 0) finishRef.current();
    };
    tick();
    intervalRef.current = window.setInterval(tick, 100);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, [config.timeLimitMs]);

  const handleTap = (index: number) => {
    if (finishedRef.current || lockedRef.current) return;
    const current = roundRef.current;
    if (index !== current.oddIndex) {
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setFeedback({ index, correct: false });
      sfx.play('wrong');
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setFeedback(null);
      }, 300);
      return;
    }
    completedRef.current += 1;
    setCompleted(completedRef.current);
    setFeedback({ index, correct: true });
    sfx.play('correct');
    lockedRef.current = true;
    setLocked(true);
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      if (finishedRef.current) return;
      if (completedRef.current >= config.rounds) {
        finishRef.current();
        return;
      }
      const next = generateIntrusoRound(config);
      roundRef.current = next;
      setRound(next);
      setRoundIndex((value) => value + 1);
      setFeedback(null);
      lockedRef.current = false;
      setLocked(false);
    }, 360);
  };

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore = scoreIntruso({
    roundsCompleted: completed,
    totalRounds: config.rounds,
    mistakes,
    remainingMs,
    timeLimitMs: config.timeLimitMs,
  });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area intruso-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Ronda</span>
            <strong>
              {Math.min(roundIndex + 1, config.rounds)}
              <span className="hud-chip__muted">/{config.rounds}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Errores</span>
            <strong>{mistakes}</strong>
          </div>
          <div className={`hud-chip hud-chip--time ${isLow ? 'is-low' : ''}`}>
            <Clock size={15} aria-hidden="true" />
            <strong>{formatSeconds(timeLeftMs)}</strong>
          </div>
        </div>
        <div
          className={`timer-bar ${isLow ? 'is-low' : ''}`}
          role="progressbar"
          aria-label="Tiempo restante"
          aria-valuemin={0}
          aria-valuemax={config.timeLimitMs}
          aria-valuenow={Math.round(timeLeftMs)}
        >
          <div className="timer-bar__fill" style={{ width: `${timeRatio * 100}%` }} />
        </div>
      </div>

      <div className="intruso-prompt-card">
        <span className="quiz-eyebrow">El intruso</span>
        <p className="intruso-prompt">Encontrá el símbolo diferente</p>
        <span className="intruso-found">Solo uno es distinto. ¡Tocalo!</span>
      </div>

      <div
        className="intruso-grid"
        style={{ ['--cols' as string]: round.columns } as CSSProperties}
        role="group"
        aria-label="Grilla de símbolos: encontrá el intruso"
      >
        {round.tiles.map((tile, index) => {
          const fb = feedback && feedback.index === index ? feedback : null;
          return (
            <button
              key={`${roundIndex}-${index}`}
              type="button"
              className={`intruso-tile intruso-tile--n${round.columns} ${
                fb ? (fb.correct ? 'is-correct' : 'is-wrong') : ''
              }`}
              onClick={() => handleTap(index)}
              disabled={locked}
              aria-label={`Símbolo ${index + 1}: ${tile}`}
            >
              {tile}
            </button>
          );
        })}
      </div>
      <p className="intruso-hint">
        <ScanEye size={14} aria-hidden="true" /> Fijate en la forma, el número o la letra que no
        coincide con el resto.
      </p>
    </div>
  );
}

const elIntruso: GameDefinition<IntrusoConfig> = {
  id: 'el-intruso',
  title: 'El Intruso',
  tagline: 'Un símbolo distinto se esconde entre los demás.',
  description:
    'Observa la grilla y toca el símbolo que no es igual a los demás. Las grillas crecen de 2×2 a 6×6 y los símbolos se parecen cada vez más: formas, números y letras tramposas.',
  category: 'destreza',
  icon: ScanEye,
  accent: '#c084fc',
  howTo: [
    'Mira todos los símbolos de la grilla: solo uno es diferente.',
    'Tócalo lo más rápido que puedas para pasar a la siguiente ronda.',
    'Si tocas uno incorrecto pierdes puntos; completa todas las rondas antes de que se acabe el tiempo.',
  ],
  controls: ['Toca el símbolo intruso', 'Rondas de 4 a 36 fichas'],
  tip: 'Recorré la grilla por filas y compará los detalles: relleno, orientación, trazo o pequeñas diferencias entre números.',
  levels: LEVELS,
  Component: IntrusoGame,
};

export default elIntruso;
