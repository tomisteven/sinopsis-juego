import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Car, Clock } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  advanceRana,
  createRanaGame,
  frogProgress,
  moveFrog,
  scoreRana,
  vehicleAt,
  type RanaConfig,
  type RanaState,
} from './logic';

function RanaGame({ level, api }: GameProps<RanaConfig>) {
  const config = level.config;
  const [state, setState] = useState<RanaState>(() => createRanaGame(config));
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [notice, setNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  const endedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const carIntervalRef = useRef<number | null>(null);
  const clockIntervalRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const pointerRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishRun = (won: boolean, finalState: RanaState, remainingMs: number, delay: number) => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (carIntervalRef.current !== null) {
      window.clearInterval(carIntervalRef.current);
      carIntervalRef.current = null;
    }
    if (clockIntervalRef.current !== null) {
      window.clearInterval(clockIntervalRef.current);
      clockIntervalRef.current = null;
    }
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const score = scoreRana({
      won,
      remainingMs,
      timeLimitMs: config.timeLimitMs,
      progress: frogProgress(finalState),
    });
    const rowsCrossed = finalState.startRow - finalState.frogRow;
    sfx.play(won ? 'win' : 'fail');
    const finalize = () => {
      finishTimerRef.current = null;
      apiRef.current.finish({
        score,
        accuracy: Math.round(frogProgress(finalState) * 100),
        correct: Math.max(0, rowsCrossed),
        total: finalState.startRow,
        durationMs: elapsed,
        details: [
          { label: 'Filas cruzadas', value: `${Math.max(0, rowsCrossed)} / ${finalState.startRow}` },
          { label: 'Tiempo restante', value: formatSeconds(remainingMs) },
          { label: 'Carriles', value: `${config.lanes}` },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;

    carIntervalRef.current = window.setInterval(() => {
      if (endedRef.current) return;
      const next = advanceRana(stateRef.current);
      if (next === stateRef.current) return;
      stateRef.current = next;
      setState(next);
      if (next.status === 'lost') {
        const remaining = Math.max(0, deadlineRef.current - performance.now());
        setTimeLeftMs(remaining);
        setNotice('¡Auto! La rana fue atropellada en el carril.');
        finishRef.current(false, next, remaining, 650);
      }
    }, config.tickMs);

    clockIntervalRef.current = window.setInterval(() => {
      if (endedRef.current) return;
      const remaining = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        setNotice('Se acabó el tiempo: la rana no llegó a los nenúfares.');
        finishRef.current(false, stateRef.current, 0, 300);
      }
    }, 100);

    return () => {
      if (carIntervalRef.current !== null) window.clearInterval(carIntervalRef.current);
      if (clockIntervalRef.current !== null) window.clearInterval(clockIntervalRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, [config.tickMs, config.timeLimitMs]);

  const move = (dr: number, dc: number) => {
    if (endedRef.current) return;
    const current = stateRef.current;
    const next = moveFrog(current, dr, dc);
    if (next === current) return;
    stateRef.current = next;
    setState(next);
    const remaining = Math.max(0, deadlineRef.current - performance.now());
    if (next.status === 'won') {
      setTimeLeftMs(remaining);
      setNotice('¡Llegaste a los nenúfares! Cruce completado.');
      finishRef.current(true, next, remaining, 420);
    } else if (next.status === 'lost') {
      setTimeLeftMs(remaining);
      setNotice('¡Choque! Pisaste un carril ocupado.');
      finishRef.current(false, next, remaining, 650);
    } else {
      setNotice(null);
      sfx.play('tick');
    }
  };
  const moveRef = useRef(move);
  moveRef.current = move;

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const key = event.key.toLowerCase();
      let dr = 0;
      let dc = 0;
      if (key === 'arrowup' || key === 'w') dr = -1;
      else if (key === 'arrowdown' || key === 's') dr = 1;
      else if (key === 'arrowleft' || key === 'a') dc = -1;
      else if (key === 'arrowright' || key === 'd') dc = 1;
      if (dr !== 0 || dc !== 0) {
        event.preventDefault();
        moveRef.current(dr, dc);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerRef.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };
  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerRef.current;
    pointerRef.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) moveRef.current(0, dx > 0 ? 1 : -1);
    else moveRef.current(dy > 0 ? 1 : -1, 0);
  };

  const rows = config.lanes + 2;
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const crossed = state.startRow - state.frogRow;

  return (
    <div className="play-area rana-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Meta</span>
            <strong>
              {crossed}
              <span className="hud-chip__muted">/ {state.startRow}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Carriles</span>
            <strong>{config.lanes}</strong>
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

      <div className="rana-prompt-card">
        <span className="quiz-eyebrow">
          <Car size={14} aria-hidden="true" /> Cruce de la Rana
        </span>
        <p className="rana-prompt">
          {state.status === 'won'
            ? '¡Cruce completado!'
            : state.status === 'lost'
              ? 'La rana no llegó esta vez'
              : 'Cruz\u00e1 los carriles y lleg\u00e1 a los nen\u00fafares'}
        </p>
        <span className={`rana-notice ${state.status === 'lost' ? 'is-bad' : state.status === 'won' ? 'is-ok' : ''}`} role="status" aria-live="polite">
          {notice ??
            'Los autos avanzan solos. Movete con flechas, W A S D, los botones o deslizando el dedo.'}
        </span>
      </div>

      <div
        className="rana-board"
        style={{ ['--cols' as string]: config.cols } as CSSProperties}
        role="group"
        aria-label={`Tablero de Cruce de la Rana: ${config.lanes} carriles de tráfico`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerRef.current = null;
        }}
      >
        {Array.from({ length: rows * config.cols }, (_, index) => {
          const row = Math.floor(index / config.cols);
          const col = index % config.cols;
          const isGoalRow = row === 0;
          const isStartRow = row === state.startRow;
          const isRoad = row >= 1 && row <= config.lanes;
          const lane = isRoad ? state.lanes[row - 1] : null;
          const vehicle = lane ? vehicleAt(lane, col, config.cols) : null;
          const hasFrog = state.frogRow === row && state.frogCol === col;
          const classes = [
            'rana-cell',
            isGoalRow ? 'is-goal' : '',
            isStartRow ? 'is-start' : '',
            isRoad ? 'is-road' : '',
            lane && lane.every === 2 ? 'is-slow-lane' : '',
            hasFrog ? 'has-frog' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const label = isGoalRow
            ? `Nenúfar, columna ${col + 1}`
            : isStartRow
              ? `Inicio, columna ${col + 1}`
              : `Carril ${row}, columna ${col + 1}${vehicle ? ', ocupado por un vehículo' : ', libre'}`;
          return (
            <div key={index} className={classes} role="img" aria-label={label}>
              {isGoalRow && !hasFrog && (
                <span className="rana-lily" aria-hidden="true">
                  🪷
                </span>
              )}
              {vehicle && !hasFrog && (
                <span className={`rana-car ${vehicle.len === 2 ? 'is-truck' : ''}`} aria-hidden="true">
                  {vehicle.len === 2 ? '🚚' : '🚗'}
                </span>
              )}
              {hasFrog && (
                <span className="rana-frog" aria-hidden="true">
                  🐸
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="rana-controls">
        <div className="rana-dpad" role="group" aria-label="Mover la rana">
          <span aria-hidden="true" />
          <button type="button" onClick={() => move(-1, 0)} aria-label="Saltar arriba">
            <ArrowUp size={20} aria-hidden="true" />
          </button>
          <span aria-hidden="true" />
          <button type="button" onClick={() => move(0, -1)} aria-label="Saltar a la izquierda">
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => move(1, 0)} aria-label="Saltar abajo">
            <ArrowDown size={20} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => move(0, 1)} aria-label="Saltar a la derecha">
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="rana-side">
          <p className="rana-hint">
            Llegá a la fila de nenúfares 🪷 sin tocar un auto. Los carriles con línea punteada son
            más lentos: tienen el doble de tiempo entre movimientos. Para reintentar, usá Reiniciar
            en la barra superior.
          </p>
        </div>
      </div>
    </div>
  );
}

const cruceRana: GameDefinition<RanaConfig> = {
  id: 'cruce-rana',
  title: 'Cruce de la Rana',
  tagline: 'Cruzá el tráfico esquivando autos y llegá a los nenúfares.',
  description:
    'Una rana valiente tiene que cruzar de abajo hacia arriba una carretera con carriles que se mueven solos. Autos y camiones van y vienen a distintas velocidades: esperá el hueco, saltá en el momento justo y llegá a los nenúfares antes de que se acabe el tiempo.',
  category: 'destreza',
  icon: Car,
  accent: '#8be28b',
  howTo: [
    'Movete con las flechas del teclado, las teclas W A S D, el D-pad en pantalla o deslizando el dedo sobre el tablero.',
    'Los autos y camiones avanzan solos por los carriles. Si la rana ocupa la misma casilla que un vehículo, pierde la partida.',
    'Llegá a cualquier casilla de la fila superior de nenúfares 🪷 antes de que se agote el tiempo. Los carriles punteados son lentos y los lisos son rápidos.',
  ],
  controls: ['Flechas o W A S D', 'D-pad en pantalla', 'Deslizar el dedo'],
  tip: 'No cruces todos los carriles de corrido: mirá primero la dirección de cada carril y usá el carril de inicio como refugio. En los carriles lentos podés esperar un tick extra antes de saltar.',
  levels: LEVELS,
  Component: RanaGame,
};

export default cruceRana;
