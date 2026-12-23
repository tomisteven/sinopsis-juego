import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Combine,
} from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatClock } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  createInitialBoard,
  fusionProgress,
  hasMoves,
  maxTile,
  moveFusion,
  scoreFusion,
  spawnTile,
  tileExponent,
  type FusionConfig,
  type FusionDirection,
} from './logic';

const LEVELS: LevelDefinition<FusionConfig>[] = [
  {
    id: 1,
    name: 'Chispa',
    difficulty: 'Fácil',
    summary: 'Tablero 3×3 y primera meta: llega a 16. Ochenta movimientos de margen.',
    config: { size: 3, target: 16, maxMoves: 80, parMoves: 18, fourChance: 0.1 },
    targets: [450, 620, 800],
  },
  {
    id: 2,
    name: 'Treinta y dos',
    difficulty: 'Fácil',
    summary: 'El mismo 3×3, ahora con meta 32 y 100 movimientos.',
    config: { size: 3, target: 32, maxMoves: 100, parMoves: 28, fourChance: 0.1 },
    targets: [450, 630, 810],
  },
  {
    id: 3,
    name: 'Sesenta y cuatro',
    difficulty: 'Medio',
    summary: 'Salta al tablero 4×4 y consigue la ficha 64 en menos de 150 movimientos.',
    config: { size: 4, target: 64, maxMoves: 150, parMoves: 45, fourChance: 0.1 },
    targets: [450, 640, 820],
  },
  {
    id: 4,
    name: 'Ciento veintiocho',
    difficulty: 'Medio',
    summary: '4×4 con meta 128. Empieza a planificar esquinas y filas.',
    config: { size: 4, target: 128, maxMoves: 180, parMoves: 65, fourChance: 0.1 },
    targets: [450, 650, 830],
  },
  {
    id: 5,
    name: 'Doscientos cincuenta y seis',
    difficulty: 'Medio',
    summary: 'La ficha 256 te espera en el centro de un 4×4. 210 movimientos.',
    config: { size: 4, target: 256, maxMoves: 210, parMoves: 85, fourChance: 0.1 },
    targets: [460, 660, 840],
  },
  {
    id: 6,
    name: 'Quinientos doce',
    difficulty: 'Difícil',
    summary: 'Meta 512 en 4×4. Aparecen más fichas 4 para acelerar el tablero.',
    config: { size: 4, target: 512, maxMoves: 240, parMoves: 110, fourChance: 0.15 },
    targets: [460, 670, 850],
  },
  {
    id: 7,
    name: 'Mil veinticuatro',
    difficulty: 'Difícil',
    summary: 'Consigue 1024 en 280 movimientos. El orden empieza a ser crítico.',
    config: { size: 4, target: 1024, maxMoves: 280, parMoves: 140, fourChance: 0.15 },
    targets: [470, 680, 850],
  },
  {
    id: 8,
    name: 'Dos mil cuarenta y ocho',
    difficulty: 'Experto',
    summary: 'El gran clásico: llega a 2048 en un 4×4 con 380 movimientos.',
    config: { size: 4, target: 2048, maxMoves: 380, parMoves: 190, fourChance: 0.1 },
    targets: [470, 690, 860],
  },
  {
    id: 9,
    name: 'Tablero gigante',
    difficulty: 'Experto',
    summary: '2048 sobre un tablero 5×5 con más espacio, más fichas 4 y 340 movimientos.',
    config: { size: 5, target: 2048, maxMoves: 340, parMoves: 240, fourChance: 0.2 },
    targets: [480, 700, 870],
  },
  {
    id: 10,
    name: 'Fusión definitiva',
    difficulty: 'Maestro',
    summary: 'Meta 4096 en 5×5 con 480 movimientos. La prueba definitiva de planificación.',
    config: { size: 5, target: 4096, maxMoves: 480, parMoves: 320, fourChance: 0.25 },
    targets: [480, 710, 880],
  },
];

const TILE_COLORS: Record<number, { background: string; color: string; boxShadow?: string }> = {
  2: { background: '#212b3d', color: '#cbd5e1' },
  4: { background: '#2b3b54', color: '#e2e8f0' },
  8: { background: '#0e7490', color: '#ecfeff' },
  16: { background: '#0891b2', color: '#ecfeff' },
  32: { background: '#4f46e5', color: '#eef2ff' },
  64: { background: '#7c3aed', color: '#f5f3ff' },
  128: { background: '#a21caf', color: '#fdf4ff' },
  256: { background: '#db2777', color: '#fff1f2' },
  512: { background: '#e11d48', color: '#fff1f2' },
  1024: { background: '#ea580c', color: '#fff7ed' },
  2048: { background: '#f59e0b', color: '#221500', boxShadow: '0 0 24px rgba(245, 158, 11, 0.5)' },
  4096: { background: '#facc15', color: '#221500', boxShadow: '0 0 28px rgba(250, 204, 21, 0.55)' },
  8192: { background: '#fb7185', color: '#25070c', boxShadow: '0 0 28px rgba(251, 113, 133, 0.55)' },
};

