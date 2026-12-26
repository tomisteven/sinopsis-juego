import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Lightbulb } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  countLit,
  createLucesPuzzle,
  isAllOff,
  scoreLuces,
  toggleLight,
  type LucesConfig,
} from './logic';

function LucesGame({ level, api }: GameProps<LucesConfig>) {
  const config = level.config;
  const [initialBoard] = useState<number[]>(() => createLucesPuzzle(config).board);
  const [board, setBoard] = useState<number[]>(initialBoard);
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

  const finishRun = (won: boolean, snapshot: { board: number[]; moves: number }, delay = 0) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const total = config.size * config.size;
      const lit = countLit(snapshot.board);
      const off = total - lit;
      const score = scoreLuces({
        won,
        moves: snapshot.moves,
        parMoves: config.presses,
        maxMoves: config.maxMoves,
        lit,
        total,
      });
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: Math.round((off / total) * 100),
        correct: off,
        total,
        durationMs: elapsed,
        details: [
          { label: 'Luces apagadas', value: `${off} / ${total}` },
          { label: 'Toques', value: `${snapshot.moves} (par ${config.presses})` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handleCell = (index: number) => {
    if (endedRef.current) return;
    const next = toggleLight(boardRef.current, config.size, index, config.pattern);
    const nextMoves = movesRef.current + 1;
    boardRef.current = next;
    movesRef.current = nextMoves;
    setBoard(next);
    setMoves(nextMoves);
    sfx.play('flip');

    if (isAllOff(next)) {
      setNotice('¡Apagón total! Todas las luces quedaron apagadas.');
      finishRun(true, { board: next, moves: nextMoves }, 360);
    } else if (nextMoves >= config.maxMoves) {
      setNotice('Se acabaron los toques: todavía quedaban luces encendidas.');
      finishRun(false, { board: next, moves: nextMoves }, 300);
    } else {
      setNotice(null);
    }
  };

  const total = config.size * config.size;
  const lit = countLit(board);
  const off = total - lit;
  const progress = off / total;
  const patternLong =
    config.pattern === 'plus'
      ? 'la casilla y sus vecinas de arriba, abajo, izquierda y derecha'
      : 'la casilla y sus cuatro vecinas en diagonal';

  return (
    <div className="play-area luces-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Apagadas</span>
            <strong>
              {off}
              <span className="hud-chip__muted">/ {total}</span>
            </strong>
          </div>
          <div className={`hud-chip ${config.maxMoves - moves <= 2 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Toques</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/ {config.maxMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Par</span>
            <strong>{config.presses}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Luces apagadas"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="luces-prompt-card">
        <span className="quiz-eyebrow">
          <Lightbulb size={14} aria-hidden="true" /> Luces Locas
        </span>
        <p className="luces-prompt">
          {off === total ? '¡Todo apagado!' : `Apagá las ${total} luces del tablero`}
        </p>
        <span className={`luces-notice ${notice ? 'is-flash' : ''}`} role="status" aria-live="polite">
          {notice ?? `Cada toque cambia ${patternLong}.`}
        </span>
      </div>

      <div
        className={`luces-board luces-board--size-${config.size} ${
          config.pattern === 'diagonal' ? 'is-diagonal' : ''
        }`}
        style={{ ['--n' as string]: config.size } as CSSProperties}
        role="group"
        aria-label={`Tablero de luces de ${config.size} por ${config.size}`}
      >
        {board.map((value, index) => {
          const row = Math.floor(index / config.size) + 1;
          const col = (index % config.size) + 1;
          const isLit = value === 1;
          return (
            <button
              key={index}
              type="button"
              className={`luces-cell ${isLit ? 'is-lit' : 'is-off'}`}
              onClick={() => handleCell(index)}
              disabled={endedRef.current}
              aria-label={`Luz fila ${row}, columna ${col}: ${isLit ? 'encendida' : 'apagada'}`}
              aria-pressed={isLit}
            >
              <Lightbulb className="luces-icon" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="luces-actions">
        <span className="luces-hint">
          {config.pattern === 'plus'
            ? 'Patrón cruz: se cambian la casilla y sus vecinas directas.'
            : 'Patrón diagonal: se cambian la casilla y sus cuatro esquinas.'}{' '}
          Tocá una casilla dos veces y se deshace.
        </span>
      </div>
    </div>
  );
}

const lucesLocas: GameDefinition<LucesConfig> = {
  id: 'luces-locas',
  title: 'Luces Locas',
  tagline: 'Apagá todas las luces tocando casillas que cambian a sus vecinas.',
  description:
    'Un rompecabezas de luces y patrones: cada toque invierte la casilla y algunas vecinas. El objetivo es dejar todo apagado, pero cada jugada enciende y apaga en cadena. Grillas de 3×3 a 5×5, con patrones en cruz y en diagonal, par de toques y margen limitado.',
  category: 'logica',
  icon: Lightbulb,
  accent: '#ffd84d',
  howTo: [
    'Tocá una luz para cambiar su estado y el de las casillas que indica el patrón del nivel.',
    'En los niveles de patrón cruz también cambian las vecinas de arriba, abajo, izquierda y derecha; en los de patrón diagonal, las cuatro esquinas.',
    'Apagá todas las luces antes de quedarte sin toques. Cada casilla puede tocarse más de una vez, pero dos toques seguidos se cancelan.',
  ],
  controls: ['Tocar las luces', 'Botón Reiniciar', 'Ratón o pantalla táctil'],
  tip: 'Empezá por las esquinas y los bordes: las luces del borde afectan a menos casillas. Si una luz queda encendida en una esquina, probá tocar una vecina en lugar de insistir con la misma.',
  levels: LEVELS,
  Component: LucesGame,
};

export default lucesLocas;
