import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Disc3 } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  CONECTA_CPU,
  CONECTA_EMPTY,
  CONECTA_PLAYER,
  chooseCpuMove,
  dropDisc,
  findWinner,
  isBoardFull,
  scoreConecta,
  type ConectaConfig,
} from './logic';

function emptyBoard(rows: number, cols: number): number[] {
  return new Array<number>(rows * cols).fill(CONECTA_EMPTY);
}

function ConectaGame({ level, api }: GameProps<ConectaConfig>) {
  const config = level.config;
  const { rows, cols, depth } = config;
  const [board, setBoard] = useState<number[]>(() => emptyBoard(rows, cols));
  const [turn, setTurn] = useState<'player' | 'cpu' | 'over'>('player');
  const [status, setStatus] = useState<'playing' | 'won' | 'lost' | 'draw'>('playing');
  const [playerMoves, setPlayerMoves] = useState(0);
  const [cpuMoves, setCpuMoves] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const boardRef = useRef(board);
  const playerMovesRef = useRef(0);
  const cpuMovesRef = useRef(0);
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

  const finishGame = (result: 'won' | 'lost' | 'draw', delay = 700) => {
    if (endedRef.current) return;
    endedRef.current = true;
    setStatus(result);
    setTurn('over');
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const score = scoreConecta({
      won: result === 'won',
      playerMoves: playerMovesRef.current,
      parMoves: config.parMoves,
    });
    if (result === 'won') {
      setNotice('¡Cuatro en línea! Ganaste el duelo contra la CPU.');
      sfx.play('win');
    } else if (result === 'lost') {
      setNotice('La CPU conectó cuatro en línea. ¡Probá de nuevo!');
      sfx.play('fail');
    } else {
      setNotice('Empate: el tablero se llenó sin cuatro en línea.');
      sfx.play('tick');
    }
    const finalize = () => {
      finishTimerRef.current = null;
      apiRef.current.finish({
        score,
        accuracy: result === 'won' ? 100 : result === 'draw' ? 50 : 0,
        correct: result === 'won' ? 1 : 0,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Tus fichas', value: `${playerMovesRef.current}` },
          { label: 'Fichas de la CPU', value: `${cpuMovesRef.current}` },
          { label: 'CPU', value: `Nivel ${depth}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    finishTimerRef.current = window.setTimeout(finalize, delay);
  };
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  // Turno de la CPU: elige la jugada y la suelta después de una pequeña pausa.
  useEffect(() => {
    if (turn !== 'cpu' || endedRef.current) return;
    const timer = window.setTimeout(() => {
      if (endedRef.current) return;
      const current = boardRef.current;
      const col = chooseCpuMove(current, { rows, cols, depth }, Math.random);
      if (col === null) {
        finishRef.current('draw');
        return;
      }
      const dropped = dropDisc(current, rows, cols, col, CONECTA_CPU);
      if (!dropped) {
        finishRef.current('draw');
        return;
      }
      boardRef.current = dropped.board;
      setBoard(dropped.board);
      cpuMovesRef.current += 1;
      setCpuMoves(cpuMovesRef.current);
      sfx.play('tick');
      const winner = findWinner(dropped.board, rows, cols);
      if (winner?.player === CONECTA_CPU) {
        finishRef.current('lost');
      } else if (isBoardFull(dropped.board)) {
        finishRef.current('draw');
      } else {
        setNotice(null);
        setTurn('player');
      }
    }, 480);
    return () => window.clearTimeout(timer);
  }, [turn, rows, cols, depth]);

  const handleColumn = (col: number) => {
    if (endedRef.current || turn !== 'player') return;
    const current = boardRef.current;
    if (current[col] !== CONECTA_EMPTY) {
      setNotice('Esa columna está llena: elegí otra.');
      sfx.play('tick');
      return;
    }
    const dropped = dropDisc(current, rows, cols, col, CONECTA_PLAYER);
    if (!dropped) return;
    boardRef.current = dropped.board;
    playerMovesRef.current += 1;
    setBoard(dropped.board);
    setPlayerMoves(playerMovesRef.current);
    setNotice(null);
    sfx.play('select');

    const winner = findWinner(dropped.board, rows, cols);
    if (winner?.player === CONECTA_PLAYER) {
      finishRef.current('won');
    } else if (isBoardFull(dropped.board)) {
      finishRef.current('draw');
    } else {
      setTurn('cpu');
    }
  };

  const occupied = playerMoves + cpuMoves;
  const progress = occupied / (rows * cols);
  const turnLabel = turn === 'player' ? 'Vos' : turn === 'cpu' ? 'CPU' : 'Fin';
  const promptText =
    status === 'won'
      ? '¡Cuatro en línea! Ganaste.'
      : status === 'lost'
        ? 'La CPU conectó cuatro.'
        : status === 'draw'
          ? 'Empate: tablero lleno.'
          : turn === 'player'
            ? 'Tu turno: elegí una columna'
            : 'La CPU está pensando…';

  return (
    <div className="play-area conecta-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Tus fichas</span>
            <strong>{playerMoves}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">CPU</span>
            <strong>{cpuMoves}</strong>
          </div>
          <div className={`hud-chip conecta-turn-chip ${turn === 'cpu' ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Turno</span>
            <strong>{turnLabel}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Tablero ocupado"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="conecta-prompt-card">
        <span className="quiz-eyebrow">
          <Disc3 size={14} aria-hidden="true" /> Conecta 4
        </span>
        <p className="conecta-prompt">{promptText}</p>
        <span className={`conecta-notice ${status === 'won' ? 'is-ok' : status === 'lost' ? 'is-bad' : ''}`} role="status" aria-live="polite">
          {notice ??
            (turn === 'player'
              ? `Tocá una columna para soltar tu ficha rosa. Conectá cuatro en línea antes que la CPU.`
              : 'La CPU está calculando su jugada…')}
        </span>
      </div>

      <div
        className={`conecta-board conecta-board--${cols}x${rows}`}
        style={{ ['--cols' as string]: cols, ['--rows' as string]: rows } as CSSProperties}
        role="group"
        aria-label={`Tablero de Conecta 4 de ${cols} columnas por ${rows} filas`}
      >
        {Array.from({ length: cols }, (_, col) => {
          const full = board[col] !== CONECTA_EMPTY;
          const disabled = endedRef.current || turn !== 'player' || full;
          return (
            <button
              key={col}
              type="button"
              className={`conecta-col ${col === Math.floor(cols / 2) ? 'is-center' : ''}`}
              onClick={() => handleColumn(col)}
              disabled={disabled}
              aria-label={`Columna ${col + 1}${full ? ', llena' : ''}. Soltar ficha.`}
            >
              {Array.from({ length: rows }, (_, row) => {
                const value = board[row * cols + col];
                return (
                  <span key={row} className="conecta-cell">
                    <span
                      className={`conecta-disc ${
                        value === CONECTA_PLAYER
                          ? 'is-player'
                          : value === CONECTA_CPU
                            ? 'is-cpu'
                            : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                );
              })}
            </button>
          );
        })}
      </div>

      <div className="conecta-actions">
        <span className="conecta-hint">
          La CPU juega con estrategia nivel {depth}: si tiene tres en línea va a intentar cerrar el
          cuatro, y si vos tenés tres, va a bloquear. Si querés arrancar de cero, usá Reiniciar en la
          barra superior.
        </span>
      </div>
    </div>
  );
}

const conecta4: GameDefinition<ConectaConfig> = {
  id: 'conecta-4',
  title: 'Conecta 4',
  tagline: 'Soltá fichas por turnos y armá cuatro en línea antes que la CPU.',
  description:
    'El clásico juego de estrategia de fichas que caen: elegí una columna, soltá tu ficha rosa y intentá alinear cuatro antes que la CPU amarilla. Tableros de 5×5 a 7×7, una inteligencia que bloquea y ataca, y niveles de dificultad crecientes.',
  category: 'estrategia',
  icon: Disc3,
  accent: '#ff5d7a',
  howTo: [
    'Tocá una columna para soltar tu ficha rosa: cae hasta la casilla libre más baja.',
    'Después juega la CPU con una ficha amarilla. Las fichas nunca se mueven de lugar.',
    'Ganás si formás una línea de cuatro (horizontal, vertical o diagonal) antes que la CPU. Si el tablero se llena sin cuatro en línea, es empate.',
  ],
  controls: ['Tocar una columna', 'Botón Reiniciar', 'Ratón o pantalla táctil'],
  tip: 'Peleá el centro del tablero: las columnas centrales participan en más líneas. Si podés armar dos amenazas de tres a la vez, la CPU solo va a poder bloquear una.',
  levels: LEVELS,
  Component: ConectaGame,
};

export default conecta4;
