import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Palette } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import {
  generateCromaticaRound,
  scoreCromatica,
  type CromaticaConfig,
  type CromaticaRound,
} from './logic';

type CromaticaPhase = 'show' | 'guess' | 'feedback';

function CromaticaGame({ level, api }: GameProps<CromaticaConfig>) {
  const config = level.config;
  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState<CromaticaRound>(() => generateCromaticaRound(config));
  const [phase, setPhase] = useState<CromaticaPhase>('show');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const roundIndexRef = useRef(0);
  const roundRef = useRef(round);
  const phaseRef = useRef<CromaticaPhase>('show');
  const correctRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const showTimerRef = useRef<number | null>(null);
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
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    const elapsed = Math.min(config.timeLimitMs, Math.max(0, performance.now() - startedAtRef.current));
    const remainingMs = Math.max(0, deadlineRef.current - performance.now());
    apiRef.current.finish({
      score: scoreCromatica({
        correctRounds: correctRef.current,
        totalRounds: config.rounds,
        remainingMs,
        timeLimitMs: config.timeLimitMs,
      }),
      accuracy: (correctRef.current / config.rounds) * 100,
      correct: correctRef.current,
      total: config.rounds,
      durationMs: elapsed,
      details: [
        { label: 'Aciertos', value: `${correctRef.current}/${config.rounds}` },
        { label: 'Tiempo', value: formatSeconds(elapsed) },
      ],
    });
  }, [config.rounds, config.timeLimitMs]);
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  const startShow = useCallback(() => {
    phaseRef.current = 'show';
    setPhase('show');
    if (showTimerRef.current !== null) window.clearTimeout(showTimerRef.current);
    showTimerRef.current = window.setTimeout(() => {
      showTimerRef.current = null;
      if (finishedRef.current) return;
      phaseRef.current = 'guess';
      setPhase('guess');
      sfx.play('flip');
    }, config.showMs);
  }, [config.showMs]);

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;
    startShow();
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
      if (showTimerRef.current !== null) window.clearTimeout(showTimerRef.current);
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTile = (index: number) => {
    if (finishedRef.current || phaseRef.current !== 'guess') return;
    const current = roundRef.current;
    const isCorrect = index === current.changedIndex;
    setSelectedIndex(index);
    setLastCorrect(isCorrect);
    phaseRef.current = 'feedback';
    setPhase('feedback');
    if (isCorrect) {
      correctRef.current += 1;
      setCorrectRounds(correctRef.current);
      sfx.play('correct');
    } else {
      sfx.play('wrong');
    }
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      if (finishedRef.current) return;
      const nextIndex = roundIndexRef.current + 1;
      if (nextIndex >= config.rounds) {
        finishRef.current();
        return;
      }
      roundIndexRef.current = nextIndex;
      const nextRound = generateCromaticaRound(config);
      roundRef.current = nextRound;
      setRound(nextRound);
      setRoundIndex(nextIndex);
      setSelectedIndex(null);
      setLastCorrect(null);
      startShow();
    }, 700);
  };

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore = scoreCromatica({
    correctRounds,
    totalRounds: config.rounds,
    remainingMs,
    timeLimitMs: config.timeLimitMs,
  });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const count = config.gridSize * config.gridSize;

  let prompt = 'Memorizá los colores…';
  if (phase === 'guess') prompt = '¿Cuál cambió de color?';
  if (phase === 'feedback') prompt = lastCorrect ? '¡Bien visto!' : 'Era otra casilla';

  return (
    <div className="play-area cromatica-game">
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
            <span className="hud-chip__label">Aciertos</span>
            <strong>{correctRounds}</strong>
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

      <div className="cromatica-prompt-card">
        <span className="quiz-eyebrow">Memoria cromática</span>
        <p className="cromatica-prompt" aria-live="polite">
          <Palette size={20} aria-hidden="true" /> {prompt}
        </p>
        {phase === 'show' ? (
          <div className="cromatica-show-bar" aria-hidden="true">
            <i style={{ animationDuration: `${config.showMs}ms` }} />
          </div>
        ) : (
          <span className="cromatica-found">
            {phase === 'guess'
              ? 'Una de las casillas cambió de tono. Tocala.'
              : lastCorrect
                ? '¡Muy atento! Siguiente ronda…'
                : 'La casilla correcta quedó marcada en verde.'}
          </span>
        )}
      </div>

      <div
        className={`cromatica-grid cromatica-grid--size-${config.gridSize}`}
        style={{ ['--cols' as string]: config.gridSize } as CSSProperties}
        role="group"
        aria-label={`Grilla de ${config.gridSize} por ${config.gridSize} casillas de color`}
      >
        {Array.from({ length: count }, (_, index) => {
          const color = phase === 'show' ? round.baseColor : round.tiles[index];
          const isSelected = selectedIndex === index;
          const isChanged = index === round.changedIndex;
          const showResult = phase === 'feedback';
          const classes = [
            'cromatica-tile',
            showResult && isChanged ? 'is-correct' : '',
            showResult && isSelected && !isChanged ? 'is-wrong' : '',
            isSelected ? 'is-selected' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={`${roundIndex}-${index}`}
              type="button"
              className={classes}
              style={{ background: color }}
              onClick={() => handleTile(index)}
              disabled={phase !== 'guess'}
              aria-label={`Casilla ${index + 1}`}
            />
          );
        })}
      </div>
      <p className="cromatica-hint">
        <Palette size={14} aria-hidden="true" /> Memoriza la paleta mientras se muestra y luego
        toca la casilla que cambió de color.
      </p>
    </div>
  );
}

const memoriaCromatica: GameDefinition<CromaticaConfig> = {
  id: 'memoria-cromatica',
  title: 'Memoria Cromática',
  tagline: 'Memoriza la paleta y descubre qué casilla cambió.',
  description:
    'Una grilla de colores aparece unos segundos y luego una sola casilla cambia de tono. Recuerda la imagen, encuentra el cambio y avanza: las grillas crecen hasta 4×4 y los cambios son cada vez más sutiles.',
  category: 'memoria',
  icon: Palette,
  accent: '#ff8fcf',
  howTo: [
    'Observa la grilla de colores mientras se muestra: todas las casillas son iguales.',
    'Cuando desaparezca la barra, una casilla habrá cambiado de color: tócala.',
    'Acierta rápido para sumar más puntos y completa todas las rondas antes de que se acabe el tiempo.',
  ],
  controls: ['Toca la casilla que cambió', 'Grillas de 2×2, 3×3 y 4×4'],
  tip: 'Fija la vista en un punto y compara los bordes de cada casilla: los cambios de tono más difíciles son pequeños pero visibles.',
  levels: LEVELS,
  Component: CromaticaGame,
};

export default memoriaCromatica;
