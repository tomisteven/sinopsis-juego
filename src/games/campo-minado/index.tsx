import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Bomb, Clock, Flag } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatClock } from '../../lib/format';
import { LEVELS } from './levels';
import {
  createMinasState,
  remainingMines,
  revealCell,
  scoreMinas,
  toggleFlag,
  type MinasConfig,
  type MinasState,
} from './logic';

function MinasGame({ level, api }: GameProps<MinasConfig>) {
  const config = level.config;
  const [state, setState] = useState<MinasState>(() => createMinasState(config));
  const [elapsedMs, setElapsedMs] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  const endedRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    intervalRef.current = window.setInterval(() => {
      if (startedAtRef.current !== null && !endedRef.current) {
        setElapsedMs(Math.max(0, performance.now() - startedAtRef.current));
      }
    }, 100);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const finishRun = (final: MinasState, elapsed: number, delay: number) => {
    const won = final.status === 'won';
    const score = scoreMinas({
      won,
      elapsedMs: elapsed,
      parMs: config.parMs,
      revealedSafe: final.revealedSafe,
      totalSafe: final.totalSafe,
    });
    const finalize = () => {
      finishTimerRef.current = null;
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: won ? 100 : Math.round((final.revealedSafe / final.totalSafe) * 100),
        correct: final.revealedSafe,
        total: final.totalSafe,
        durationMs: elapsed,
        details: [
          { label: 'Casillas seguras', value: `${final.revealedSafe} / ${final.totalSafe}` },
          { label: 'Minas', value: `${config.mines}` },
          { label: 'Tiempo', value: `${formatClock(elapsed)} (par ${formatClock(config.parMs)})` },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handleFlag = (index: number) => {
    if (endedRef.current) return;
    const current = stateRef.current;
    if (current.status !== 'playing') return;
    const next = toggleFlag(current, index);
    if (next === current) return;
    stateRef.current = next;
    setState(next);
    setNotice(null);
    sfx.play('tick');
  };

  const handleReveal = (index: number) => {
    if (endedRef.current) return;
    const current = stateRef.current;
    if (current.status !== 'playing') return;
    if (flagMode) {
      handleFlag(index);
      return;
    }
    if (current.revealed[index]) return;
    if (current.flagged[index]) {
      setNotice('Esa casilla tiene bandera. Quitá la bandera o desactivá el modo bandera para abrirla.');
      sfx.play('tick');
      return;
    }
    if (!current.started) {
      startedAtRef.current = performance.now();
      setElapsedMs(0);
    }
    const next = revealCell(current, index, config);
    if (next === current) return;
    stateRef.current = next;
    setState(next);

    if (next.status === 'lost') {
      const elapsed = startedAtRef.current !== null ? performance.now() - startedAtRef.current : 0;
      endedRef.current = true;
      setElapsedMs(elapsed);
      setNotice('¡Pum! Pisaste una mina. Las minas restantes quedaron a la vista.');
      sfx.play('wrong');
      finishRun(next, elapsed, 850);
    } else if (next.status === 'won') {
      const elapsed = startedAtRef.current !== null ? performance.now() - startedAtRef.current : 0;
      endedRef.current = true;
      setElapsedMs(elapsed);
      setNotice('¡Campo despejado! No quedó ninguna casilla segura por abrir.');
      sfx.play('correct');
      finishRun(next, elapsed, 650);
    } else {
      setNotice(null);
      sfx.play(next.adjacent[index] === 0 ? 'match' : 'flip');
    }
  };

  const remaining = remainingMines(state);
  const progress = state.revealedSafe / state.totalSafe;
  const flagsOn = state.flagged.filter(Boolean).length;

  return (
    <div className="play-area minas-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Minas</span>
            <strong>{remaining}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Seguras</span>
            <strong>
              {state.revealedSafe}
              <span className="hud-chip__muted">/ {state.totalSafe}</span>
            </strong>
          </div>
          <div className={`hud-chip hud-chip--time ${state.status !== 'playing' ? 'is-low' : ''}`}>
            <Clock size={15} aria-hidden="true" />
            <strong>{formatClock(elapsedMs)}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Casillas seguras descubiertas"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="minas-prompt-card">
        <span className="quiz-eyebrow">
          <Bomb size={14} aria-hidden="true" /> Campo Minado
        </span>
        <p className="minas-prompt">
          {state.status === 'won'
            ? '¡Campo despejado!'
            : state.status === 'lost'
              ? '¡Mina activada!'
              : `Despejá ${state.totalSafe} casillas seguras sin pisar ${config.mines} minas`}
        </p>
        <span className={`minas-notice ${state.status === 'lost' ? 'is-bad' : state.status === 'won' ? 'is-ok' : ''}`} role="status" aria-live="polite">
          {notice ??
            (flagMode
              ? 'Modo bandera activo: tocá una casilla oculta para marcar o desmarcar.'
              : 'Los números indican cuántas minas hay en las ocho casillas vecinas. El primer toque siempre es seguro.')}
        </span>
      </div>

      <div
        className="minas-board"
        style={{ ['--cols' as string]: config.cols } as CSSProperties}
        role="group"
        aria-label={`Campo minado de ${config.rows} por ${config.cols}`}
      >
        {state.mine.map((_, index) => {
          const isRevealed = state.revealed[index];
          const isMine = state.mine[index];
          const isFlagged = state.flagged[index];
          const adjacent = state.adjacent[index];
          const isExploded = state.exploded === index;
          const row = Math.floor(index / config.cols) + 1;
          const col = (index % config.cols) + 1;
          const classes = [
            'minas-cell',
            isRevealed ? 'is-revealed' : 'is-hidden',
            isRevealed && isMine ? 'is-mine' : '',
            isExploded ? 'is-exploded' : '',
            isFlagged ? 'is-flagged' : '',
            isRevealed && !isMine && adjacent > 0 ? `n-${adjacent}` : '',
          ]
            .filter(Boolean)
            .join(' ');
          const label = isRevealed
            ? isMine
              ? `Mina en fila ${row}, columna ${col}`
              : `Casilla descubierta en fila ${row}, columna ${col}, ${adjacent} minas alrededor`
            : isFlagged
              ? `Bandera en fila ${row}, columna ${col}`
              : `Casilla oculta en fila ${row}, columna ${col}`;
          return (
            <button
              key={index}
              type="button"
              className={classes}
              onClick={() => handleReveal(index)}
              onContextMenu={(event) => {
                event.preventDefault();
                handleFlag(index);
              }}
              disabled={endedRef.current}
              aria-label={label}
            >
              {isRevealed ? (
                isMine ? (
                  <span aria-hidden="true">💣</span>
                ) : adjacent > 0 ? (
                  adjacent
                ) : (
                  ''
                )
              ) : isFlagged ? (
                <span aria-hidden="true">🚩</span>
              ) : (
                ''
              )}
            </button>
          );
        })}
      </div>

      <div className="minas-actions">
        <button
          type="button"
          className={`btn minas-flag-toggle ${flagMode ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => setFlagMode((value) => !value)}
          aria-pressed={flagMode}
          disabled={endedRef.current}
        >
          <Flag size={16} aria-hidden="true" /> Bandera {flagMode ? 'ON' : 'OFF'}
          {flagsOn > 0 ? ` (${flagsOn})` : ''}
        </button>
        <span className="minas-hint">
          También podés usar clic derecho para poner o quitar banderas. Para empezar de cero, usá
          Reiniciar en la barra superior.
        </span>
      </div>
    </div>
  );
}

const campoMinado: GameDefinition<MinasConfig> = {
  id: 'campo-minado',
  title: 'Campo Minado',
  tagline: 'Despejá el campo, marcá minas y usá la lógica para no explotar.',
  description:
    'El clásico buscaminas con niveles de 5×5 a 10×10: abrí casillas seguras, leé los números y marcá las minas con banderas. La primera casilla siempre es segura y los ceros abren toda la zona alrededor. Despejá el campo antes de pisar una mina.',
  category: 'logica',
  icon: Bomb,
  accent: '#ff8f6b',
  howTo: [
    'Tocá una casilla para abrirla. La primera jugada siempre es segura y abre una zona libre de minas.',
    'Los números indican cuántas minas hay en las ocho casillas de alrededor. Usá esa información para deducir dónde están.',
    'Marcá las minas con banderas (botón Bandera o clic derecho) y abrí todas las casillas seguras para ganar.',
  ],
  controls: ['Tocar casillas', 'Clic derecho o botón Bandera', 'Botón Reiniciar'],
  tip: 'Si un número ya tiene todas sus minas marcadas, las casillas vecinas sin marcar son seguras. Si un número tiene tantas casillas ocultas como minas alrededor, todas son minas.',
  levels: LEVELS,
  Component: MinasGame,
};

export default campoMinado;