function tileStyle(value: number): CSSProperties {
  const palette = TILE_COLORS[value] ?? {
    background: '#f472b6',
    color: '#22071a',
    boxShadow: '0 0 24px rgba(244, 114, 182, 0.5)',
  };
  return {
    background: palette.background,
    color: palette.color,
    boxShadow: palette.boxShadow ?? 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  };
}

interface FusionAnim {
  spawn: number | null;
  merged: number[];
  tick: number;
}

function FusionGame({ level, api }: GameProps<FusionConfig>) {
  const config = level.config;
  const [board, setBoard] = useState<number[]>(() => createInitialBoard(config));
  const [moves, setMoves] = useState(0);
  const [merges, setMerges] = useState(0);
  const [anim, setAnim] = useState<FusionAnim>({ spawn: null, merged: [], tick: 0 });

  const boardRef = useRef(board);
  const movesRef = useRef(0);
  const mergesRef = useRef(0);
  const tickRef = useRef(0);
  const endedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const finishTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const tryMoveRef = useRef<(direction: FusionDirection) => void>(() => {});

  useEffect(() => {
    startedAtRef.current = performance.now();
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const finishRun = (won: boolean, reason: 'target' | 'moves' | 'blocked', delay = 0) => {
    if (endedRef.current) return;
    endedRef.current = true;

    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const highest = maxTile(boardRef.current);
      const score = scoreFusion({
        won,
        moves: movesRef.current,
        maxMoves: config.maxMoves,
        parMoves: config.parMoves,
        maxTile: highest,
        target: config.target,
      });
      const targetExp = tileExponent(config.target);
      const reachedExp = Math.min(targetExp, tileExponent(Math.max(2, highest)));
      api.finish({
        score,
        accuracy: targetExp > 0 ? (reachedExp / targetExp) * 100 : 0,
        correct: won ? targetExp : reachedExp,
        total: targetExp,
        durationMs: elapsed,
        details: [
          { label: 'Ficha máxima', value: `${highest}` },
          { label: 'Movimientos', value: `${movesRef.current}/${config.maxMoves}` },
          won
            ? { label: 'Tiempo', value: formatClock(elapsed) }
            : {
                label: 'Estado',
                value: reason === 'moves' ? 'Sin movimientos' : 'Tablero bloqueado',
              },
        ],
      });
    };

    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const tryMove = (direction: FusionDirection) => {
    if (endedRef.current) return;
    const result = moveFusion(boardRef.current, config.size, direction);
    if (!result.moved) return;

    tickRef.current += 1;
    const tick = tickRef.current;
    const nextMoves = movesRef.current + 1;
    movesRef.current = nextMoves;
    setMoves(nextMoves);
    mergesRef.current += result.merges;
    setMerges(mergesRef.current);

    let nextBoard = result.board;

    if (maxTile(nextBoard) >= config.target) {
      boardRef.current = nextBoard;
      setBoard(nextBoard);
      setAnim({ spawn: null, merged: result.mergedIndices, tick });
      sfx.play('match');
      finishRun(true, 'target', 340);
      return;
    }

    if (nextMoves >= config.maxMoves) {
      boardRef.current = nextBoard;
      setBoard(nextBoard);
      setAnim({ spawn: null, merged: result.mergedIndices, tick });
      sfx.play(result.merges > 0 ? 'select' : 'click');
      finishRun(false, 'moves');
      return;
    }

    const spawned = spawnTile(nextBoard, config.fourChance);
    nextBoard = spawned.board;
    boardRef.current = nextBoard;
    setBoard(nextBoard);
    setAnim({ spawn: spawned.index, merged: result.mergedIndices, tick });
    sfx.play(result.merges > 0 ? 'select' : 'click');

    if (!hasMoves(nextBoard, config.size)) {
      finishRun(false, 'blocked', 320);
    }
  };
  tryMoveRef.current = tryMove;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const key = event.key.toLowerCase();
      let direction: FusionDirection | null = null;
      if (key === 'arrowup' || key === 'w') direction = 'up';
      else if (key === 'arrowdown' || key === 's') direction = 'down';
      else if (key === 'arrowleft' || key === 'a') direction = 'left';
      else if (key === 'arrowright' || key === 'd') direction = 'right';
      if (!direction) return;
      event.preventDefault();
      tryMoveRef.current(direction);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Captura opcional: el gesto funciona igualmente si el navegador la rechaza. */
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) tryMove(dx > 0 ? 'right' : 'left');
    else tryMove(dy > 0 ? 'down' : 'up');
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const highest = maxTile(board);
  const progress = fusionProgress(highest, config.target);
  const movesLeft = config.maxMoves - moves;

  return (
    <div className="play-area f2048-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Ficha</span>
            <strong>
              {highest}
              <span className="hud-chip__muted">/ {config.target}</span>
            </strong>
          </div>
          <div className={`hud-chip ${movesLeft <= 5 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">
              <span className="hud-chip__label-long">Movimientos</span>
              <span className="hud-chip__label-short">Movs.</span>
            </span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/ {config.maxMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Fusiones</span>
            <strong>{merges}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Progreso hasta la ficha objetivo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div
        className={`f2048-board f2048-board--size-${config.size}`}
        style={{ ['--n' as string]: config.size } as CSSProperties}
        role="group"
        aria-label={`Tablero de 2048 de ${config.size} por ${config.size}. Meta: ficha ${config.target}.`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {board.map((value, index) => {
          const isMerged = anim.merged.includes(index);
          const isSpawn = anim.spawn === index;
          return (
            <div key={index} className={`f2048-cell ${value === 0 ? 'is-empty' : ''}`}>
              {value > 0 && (
                <div
                  className={`f2048-tile f2048-tile--${value}`}
                  style={tileStyle(value)}
                  aria-label={`Ficha ${value}`}
                >
                  <span
                    key={`${anim.tick}-${isMerged ? 'm' : ''}${isSpawn ? 's' : ''}`}
                    className={isMerged ? 'is-merged' : isSpawn ? 'is-spawn' : undefined}
                    aria-hidden="true"
                  >
                    {value}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="f2048-controls">
        <div className="f2048-dpad" role="group" aria-label="Controles de movimiento">
          <span aria-hidden="true" />
          <button type="button" onClick={() => tryMove('up')} aria-label="Mover arriba">
            <ArrowUp size={18} aria-hidden="true" />
          </button>
          <span aria-hidden="true" />
          <button type="button" onClick={() => tryMove('left')} aria-label="Mover a la izquierda">
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => tryMove('down')} aria-label="Mover abajo">
            <ArrowDown size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => tryMove('right')} aria-label="Mover a la derecha">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="f2048-help">
          <p>
            <strong>Une números iguales</strong> para duplicarlos y llega a{' '}
            <strong>{config.target}</strong> antes de quedarte sin movimientos.
          </p>
          <p className="f2048-help__keys">
            <kbd>←</kbd> <kbd>↑</kbd> <kbd>↓</kbd> <kbd>→</kbd> o <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd>{' '}
            <kbd>D</kbd> · También deslizando el dedo
          </p>
        </div>
      </div>
    </div>
  );
}

const fusion2048: GameDefinition<FusionConfig> = {
  id: 'fusion-2048',
  title: '2048 Fusión',
  tagline: 'Desliza, une fichas iguales y multiplica su valor.',
  description:
    'El clásico puzzle de fusión numérica: mueve todas las fichas en una dirección y las parejas iguales se duplican. Desde tableros 3×3 hasta el 5×5 con meta 4096, diez niveles para exprimir tu planificación.',
  category: 'numeros',
  icon: Combine,
  accent: '#ffc857',
  howTo: [
    'Desliza el tablero con las flechas, W A S D, los botones de dirección o deslizando el dedo.',
    'Todas las fichas se mueven a la vez. Si dos fichas con el mismo número chocan, se fusionan en una con el doble de valor (solo una fusión por ficha y movimiento).',
    'Tras cada movimiento válido aparece una ficha nueva (2 o 4). Consigue la ficha objetivo antes de agotar los movimientos o quedarte sin jugadas posibles.',
  ],
  controls: ['Flechas o W A S D', 'Botones de dirección', 'Deslizar el dedo'],
  tip: 'Mantén la ficha más grande en una esquina y construye filas ordenadas a su alrededor. Evita mover la esquina grande salvo que sea imprescindible.',
  levels: LEVELS,
  Component: FusionGame,
};

export default fusion2048;
