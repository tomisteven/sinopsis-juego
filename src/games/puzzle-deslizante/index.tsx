import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Blocks, Clock } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatClock } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  countPlaced,
  generateScramble,
  getMovableTiles,
  isSolved,
  partialDeslizanteScore,
  scoreDeslizante,
  slideTile,
  type DeslizanteConfig,
  type SlideDirection,
} from './logic';

const LEVELS: LevelDefinition<DeslizanteConfig>[] = [
  {
    id: 1,
    name: 'Ocho en orden',
    difficulty: 'Fácil',
    summary: 'Puzzle 3×3 con un desorden suave. 2 minutos y hasta 60 movimientos.',
    config: {
      size: 3,
      timeLimitMs: 120_000,
      maxMoves: 60,
      parMoves: 14,
      scrambleMoves: 10,
      minManhattan: 5,
    },
    targets: [400, 620, 800],
  },
  {
    id: 2,
    name: 'Piezas sueltas',
    difficulty: 'Fácil',
    summary: 'El mismo 3×3, ahora con un desorden más profundo. 100 segundos y 50 movimientos.',
    config: {
      size: 3,
      timeLimitMs: 100_000,
      maxMoves: 50,
      parMoves: 24,
      scrambleMoves: 20,
      minManhattan: 9,
    },
    targets: [420, 640, 820],
  },
  {
    id: 3,
    name: 'Crono de cristal',
    difficulty: 'Medio',
    summary: '3×3 bien revuelto y solo 75 segundos. Planifica antes de deslizar.',
    config: {
      size: 3,
      timeLimitMs: 75_000,
      maxMoves: 45,
      parMoves: 28,
      scrambleMoves: 24,
      minManhattan: 11,
    },
    targets: [440, 660, 830],
  },
  {
    id: 4,
    name: 'El quince',
    difficulty: 'Difícil',
    summary: 'Salta al 4×4: coloca del 1 al 15. 4 minutos y hasta 110 movimientos.',
    config: {
      size: 4,
      timeLimitMs: 240_000,
      maxMoves: 110,
      parMoves: 52,
      scrambleMoves: 30,
      minManhattan: 16,
    },
    targets: [400, 620, 800],
  },
  {
    id: 5,
    name: 'Quince exprés',
    difficulty: 'Maestro',
    summary: '4×4 contrarreloj: 3 minutos y 90 movimientos para resolver el quince.',
    config: {
      size: 4,
      timeLimitMs: 180_000,
      maxMoves: 90,
      parMoves: 46,
      scrambleMoves: 32,
      minManhattan: 18,
    },
    targets: [420, 640, 820],
  },
];

