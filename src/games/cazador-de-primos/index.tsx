import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Hash } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import { generatePrimosRound, scorePrimos, type PrimosConfig, type PrimosRound } from './logic';

function PrimosGame({ level, api }: GameProps<PrimosConfig>) {
  const config = level.config;
  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState<PrimosRound>(() => generatePrimosRound(config));
  const [hits, setHits] = useState<Set<number>>(() => new Set());
  const [wrongIndex, setWrongIndex] = useState<number | null>(null);
  const [completed, setCompleted] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [locked, setLocked] = useState(false);

  const roundRef = useRef(round);
  const hitsRef = useRef<Set<number>>(new Set());
  const completedRef = useRef(0);
  const mistakesRef = useRef(0);
  const lockedRef = useRef(false);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const nextRoundTimerRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (nextRoundTimerRef.current !== null) {
      window.clearTimeout(nextRoundTimerRef.current);
      nextRoundTimerRef.current = null;
    }
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    const elapsed = Math.min(config.timeLimitMs, Math.max(0, performance.now() - startedAtRef.current));
    const remainingMs = Math.max(0, deadlineRef.current - performance.now());
    const score = scorePrimos({
      roundsCompleted: completedRef.current,
      totalRounds: config.rounds,
      mistakes: mistakesRef.current,
      remainingMs,
      timeLimitMs: config.timeLimitMs,
    });
    apiRef.current.finish({
      score,
      accuracy: completedRef.current > 0 || mistakesRef.current > 0
        ? (completedRef.current / (completedRef.current + mistakesRef.current)) * 100
        : 0,
      correct: completedRef.current,
      total: config.rounds,
      durationMs: elapsed,
      details: [
        { label: 'Rondas completadas', value: `${completedRef.current}/${config.rounds}` },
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
      if (nextRoundTimerRef.current !== null) window.clearTimeout(nextRoundTimerRef.current);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
  }, [config.timeLimitMs]);

  const handleTap = (index: number) => {
    if (finishedRef.current || lockedRef.current) return;
    if (hitsRef.current.has(index)) return;
    const current = roundRef.current;
    if (!current.matches.includes(index)) {
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setWrongIndex(index);
      sfx.play('wrong');
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongIndex(null);
      }, 320);
      return;
    }
    const nextHits = new Set(hitsRef.current);
    nextHits.add(index);
    hitsRef.current = nextHits;
    setHits(nextHits);
    sfx.play('select');
    if (nextHits.size >= current.matches.length) {
      completedRef.current += 1;
      setCompleted(completedRef.current);
      sfx.play('correct');
      lockedRef.current = true;
      setLocked(true);
      nextRoundTimerRef.current = window.setTimeout(() => {
        nextRoundTimerRef.current = null;
        if (finishedRef.current) return;
        if (completedRef.current >= config.rounds) {
          finishRef.current();
          return;
        }
        const nextRound = generatePrimosRound(config);
        roundRef.current = nextRound;
        hitsRef.current = new Set();
        setRound(nextRound);
        setHits(new Set());
        setRoundIndex((value) => value + 1);
        setWrongIndex(null);
        lockedRef.current = false;
        setLocked(false);
      }, 420);
    }
  };

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore = scorePrimos({
    roundsCompleted: completed,
    totalRounds: config.rounds,
    mistakes,
    remainingMs,
    timeLimitMs: config.timeLimitMs,
  });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area primos-game">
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

      <div className="primos-prompt-card">
        <span className="quiz-eyebrow">Cazador de primos</span>
        <p className="primos-prompt">{round.label}</p>
        <span className="primos-found">
          Encontrados {hits.size} de {round.matches.length}
        </span>
      </div>

      <div
        className={`primos-grid primos-grid--cols-${round.columns}`}
        style={{ ['--cols' as string]: round.columns } as CSSProperties}
        role="group"
        aria-label={round.label}
      >
        {round.numbers.map((value, index) => {
          const isHit = hits.has(index);
          const isWrong = wrongIndex === index;
          return (
            <button
              key={`${roundIndex}-${index}-${value}`}
              type="button"
              className={`primos-cell ${isHit ? 'is-hit' : ''} ${isWrong ? 'is-wrong' : ''}`}
              onClick={() => handleTap(index)}
              disabled={locked || isHit}
              aria-pressed={isHit}
              aria-label={`Número ${value}`}
            >
              {value}
            </button>
          );
        })}
      </div>
      <p className="primos-hint">
        <Hash size={14} aria-hidden="true" /> Toca todos los números que cumplan la regla. Los
        errores restan puntos.
      </p>
    </div>
  );
}

const cazadorDePrimos: GameDefinition<PrimosConfig> = {
  id: 'cazador-de-primos',
  title: 'Cazador de Primos',
  tagline: 'Encuentra primos, múltiplos y cuadrados a toda velocidad.',
  description:
    'Cada ronda te da una regla y un tablero de números: toca todos los que cumplan la condición antes de que se acabe el tiempo. Primos, múltiplos, cuadrados perfectos y paridad en niveles cada vez más largos.',
  category: 'matematicas',
  icon: Hash,
  accent: '#5eead4',
  howTo: [
    'Lee la regla de la ronda: primos, múltiplos, cuadrados perfectos o paridad.',
    'Toca todos los números del tablero que cumplan la regla; si te equivocas pierdes puntos.',
    'Completa todas las rondas antes de que se agote el tiempo.',
  ],
  controls: ['Toca los números', 'Rondas con tableros de 9 a 25 casillas'],
  tip: 'Un primo solo se divide por 1 y por sí mismo. Los múltiplos de 5 terminan en 0 o 5 y los de 3 suman cifras múltiplo de 3.',
  levels: LEVELS,
  Component: PrimosGame,
};

export default cazadorDePrimos;
