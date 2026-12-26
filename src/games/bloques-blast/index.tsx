import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Blocks, Sparkles } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { mulberry32 } from '../../lib/random';
import { LEVELS } from './levels';
import {
  EMPTY_BLOCK,
  anchorTopLeft,
  canPlace,
  emptyBlocksBoard,
  generatePlayableHand,
  hasAnyPlacement,
  pieceBounds,
  placePiece,
  scoreBloques,
  type BloquesConfig,
  type Piece,
} from './logic';

const BLOCK_COLORS = [
  { color: '#ff6b9d', glow: 'rgba(255, 107, 157, 0.5)' },
  { color: '#ffd166', glow: 'rgba(255, 209, 102, 0.48)' },
  { color: '#5eead4', glow: 'rgba(94, 234, 212, 0.48)' },
  { color: '#b388ff', glow: 'rgba(179, 136, 255, 0.5)' },
  { color: '#5cb8ff', glow: 'rgba(92, 184, 255, 0.5)' },
  { color: '#ffa45c', glow: 'rgba(255, 164, 92, 0.5)' },
];

function PiecePreview({ piece, compact = false }: { piece: Piece; compact?: boolean }) {
  const bounds = pieceBounds(piece);
  const filled = new Set(piece.cells.map(([row, col]) => `${row}-${col}`));
  const palette = BLOCK_COLORS[piece.color % BLOCK_COLORS.length];
  return (
    <span
      className={`bloques-preview ${compact ? 'is-compact' : ''}`}
      style={
        {
          ['--cols' as string]: bounds.cols,
          ['--rows' as string]: bounds.rows,
          ['--bc' as string]: palette.color,
          ['--bglow' as string]: palette.glow,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {Array.from({ length: bounds.rows * bounds.cols }, (_, index) => {
        const row = Math.floor(index / bounds.cols);
        const col = index % bounds.cols;
        return <span key={index} className={filled.has(`${row}-${col}`) ? 'is-on' : ''} />;
      })}
    </span>
  );
}

function BloquesGame({ level, api }: GameProps<BloquesConfig>) {
  const config = level.config;
  const rngRef = useRef(mulberry32(config.seed + 97));
  const [board, setBoard] = useState<number[]>(() => emptyBlocksBoard(config.size));
  const [hand, setHand] = useState<Piece[]>(() =>
    generatePlayableHand(emptyBlocksBoard(config.size), config, rngRef.current),
  );
  const [selected, setSelected] = useState<number | null>(0);
  const [handsUsed, setHandsUsed] = useState(0);
  const [lines, setLines] = useState(0);
  const [points, setPoints] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const boardRef = useRef(board);
  const handRef = useRef(hand);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const endedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const finishTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flashNotice = (text: string) => {
    setNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 1700);
  };

  const finishRun = (
    won: boolean,
    snapshot: { lines: number; points: number; remainingCapacity: number; handsUsed: number },
    delay = 0,
  ) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const score = scoreBloques({
        won,
        lines: snapshot.lines,
        targetLines: config.targetLines,
        remainingCapacity: snapshot.remainingCapacity,
        totalCapacity: config.hands * 3,
      });
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: Math.min(100, Math.round((snapshot.lines / config.targetLines) * 100)),
        correct: Math.min(snapshot.lines, config.targetLines),
        total: config.targetLines,
        durationMs: elapsed,
        details: [
          { label: 'Líneas', value: `${snapshot.lines} / ${config.targetLines}` },
          { label: 'Puntos', value: `${snapshot.points}` },
          { label: 'Manos usadas', value: `${Math.min(snapshot.handsUsed, config.hands)} / ${config.hands}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handlePiece = (index: number) => {
    if (endedRef.current) return;
    setSelected(index);
    sfx.play('select');
  };

  const handleCell = (row: number, col: number) => {
    if (endedRef.current) return;
    const activeIndex = selectedRef.current;
    if (activeIndex === null) {
      flashNotice('Elegí una pieza de la bandeja.');
      return;
    }
    const currentHand = handRef.current;
    const piece = currentHand[activeIndex];
    if (!piece) return;

    const topLeft = anchorTopLeft(piece, row, col, config.size);
    if (!canPlace(boardRef.current, config.size, piece, topLeft.row, topLeft.col)) {
      flashNotice('Esta pieza no entra ahí. Probá otra casilla.');
      sfx.play('tick');
      return;
    }

    const placed = placePiece(
      boardRef.current,
      config.size,
      piece,
      topLeft.row,
      topLeft.col,
    );
    const nextHand = currentHand.filter((_, index) => index !== activeIndex);
    const nextLines = lines + placed.linesCleared;
    const nextPoints = points + placed.pointsGained;
    let nextHandsUsed = handsUsed;
    let nextBoard = placed.board;
    let nextAvailableHand = nextHand;

    if (placed.linesCleared > 0) {
      sfx.play('match');
      flashNotice(
        placed.linesCleared > 1
          ? `¡${placed.linesCleared} líneas a la vez! +${placed.pointsGained} puntos.`
          : `¡Línea completa! +${placed.pointsGained} puntos.`,
      );
    } else {
      sfx.play('click');
    }

    const capacityAfterWin =
      (config.hands - nextHandsUsed) * 3 - (3 - nextAvailableHand.length);
    if (nextLines >= config.targetLines) {
      boardRef.current = nextBoard;
      handRef.current = nextAvailableHand;
      setBoard(nextBoard);
      setHand(nextAvailableHand);
      setLines(nextLines);
      setPoints(nextPoints);
      setSelected(null);
      finishRun(
        true,
        { lines: nextLines, points: nextPoints, remainingCapacity: capacityAfterWin, handsUsed: nextHandsUsed },
        340,
      );
      return;
    }

    if (nextHand.length === 0) {
      nextHandsUsed += 1;
      if (nextHandsUsed >= config.hands) {
        boardRef.current = nextBoard;
        handRef.current = [];
        setBoard(nextBoard);
        setHand([]);
        setHandsUsed(nextHandsUsed);
        setLines(nextLines);
        setPoints(nextPoints);
        setSelected(null);
        finishRun(
          false,
          { lines: nextLines, points: nextPoints, remainingCapacity: 0, handsUsed: nextHandsUsed },
          260,
        );
        return;
      }
      nextAvailableHand = generatePlayableHand(nextBoard, config, rngRef.current);
      if (!hasAnyPlacement(nextBoard, config.size, nextAvailableHand)) {
        flashNotice('No quedan piezas que entren en el tablero.');
        boardRef.current = nextBoard;
        handRef.current = nextAvailableHand;
        setBoard(nextBoard);
        setHand(nextAvailableHand);
        setHandsUsed(nextHandsUsed);
        setLines(nextLines);
        setPoints(nextPoints);
        setSelected(null);
        finishRun(
          false,
          { lines: nextLines, points: nextPoints, remainingCapacity: 0, handsUsed: nextHandsUsed },
          260,
        );
        return;
      }
    } else if (!hasAnyPlacement(nextBoard, config.size, nextHand)) {
      flashNotice('Ninguna pieza entra en el tablero: fin de la partida.');
      boardRef.current = nextBoard;
      handRef.current = nextHand;
      setBoard(nextBoard);
      setHand(nextHand);
      setLines(nextLines);
      setPoints(nextPoints);
      setSelected(null);
      finishRun(
        false,
        {
          lines: nextLines,
          points: nextPoints,
          remainingCapacity: 0,
          handsUsed: nextHandsUsed,
        },
        260,
      );
      return;
    }

    boardRef.current = nextBoard;
    handRef.current = nextAvailableHand;
    setBoard(nextBoard);
    setHand(nextAvailableHand);
    setHandsUsed(nextHandsUsed);
    setLines(nextLines);
    setPoints(nextPoints);
    setSelected(config.hands > nextHandsUsed ? 0 : null);
  };

  const progress = Math.min(1, lines / config.targetLines);
  const handsRemaining = Math.max(0, config.hands - handsUsed);

  return (
    <div className="play-area bloques-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Líneas</span>
            <strong>
              {lines}
              <span className="hud-chip__muted">/ {config.targetLines}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Puntos</span>
            <strong>{points}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Manos</span>
            <strong>{handsRemaining}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Progreso de líneas"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="bloques-prompt-card">
        <span className="quiz-eyebrow">
          <Blocks size={14} aria-hidden="true" /> Bloques Blast
        </span>
        <p className="bloques-prompt">
          {selected === null
            ? 'Elegí una pieza para colocarla'
            : `Completá ${config.targetLines} líneas antes de quedarte sin manos`}
        </p>
        <span className={`bloques-notice ${notice ? 'is-flash' : ''}`} role="status" aria-live="polite">
          {notice ??
            (selected === null
              ? 'Tocá una pieza de la bandeja.'
              : 'Tocá una casilla del tablero: la pieza se centra ahí.')}
        </span>
      </div>

      <div
        className={`bloques-board bloques-board--size-${config.size}`}
        style={{ ['--n' as string]: config.size } as CSSProperties}
        role="group"
        aria-label={`Tablero de Bloques Blast de ${config.size} por ${config.size}`}
      >
        {board.map((cell, index) => {
          const row = Math.floor(index / config.size);
          const col = index % config.size;
          const palette = cell >= 0 ? BLOCK_COLORS[cell % BLOCK_COLORS.length] : null;
          return (
            <button
              key={index}
              type="button"
              className={`bloques-cell ${cell === EMPTY_BLOCK ? 'is-empty' : 'is-filled'}`}
              style={
                palette
                  ? ({ ['--bc' as string]: palette.color, ['--bglow' as string]: palette.glow } as CSSProperties)
                  : undefined
              }
              onClick={() => handleCell(row, col)}
              disabled={endedRef.current}
              aria-label={
                cell === EMPTY_BLOCK
                  ? `Casilla vacía fila ${row + 1}, columna ${col + 1}`
                  : `Bloque fila ${row + 1}, columna ${col + 1}`
              }
            />
          );
        })}
      </div>

      <div className="bloques-tray" role="group" aria-label="Piezas disponibles">
        {[0, 1, 2].map((slot) => {
          const piece = hand[slot];
          if (!piece) {
            return <span key={slot} className="bloques-slot is-empty" aria-hidden="true" />;
          }
          return (
            <button
              key={`${slot}-${piece.shapeId}-${piece.color}`}
              type="button"
              className={`bloques-slot ${selected === slot ? 'is-selected' : ''}`}
              onClick={() => handlePiece(slot)}
              aria-label={`Pieza ${slot + 1} de ${piece.cells.length} casillas`}
              aria-pressed={selected === slot}
            >
              <PiecePreview piece={piece} />
            </button>
          );
        })}
      </div>

      <p className="bloques-hint">
        <Sparkles size={14} aria-hidden="true" /> Completar una fila o columna la borra y suma
        puntos. Si completás varias a la vez, el premio se multiplica.
      </p>
    </div>
  );
}

const bloquesBlast: GameDefinition<BloquesConfig> = {
  id: 'bloques-blast',
  title: 'Bloques Blast',
  tagline: 'Encajá piezas, completá filas y columnas y dejá el tablero limpio.',
  description:
    'Un puzzle de bloques para pensar cada encaje: recibís manos de tres piezas y las colocás donde quieras del tablero. Cuando una fila o columna se llena, desaparece y suma puntos. Completá la meta de líneas antes de quedarte sin manos o sin espacio.',
  category: 'estrategia',
  icon: Blocks,
  accent: '#ffb457',
  howTo: [
    'Tocá una de las tres piezas de la bandeja para seleccionarla.',
    'Tocá una casilla del tablero: la pieza se coloca centrada en esa casilla si hay lugar.',
    'Completá filas o columnas enteras para borrarlas. Llegá a la meta de líneas antes de agotar las manos.',
  ],
  controls: ['Tocar pieza y casilla', 'Ratón o pantalla táctil'],
  tip: 'Dejá las piezas grandes para cuando el tablero tenga huecos compatibles y intentá armar dos líneas a la vez: valen mucho más y liberan espacio de golpe.',
  levels: LEVELS,
  Component: BloquesGame,
};

export default bloquesBlast;
