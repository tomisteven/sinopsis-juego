import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FlipHorizontal2 } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  REVERSI_CPU,
  REVERSI_EMPTY,
  REVERSI_PLAYER,
  applyReversiMove,
  chooseReversiMove,
  countReversiDiscs,
  createReversiBoard,
  getLegalMoves,
  nextReversiTurn,
  scoreReversi,
  type ReversiConfig,
} from './logic';

type ReversiTurn = typeof REVERSI_PLAYER | typeof REVERSI_CPU | 'over';

function ReversiGame({ level, api }: GameProps<ReversiConfig>) {
  const config = level.config;
  const { size, depth } = config;
  const [board, setBoard] = useState<number[]>(() => createReversiBoard(size));
  const [turn, setTurn] = useState<ReversiTurn>(REVERSI_PLAYER);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost' | 'draw'>('playing');
  const [ply, setPly] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const boardRef = useRef(board);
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

  const finishGame = (finalBoard: readonly number[], delay = 780) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const counts = countReversiDiscs(finalBoard);
    const result: 'won' | 'lost' | 'draw' =
      counts.player > counts.cpu ? 'won' : counts.player < counts.cpu ? 'lost' : 'draw';
    setStatus(result);
    setTurn('over');
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const score = scoreReversi({
      won: result === 'won',
      playerDiscs: counts.player,
      cpuDiscs: counts.cpu,
    });
    if (result === 'won') {
      setNotice(`¡Ganaste! Terminaste con ${counts.player} fichas contra ${counts.cpu} de la CPU.`);
      sfx.play('win');
    } else if (result === 'lost') {
      setNotice(`La CPU ganó ${counts.cpu} a ${counts.player}. Volvé a intentarlo.`);
      sfx.play('fail');
    } else {
      setNotice(`Empate ${counts.player} a ${counts.cpu}: nadie pudo sacar ventaja.`);
      sfx.play('tick');
    }
    const finalize = () => {
      finishTimerRef.current = null;
      apiRef.current.finish({
        score,
        accuracy: Math.round((counts.player / Math.max(1, counts.player + counts.cpu)) * 100),
        correct: counts.player,
        total: counts.player + counts.cpu,
        durationMs: elapsed,
        details: [
          { label: 'Tus fichas', value: `${counts.player}` },
          { label: 'Fichas de la CPU', value: `${counts.cpu}` },
          { label: 'Tablero', value: `${size}×${size} · CPU ${depth}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    finishTimerRef.current = window.setTimeout(finalize, delay);
  };
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  // Turno de la CPU (puede encadenar otra jugada si el jugador no tiene movimientos).
  useEffect(() => {
    if (turn !== REVERSI_CPU || endedRef.current) return;
    const timer = window.setTimeout(() => {
      if (endedRef.current) return;
      const current = boardRef.current;
      const index = chooseReversiMove(current, { size, depth }, Math.random);
      if (index === null) {
        const next = nextReversiTurn(current, size, REVERSI_CPU);
        if (next.turn === null) {
          finishRef.current(current);
        } else {
          setTurn(REVERSI_PLAYER);
          setNotice('La CPU no tiene jugadas: pasa su turno.');
          setPly((value) => value + 1);
        }
        return;
      }
      const played = applyReversiMove(current, size, index, REVERSI_CPU);
      if (!played.valid) return;
      boardRef.current = played.board;
      setBoard(played.board);
      sfx.play('flip');
      const next = nextReversiTurn(played.board, size, REVERSI_CPU);
      if (next.turn === null) {
        finishRef.current(played.board);
      } else if (next.turn === REVERSI_PLAYER) {
        setTurn(REVERSI_PLAYER);
        setNotice(null);
      } else {
        setTurn(REVERSI_CPU);
        setNotice('No tenés jugadas posibles: la CPU vuelve a mover.');
        setPly((value) => value + 1);
      }
    }, 560);
    return () => window.clearTimeout(timer);
  }, [turn, ply, size, depth]);

  const legalPlayerMoves = useMemo(() => getLegalMoves(board, size, REVERSI_PLAYER), [board, size]);
  const legalIndices = useMemo(
    () => new Set(legalPlayerMoves.map((move) => move.index)),
    [legalPlayerMoves],
  );

  const handleCell = (index: number) => {
    if (endedRef.current || turn !== REVERSI_PLAYER) return;
    const current = boardRef.current;
    if (!legalIndices.has(index)) {
      setNotice('Esa casilla no encierra ninguna ficha rival: probá una marcada.');
      sfx.play('tick');
      return;
    }
    const played = applyReversiMove(current, size, index, REVERSI_PLAYER);
    if (!played.valid) return;
    boardRef.current = played.board;
    setBoard(played.board);
    setNotice(null);
    sfx.play('flip');
    const next = nextReversiTurn(played.board, size, REVERSI_PLAYER);
    if (next.turn === null) {
      finishRef.current(played.board);
    } else if (next.turn === REVERSI_CPU) {
      setTurn(REVERSI_CPU);
      setPly((value) => value + 1);
    } else {
      setTurn(REVERSI_PLAYER);
      setPly((value) => value + 1);
      setNotice('La CPU no tiene jugadas: pasa su turno y seguís vos.');
    }
  };

  const discs = countReversiDiscs(board);
  const occupied = Math.max(1, discs.player + discs.cpu);
  const playerShare = discs.player / occupied;
  const turnLabel = turn === REVERSI_PLAYER ? 'Vos' : turn === REVERSI_CPU ? 'CPU' : 'Fin';
  const promptText =
    status === 'won'
      ? '¡Victoria! Tenés más fichas que la CPU.'
      : status === 'lost'
        ? 'La CPU terminó con más fichas.'
        : status === 'draw'
          ? 'Empate en el tablero.'
          : turn === REVERSI_PLAYER
            ? 'Tu turno: volteá fichas rivales'
            : 'La CPU está pensando…';

  return (
    <div className="play-area reversi-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Vos</span>
            <strong>{discs.player}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">CPU</span>
            <strong>{discs.cpu}</strong>
          </div>
          <div className={`hud-chip ${turn === REVERSI_CPU ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Turno</span>
            <strong>{turnLabel}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Proporción de fichas del jugador"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(playerShare * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${playerShare * 100}%` }} />
        </div>
      </div>

      <div className="reversi-prompt-card">
        <span className="quiz-eyebrow">
          <FlipHorizontal2 size={14} aria-hidden="true" /> Reversi Real
        </span>
        <p className="reversi-prompt">{promptText}</p>
        <span className={`reversi-notice ${status === 'won' ? 'is-ok' : status === 'lost' ? 'is-bad' : ''}`} role="status" aria-live="polite">
          {notice ??
            (turn === REVERSI_PLAYER
              ? 'Tocá una casilla marcada con el punto verde para colocar tu ficha clara y voltear las oscuras encerradas.'
              : 'La CPU está calculando dónde voltear más fichas…')}
        </span>
      </div>

      <div
        className={`reversi-board reversi-board--size-${size}`}
        style={{ ['--n' as string]: size } as CSSProperties}
        role="group"
        aria-label={`Tablero de Reversi de ${size} por ${size}`}
      >
        {board.map((value, index) => {
          const row = Math.floor(index / size) + 1;
          const col = (index % size) + 1;
          const isLegal = turn === REVERSI_PLAYER && !endedRef.current && legalIndices.has(index);
          const label =
            value === REVERSI_PLAYER
              ? `Ficha tuya en fila ${row}, columna ${col}`
              : value === REVERSI_CPU
                ? `Ficha de la CPU en fila ${row}, columna ${col}`
                : isLegal
                  ? `Casilla vacía en fila ${row}, columna ${col}: jugada posible`
                  : `Casilla vacía en fila ${row}, columna ${col}`;
          return (
            <button
              key={index}
              type="button"
              className={`reversi-cell ${value === REVERSI_PLAYER ? 'is-player' : value === REVERSI_CPU ? 'is-cpu' : 'is-empty'} ${isLegal ? 'is-legal' : ''}`}
              onClick={() => handleCell(index)}
              disabled={!isLegal || endedRef.current}
              aria-label={label}
            >
              {value !== REVERSI_EMPTY && (
                <span
                  className={`reversi-disc ${value === REVERSI_PLAYER ? 'is-player' : 'is-cpu'}`}
                  aria-hidden="true"
                />
              )}
              {value === REVERSI_EMPTY && isLegal && <span className="reversi-hint" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <div className="reversi-actions">
        <span className="reversi-hint-text">
          Tus fichas son las claras y moves primero. Cada ficha rival encerrada entre dos tuyas se
          voltea. Si no tenés jugadas, pasás el turno. Gana quien termina con más fichas. Para
          empezar de nuevo, usá Reiniciar en la barra superior.
        </span>
      </div>
    </div>
  );
}

const reversiReal: GameDefinition<ReversiConfig> = {
  id: 'reversi-real',
  title: 'Reversi Real',
  tagline: 'Rodeá fichas rivales, voltealas y dominá el tablero.',
  description:
    'El clásico Othello/Reversi contra la CPU: colocá fichas claras para encerrar fichas oscuras entre las tuyas y darlas vuelta. Cada jugada puede cambiar el tablero por completo. Tableros de 4×4 a 8×8, pases automáticos y una CPU que mejora con cada nivel.',
  category: 'estrategia',
  icon: FlipHorizontal2,
  accent: '#34d399',
  howTo: [
    'Tocá una casilla marcada con el punto verde para colocar tu ficha clara. Esa jugada tiene que encerrar al menos una ficha oscura de la CPU.',
    'Todas las fichas oscuras encerradas en línea recta (horizontal, vertical o diagonal) entre tu ficha nueva y otra tuya se voltean y pasan a ser tuyas.',
    'Si la CPU no tiene jugadas, pasa el turno; si vos no tenés, la CPU juega de nuevo. Cuando el tablero se llena o nadie puede mover, gana quien tiene más fichas.',
  ],
  controls: ['Tocar una casilla legal', 'Botón Reiniciar', 'Ratón o pantalla táctil'],
  tip: 'Las esquinas son las casillas más valiosas porque nunca se pueden voltear. Evitá dejar fichas justo al lado de una esquina vacía si eso le abre a la CPU la posibilidad de quedarse con ella.',
  levels: LEVELS,
  Component: ReversiGame,
};

export default reversiReal;