function PuzzleDeslizanteGame({ level, api }: GameProps<DeslizanteConfig>) {
  const config = level.config;
  const size = config.size;
  const totalTiles = size * size - 1;

  const [tiles, setTiles] = useState<number[]>(() => generateScramble(config));
  const [moves, setMoves] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const tilesRef = useRef(tiles);
  const movesRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const intervalRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const swipeGuardRef = useRef(false);
  const swipeGuardTimerRef = useRef<number | null>(null);
  const moveTileRef = useRef<(tileIndex: number) => void>(() => {});
  const moveDirectionRef = useRef<(direction: SlideDirection) => void>(() => {});

  const finishNow = useCallback(
    (won: boolean, reason: 'solved' | 'time' | 'moves') => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      const elapsed = Math.min(
        config.timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      const placed = countPlaced(tilesRef.current);
      const remainingMs = Math.max(0, config.timeLimitMs - elapsed);
      const score = won
        ? scoreDeslizante({
            moves: movesRef.current,
            maxMoves: config.maxMoves,
            parMoves: config.parMoves,
            remainingMs,
            timeLimitMs: config.timeLimitMs,
          })
        : partialDeslizanteScore(placed, totalTiles);
      api.finish({
        score,
        accuracy: won ? 100 : (placed / totalTiles) * 100,
        correct: won ? totalTiles : placed,
        total: totalTiles,
        durationMs: elapsed,
        details: [
          { label: 'Movimientos', value: `${movesRef.current}/${config.maxMoves}` },
          won
            ? { label: 'Tiempo', value: formatClock(elapsed) }
            : { label: 'Fichas colocadas', value: `${placed}/${totalTiles}` },
          ...(won
            ? []
            : [
                {
                  label: 'Estado',
                  value: reason === 'time' ? 'Tiempo agotado' : 'Sin movimientos',
                },
              ]),
        ],
      });
    },
    [api, config.maxMoves, config.parMoves, config.timeLimitMs, totalTiles],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) finishNow(false, 'time');
    };
    tick();
    intervalRef.current = window.setInterval(tick, 100);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, [config.timeLimitMs, finishNow]);

  const moveTile = (tileIndex: number) => {
    if (finishedRef.current) return;
    const current = tilesRef.current;
    if (!getMovableTiles(current, size).includes(tileIndex)) return;

    const next = slideTile(current, size, tileIndex);
    tilesRef.current = next;
    setTiles(next);
    movesRef.current += 1;
    const nextMoves = movesRef.current;
    setMoves(nextMoves);

    if (isSolved(next)) {
      sfx.play('match');
      finishNow(true, 'solved');
      return;
    }

    if (nextMoves >= config.maxMoves) {
      sfx.play('wrong');
      finishNow(false, 'moves');
      return;
    }

    sfx.play('click');
  };
  moveTileRef.current = moveTile;

  const moveInDirection = (direction: SlideDirection) => {
    if (finishedRef.current) return;
    const blank = tilesRef.current.indexOf(0);
    if (blank === -1) return;
    const row = Math.floor(blank / size);
    const col = blank % size;
    let target = -1;
    if (direction === 'up' && row < size - 1) target = blank + size;
    else if (direction === 'down' && row > 0) target = blank - size;
    else if (direction === 'left' && col < size - 1) target = blank + 1;
    else if (direction === 'right' && col > 0) target = blank - 1;
    if (target >= 0) moveTileRef.current(target);
  };
  moveDirectionRef.current = moveInDirection;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const key = event.key.toLowerCase();
      let direction: SlideDirection | null = null;
      if (key === 'arrowup' || key === 'w') direction = 'up';
      else if (key === 'arrowdown' || key === 's') direction = 'down';
      else if (key === 'arrowleft' || key === 'a') direction = 'left';
      else if (key === 'arrowright' || key === 'd') direction = 'right';

      if (direction) {
        event.preventDefault();
        moveDirectionRef.current(direction);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(
    () => () => {
      if (swipeGuardTimerRef.current !== null) window.clearTimeout(swipeGuardTimerRef.current);
    },
    [],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

    // Un gesto de deslizar no debe activar además el click de la ficha de origen.
    swipeGuardRef.current = true;
    if (swipeGuardTimerRef.current !== null) window.clearTimeout(swipeGuardTimerRef.current);
    swipeGuardTimerRef.current = window.setTimeout(() => {
      swipeGuardTimerRef.current = null;
      swipeGuardRef.current = false;
    }, 140);

    if (Math.abs(dx) > Math.abs(dy)) moveInDirection(dx > 0 ? 'right' : 'left');
    else moveInDirection(dy > 0 ? 'down' : 'up');
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const movesLeft = config.maxMoves - moves;
  const movable = new Set(getMovableTiles(tiles, size));

  return (
    <div className="play-area slide-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className={`hud-chip ${movesLeft <= 5 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/{config.maxMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Par</span>
            <strong>
              {config.parMoves} <span className="hud-chip__muted">movs.</span>
            </strong>
          </div>
          <div className={`hud-chip hud-chip--time ${isLow ? 'is-low' : ''}`}>
            <Clock size={15} aria-hidden="true" />
            <strong>{formatClock(timeLeftMs)}</strong>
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

      <div
        className={`slide-board slide-board--size-${size}`}
        style={{ ['--n' as string]: size } as CSSProperties}
        role="group"
        aria-label={`Puzzle deslizante de ${size} por ${size}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {tiles.map((value, index) => {
          if (value === 0) {
            return <div key="blank" className="slide-blank" aria-hidden="true" />;
          }
          const isMovable = movable.has(index);
          const isPlaced = value === index + 1;
          return (
            <button
              key={value}
              type="button"
              className={`slide-tile ${isMovable ? 'is-movable' : ''} ${isPlaced ? 'is-placed' : ''}`}
              onClick={() => {
                if (swipeGuardRef.current) return;
                moveTile(index);
              }}
              disabled={!isMovable}
              aria-label={`Ficha ${value}${isPlaced ? ', en su sitio' : ''}${
                isMovable ? ', se puede mover' : ''
              }`}
            >
              {value}
            </button>
          );
        })}
      </div>

      <p className="slide-help">
        Ordena las fichas del <strong>1</strong> al <strong>{totalTiles}</strong> deslizándolas hacia
        el hueco. Desliza el dedo, toca una ficha o usa las <kbd>flechas</kbd>. Usar menos de{' '}
        {config.parMoves} movimientos te da el máximo bonus.
      </p>
    </div>
  );
}

const puzzleDeslizante: GameDefinition<DeslizanteConfig> = {
  id: 'puzzle-deslizante',
  title: 'Puzzle Deslizante',
  tagline: 'Un hueco, quince fichas y una sola solución.',
  description:
    'El clásico rompecabezas de deslizamiento, del 8-puzzle al difícil 15-puzzle. Cada movimiento es legal y cada tablero tiene solución garantizada. Planifica la ruta, coloca las fichas en orden y hazlo antes de agotar movimientos o tiempo.',
  category: 'logica',
  icon: Blocks,
  accent: '#e879f9',
  howTo: [
    'Solo puedes deslizar al hueco las fichas que están justo arriba, abajo, a la izquierda o a la derecha.',
    'Toca una ficha movible, desliza el dedo en la dirección deseada o usa las flechas del teclado.',
    'Ordena las fichas del 1 al 8 (o del 1 al 15) con el hueco al final. Cuantos menos movimientos uses y más tiempo te sobre, mayor será tu puntuación.',
  ],
  controls: ['Toca una ficha', 'Desliza el dedo', 'Flechas o W A S D'],
  tip: 'Empieza resolviendo la primera fila y luego la primera columna; evita deshacer constantemente los mismos movimientos. Antes de mover, pregúntate qué ficha quieres dejar colocada.',
  levels: LEVELS,
  Component: PuzzleDeslizanteGame,
};

export default puzzleDeslizante;
