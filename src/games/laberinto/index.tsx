import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Clock, Route, Star } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import {
  canMove,
  generateMaze,
  partialLaberintoScore,
  scoreLaberinto,
  type LaberintoConfig,
  type LaberintoDirection,
} from './logic';

function LaberintoGame({ level, api }: GameProps<LaberintoConfig>) {
  const config = level.config;
  const [maze] = useState(() => generateMaze(config));
  const [pos, setPos] = useState(maze.start);
  const [moves, setMoves] = useState(0);
  const [visited, setVisited] = useState<Set<number>>(() => new Set([maze.start]));
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [notice, setNotice] = useState<string | null>(null);

  const posRef = useRef(maze.start);
  const movesRef = useRef(0);
  const visitedRef = useRef<Set<number>>(new Set([maze.start]));
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const pointerRef = useRef<{ x: number; y: number; id: number } | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(
    (won: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      const now = performance.now();
      const elapsed = Math.min(config.timeLimitMs, Math.max(0, now - startedAtRef.current));
      const remainingMs = won ? Math.max(0, deadlineRef.current - now) : 0;
      const totalCells = maze.size * maze.size;
      const score = won
        ? scoreLaberinto({
            moves: movesRef.current,
            parMoves: maze.parMoves,
            remainingMs,
            timeLimitMs: config.timeLimitMs,
          })
        : partialLaberintoScore(visitedRef.current.size, totalCells);
      apiRef.current.finish({
        score,
        accuracy: won ? 100 : Math.round((visitedRef.current.size / totalCells) * 100),
        correct: won ? 1 : 0,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Movimientos', value: `${movesRef.current} (mínimo ${maze.parMoves})` },
          { label: 'Laberinto', value: `${maze.size}×${maze.size}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    },
    [config.timeLimitMs, maze.parMoves, maze.size],
  );
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(left);
      if (left <= 0) finishRef.current(false);
    };
    tick();
    intervalRef.current = window.setInterval(tick, 100);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, [config.timeLimitMs]);

  const showNotice = (text: string) => {
    setNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 1300);
  };

  const move = (dir: LaberintoDirection) => {
    if (finishedRef.current) return;
    const current = posRef.current;
    const next = canMove(maze, current, dir);
    if (next === null) {
      sfx.play('tick');
      showNotice('Hay una pared en esa dirección.');
      return;
    }
    const nextMoves = movesRef.current + 1;
    posRef.current = next;
    movesRef.current = nextMoves;
    setPos(next);
    setMoves(nextMoves);
    const nextVisited = new Set(visitedRef.current);
    nextVisited.add(next);
    visitedRef.current = nextVisited;
    setVisited(nextVisited);
    setNotice(null);
    sfx.play('click');
    if (next === maze.goal) {
      sfx.play('win');
      finishRef.current(true);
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
      let dir: LaberintoDirection | null = null;
      if (key === 'arrowup' || key === 'w') dir = 'up';
      else if (key === 'arrowdown' || key === 's') dir = 'down';
      else if (key === 'arrowleft' || key === 'a') dir = 'left';
      else if (key === 'arrowright' || key === 'd') dir = 'right';
      if (dir) {
        event.preventDefault();
        moveRef.current(dir);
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
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };

  const cells = useMemo(
    () =>
      Array.from({ length: maze.size * maze.size }, (_, index) => {
        const walls = maze.walls[index];
        return {
          index,
          north: Boolean(walls & 1),
          east: Boolean(walls & 2),
          south: Boolean(walls & 4),
          west: Boolean(walls & 8),
        };
      }),
    [maze],
  );

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore =
    remainingMs > 0
      ? scoreLaberinto({
          moves,
          parMoves: maze.parMoves,
          remainingMs,
          timeLimitMs: config.timeLimitMs,
        })
      : 0;
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area laberinto-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/ {maze.parMoves} mín.</span>
            </strong>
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

      <div className="laberinto-prompt-card">
        <span className="quiz-eyebrow">Laberinto</span>
        <p className="laberinto-prompt">
          <Route size={20} aria-hidden="true" /> Llegá a la estrella del rincón
        </p>
        <span className={`laberinto-notice ${notice ? 'is-bad' : ''}`} role="status" aria-live="polite">
          {notice ??
            `Movete con las flechas, WASD, los botones o deslizando el dedo. Camino más corto: ${maze.parMoves} pasos.`}
        </span>
      </div>

      <div
        className="laberinto-board"
        style={{ ['--n' as string]: maze.size } as CSSProperties}
        role="group"
        aria-label={`Laberinto de ${maze.size} por ${maze.size}. Llegá a la estrella.`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerRef.current = null;
        }}
      >
        {cells.map((cell) => {
          const isPos = cell.index === pos;
          const isGoal = cell.index === maze.goal;
          const classes = [
            'laberinto-cell',
            cell.north ? 'wall-n' : '',
            cell.east ? 'wall-e' : '',
            cell.south ? 'wall-s' : '',
            cell.west ? 'wall-w' : '',
            visited.has(cell.index) ? 'is-visited' : '',
            isPos ? 'is-pos' : '',
            isGoal ? 'is-goal' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={cell.index} className={classes}>
              {isGoal && <Star className="laberinto-goal" size={16} fill="currentColor" aria-hidden="true" />}
              {isPos && <span className="laberinto-player" aria-hidden="true" />}
            </div>
          );
        })}
      </div>

      <div className="laberinto-dpad" role="group" aria-label="Mover por el laberinto">
        <button type="button" onClick={() => move('up')} aria-label="Mover arriba">
          <ArrowUp size={20} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => move('left')} aria-label="Mover a la izquierda">
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => move('down')} aria-label="Mover abajo">
          <ArrowDown size={20} aria-hidden="true" />
        </button>
        <button type="button" onClick={() => move('right')} aria-label="Mover a la derecha">
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      </div>
      <p className="laberinto-hint">
        <Route size={14} aria-hidden="true" /> Teclas de flechas o W A S D, botones en pantalla o
        deslizá el dedo sobre el laberinto.
      </p>
    </div>
  );
}

const laberinto: GameDefinition<LaberintoConfig> = {
  id: 'laberinto',
  title: 'Laberinto',
  tagline: 'Encuentra la salida sin perderte por los pasillos.',
  description:
    'Guía el punto desde la esquina superior izquierda hasta la estrella de la meta. Los laberintos crecen de 5×5 a 13×13 y cada vez tienen más pasillos: cuantos menos rodeos des, más puntos ganás.',
  category: 'destreza',
  icon: Route,
  accent: '#7dd3fc',
  howTo: [
    'Movete con las flechas del teclado, las teclas W A S D, los botones en pantalla o deslizando el dedo.',
    'Las líneas oscuras son paredes: si intentás cruzarlas, el movimiento no cuenta.',
    'Llegá a la estrella antes de que se agote el tiempo; el recorrido más corto suma más puntos.',
  ],
  controls: ['Flechas o W A S D', 'Botones en pantalla', 'Deslizar el dedo'],
  tip: 'Si te perdés, retrocedé por donde viniste: las casillas visitadas quedan marcadas en celeste.',
  levels: LEVELS,
  Component: LaberintoGame,
};

export default laberinto;
