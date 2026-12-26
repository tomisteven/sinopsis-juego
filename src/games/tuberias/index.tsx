import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Waypoints } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  PIPE_E,
  PIPE_N,
  PIPE_S,
  PIPE_W,
  computeFlow,
  createTuberiasPuzzle,
  rotateMask,
  scoreTuberias,
  type TuberiasConfig,
} from './logic';

function PipeGlyph({ mask, flowing }: { mask: number; flowing: boolean }) {
  const paths: string[] = [];
  if (mask & PIPE_N) paths.push('M50 50 L50 4');
  if (mask & PIPE_E) paths.push('M50 50 L96 50');
  if (mask & PIPE_S) paths.push('M50 50 L50 96');
  if (mask & PIPE_W) paths.push('M50 50 L4 50');
  return (
    <svg
      viewBox="0 0 100 100"
      className={`tuberias-pipe ${flowing ? 'is-flowing' : ''}`}
      aria-hidden="true"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
      <circle cx="50" cy="50" r="14" />
    </svg>
  );
}

function TuberiasGame({ level, api }: GameProps<TuberiasConfig>) {
  const config = level.config;
  const [puzzle] = useState(() => createTuberiasPuzzle(config));
  const [board, setBoard] = useState<number[]>(puzzle.board);
  const [moves, setMoves] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const boardRef = useRef(board);
  const movesRef = useRef(0);
  const endedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const finishTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const finishRun = (finalMoves: number, delay = 0) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const score = scoreTuberias({ moves: finalMoves, parMoves: puzzle.parMoves });
      sfx.play('win');
      apiRef.current.finish({
        score,
        accuracy: 100,
        correct: 1,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Movimientos', value: `${finalMoves} (par ${puzzle.parMoves})` },
          { label: 'Grilla', value: `${config.size}×${config.size}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handleRotate = (index: number) => {
    if (endedRef.current) return;
    const next = [...boardRef.current];
    next[index] = rotateMask(next[index], 1);
    const nextMoves = movesRef.current + 1;
    boardRef.current = next;
    movesRef.current = nextMoves;
    setBoard(next);
    setMoves(nextMoves);
    sfx.play('tick');
    const flow = computeFlow(next, config.size, puzzle.startRow, puzzle.endRow);
    if (flow.solved) {
      setNotice('¡Agua conectada! La salida está recibiendo presión.');
      finishRun(nextMoves, 420);
    } else {
      setNotice(null);
    }
  };

  const flow = useMemo(
    () => computeFlow(board, config.size, puzzle.startRow, puzzle.endRow),
    [board, config.size, puzzle.startRow, puzzle.endRow],
  );
  const flowing = useMemo(() => new Set(flow.cells), [flow.cells]);
  const flowRatio = Math.min(1, flow.cells.length / (config.size * config.size));
  const endIndex = puzzle.endRow * config.size + (config.size - 1);

  return (
    <div className="play-area tuberias-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/ par {puzzle.parMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Con agua</span>
            <strong>{flow.cells.length}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Grilla</span>
            <strong>
              {config.size}×{config.size}
            </strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Casillas conectadas al agua"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(flowRatio * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${flowRatio * 100}%` }} />
        </div>
      </div>

      <div className="tuberias-prompt-card">
        <span className="quiz-eyebrow">
          <Waypoints size={14} aria-hidden="true" /> Tuberías
        </span>
        <p className="tuberias-prompt">
          {flow.solved ? '¡Circuito conectado!' : 'Llevá el agua desde la entrada 💧 hasta la salida 🚰'}
        </p>
        <span className={`tuberias-notice ${flow.solved ? 'is-ok' : ''}`} role="status" aria-live="polite">
          {notice ?? 'Tocá cualquier pieza para girarla 90° en sentido horario.'}
        </span>
      </div>

      <div className="tuberias-stage">
        <span
          className={`tuberias-marker tuberias-marker--in ${flow.cells.length > 0 ? 'is-active' : ''}`}
          style={{ top: `${((puzzle.startRow + 0.5) / config.size) * 100}%` }}
          aria-hidden="true"
        >
          💧
        </span>
        <span
          className={`tuberias-marker tuberias-marker--out ${flow.solved ? 'is-active' : ''}`}
          style={{ top: `${((puzzle.endRow + 0.5) / config.size) * 100}%` }}
          aria-hidden="true"
        >
          🚰
        </span>
        <div
          className={`tuberias-board tuberias-board--size-${config.size}`}
          style={{ ['--n' as string]: config.size } as CSSProperties}
          role="group"
          aria-label={`Grilla de tuberías de ${config.size} por ${config.size}. Entrada en fila ${puzzle.startRow + 1}, salida en fila ${puzzle.endRow + 1}.`}
        >
          {board.map((mask, index) => {
            const row = Math.floor(index / config.size);
            const col = index % config.size;
            const isFlowing = flowing.has(index);
            const classes = [
              'tuberias-cell',
              isFlowing ? 'is-flowing' : '',
              index === puzzle.path[0] ? 'is-inlet' : '',
              index === endIndex ? 'is-outlet' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={index}
                type="button"
                className={classes}
                onClick={() => handleRotate(index)}
                disabled={endedRef.current}
                aria-label={`Tubería fila ${row + 1}, columna ${col + 1}${isFlowing ? ', con agua' : ''}. Girar 90 grados.`}
              >
                <PipeGlyph mask={mask} flowing={isFlowing} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="tuberias-actions">
        <span className="tuberias-hint">
          Cada toque gira una pieza. Las piezas celestes ya están conectadas al agua; las violetas
          todavía no. Si te trabás, usá Reiniciar en la barra superior.
        </span>
      </div>
    </div>
  );
}

const tuberias: GameDefinition<TuberiasConfig> = {
  id: 'tuberias',
  title: 'Tuberías',
  tagline: 'Girá las piezas y conectá el agua desde la entrada hasta la salida.',
  description:
    'Un puzzle de cañerías para pensar cada giro: tocá las piezas para rotarlas y armá un camino continuo de agua entre la entrada y la salida. Las grillas crecen de 4×4 a 8×8 y las piezas de adorno te obligan a elegir bien qué girar.',
  category: 'estrategia',
  icon: Waypoints,
  accent: '#5cd6ff',
  howTo: [
    'La entrada de agua está a la izquierda (💧) y la salida a la derecha (🚰).',
    'Tocá una tubería para girarla 90° en sentido horario. Las piezas con agua se iluminan en celeste.',
    'Conectá un camino continuo desde la entrada hasta la salida. Cuantos menos giros uses respecto del par, más puntos ganás.',
  ],
  controls: ['Tocar una tubería para girar', 'Botón Reiniciar', 'Ratón o pantalla táctil'],
  tip: 'Empezá desde la entrada y seguí el camino pieza por pieza. Si una tubería tiene tres salidas, fijate cuál de las dos ramas llega realmente a la salida antes de girarla.',
  levels: LEVELS,
  Component: TuberiasGame,
};

export default tuberias;
