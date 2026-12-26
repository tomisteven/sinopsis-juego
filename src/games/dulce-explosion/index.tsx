import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Candy, Sparkles } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  areAdjacent,
  createBoard,
  ensurePlayable,
  scoreDulce,
  trySwap,
  type DulceConfig,
} from './logic';

const CANDIES = [
  { emoji: '🍓', name: 'Fresa', color: '#ff5d8f', glow: 'rgba(255, 93, 143, 0.55)' },
  { emoji: '🍋', name: 'Limón', color: '#ffd84d', glow: 'rgba(255, 216, 77, 0.5)' },
  { emoji: '🍇', name: 'Uva', color: '#b388ff', glow: 'rgba(179, 136, 255, 0.55)' },
  { emoji: '🫐', name: 'Arándano', color: '#5cb8ff', glow: 'rgba(92, 184, 255, 0.55)' },
  { emoji: '🍊', name: 'Naranja', color: '#ff9a52', glow: 'rgba(255, 154, 82, 0.55)' },
  { emoji: '🍏', name: 'Manzana', color: '#7be38a', glow: 'rgba(123, 227, 138, 0.5)' },
];

function DulceGame({ level, api }: GameProps<DulceConfig>) {
  const config = level.config;
  const [board, setBoard] = useState<number[]>(() => createBoard(config));
  const [selected, setSelected] = useState<number | null>(null);
  const [points, setPoints] = useState(0);
  const [movesLeft, setMovesLeft] = useState(config.moves);
  const [lastCascade, setLastCascade] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const boardRef = useRef(board);
  const pointsRef = useRef(0);
  const movesLeftRef = useRef(config.moves);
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
    }, 1600);
  };

  const finishRun = (won: boolean, finalPoints: number, finalMovesLeft: number, delay = 0) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const score = scoreDulce({
        won,
        movesLeft: finalMovesLeft,
        moves: config.moves,
        points: finalPoints,
        targetPoints: config.targetPoints,
      });
      const used = config.moves - finalMovesLeft;
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: Math.min(100, Math.round((finalPoints / config.targetPoints) * 100)),
        correct: won ? Math.min(finalPoints, config.targetPoints) : finalPoints,
        total: config.targetPoints,
        durationMs: elapsed,
        details: [
          { label: 'Puntos', value: `${finalPoints} / ${config.targetPoints}` },
          { label: 'Movimientos', value: `${used} de ${config.moves}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handleTile = (index: number) => {
    if (endedRef.current) return;
    if (selected === null) {
      setSelected(index);
      sfx.play('select');
      return;
    }
    if (selected === index) {
      setSelected(null);
      sfx.play('tick');
      return;
    }
    if (!areAdjacent(selected, index, config.size)) {
      setSelected(index);
      setNotice('Elegí un caramelo vecino para intercambiar.');
      sfx.play('select');
      return;
    }

    const result = trySwap(boardRef.current, config.size, config.colors, selected, index, Math.random);
    setSelected(null);
    if (!result.valid) {
      flashNotice('Ese intercambio no forma tres en línea.');
      sfx.play('wrong');
      return;
    }

    const nextPoints = pointsRef.current + result.gained;
    const nextMovesLeft = Math.max(0, movesLeftRef.current - 1);
    const playableBoard = ensurePlayable(result.board, config.size, config.colors, Math.random);
    const reshuffled = playableBoard.some((value, i) => value !== result.board[i]);

    boardRef.current = playableBoard;
    pointsRef.current = nextPoints;
    movesLeftRef.current = nextMovesLeft;
    setBoard(playableBoard);
    setPoints(nextPoints);
    setMovesLeft(nextMovesLeft);
    setLastCascade(result.cascades);
    sfx.play('match');

    if (reshuffled && nextPoints < config.targetPoints) {
      flashNotice('No quedaban jugadas: se mezclaron los caramelos.');
    } else if (result.cascades >= 2) {
      flashNotice(`¡Cascada x${result.cascades}! +${result.gained} puntos.`);
    } else {
      flashNotice(`+${result.gained} puntos · ${result.cleared} caramelos.`);
    }

    if (nextPoints >= config.targetPoints) {
      finishRun(true, nextPoints, nextMovesLeft, 380);
    } else if (nextMovesLeft === 0) {
      finishRun(false, nextPoints, 0, 280);
    }
  };

  const progress = Math.min(1, points / config.targetPoints);

  return (
    <div className="play-area dulce-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>
              {points}
              <span className="hud-chip__muted">/ {config.targetPoints}</span>
            </strong>
          </div>
          <div className={`hud-chip ${movesLeft <= 4 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Movimientos</span>
            <strong>{movesLeft}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Cascada</span>
            <strong>x{Math.max(1, lastCascade)}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Progreso de puntos"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="dulce-prompt-card">
        <span className="quiz-eyebrow">
          <Candy size={14} aria-hidden="true" /> Dulce Explosión
        </span>
        <p className="dulce-prompt">
          {points >= config.targetPoints
            ? '¡Meta dulce conseguida!'
            : `Armá tres en línea y llegá a ${config.targetPoints} puntos`}
        </p>
        <span className={`dulce-notice ${notice ? 'is-flash' : ''}`} role="status" aria-live="polite">
          {notice ?? (selected !== null ? 'Ahora tocá un caramelo vecino.' : 'Tocá un caramelo y después su vecino.')}
        </span>
      </div>

      <div
        className={`dulce-board dulce-board--size-${config.size}`}
        style={{ ['--n' as string]: config.size } as CSSProperties}
        role="group"
        aria-label={`Tablero de Dulce Explosión de ${config.size} por ${config.size}`}
      >
        {board.map((candy, index) => {
          const meta = CANDIES[candy % CANDIES.length];
          const row = Math.floor(index / config.size) + 1;
          const col = (index % config.size) + 1;
          return (
            <button
              key={index}
              type="button"
              className={`dulce-cell ${selected === index ? 'is-selected' : ''} ${candy < 0 ? 'is-empty' : ''}`}
              style={{ ['--candy' as string]: meta.color, ['--candy-glow' as string]: meta.glow } as CSSProperties}
              onClick={() => handleTile(index)}
              disabled={endedRef.current}
              aria-label={`Caramelo ${meta.name} en fila ${row}, columna ${col}${selected === index ? ', seleccionado' : ''}`}
              aria-pressed={selected === index}
            >
              <span className="dulce-cell__candy" aria-hidden="true">
                {meta.emoji}
              </span>
            </button>
          );
        })}
      </div>

      <p className="dulce-hint">
        <Sparkles size={14} aria-hidden="true" /> Los grupos de 4 o más y las cascadas suman más
        puntos. Cada intercambio válido gasta un movimiento.
      </p>
    </div>
  );
}

const dulceExplosion: GameDefinition<DulceConfig> = {
  id: 'dulce-explosion',
  title: 'Dulce Explosión',
  tagline: 'Intercambiá caramelos, armá tres en línea y desatá cascadas.',
  description:
    'Un match-3 dulce y adictivo: cambiá caramelos vecinos para alinear tres o más del mismo tipo, mirá cómo caen las fichas y encadená cascadas. Cada nivel pide una meta de puntos con movimientos limitados y tableros de 5×5 a 8×8.',
  category: 'estrategia',
  icon: Candy,
  accent: '#ff7eb6',
  howTo: [
    'Tocá un caramelo y después uno de sus cuatro vecinos para intercambiarlos.',
    'Si el cambio forma una línea de tres o más caramelos iguales, explotan y los de arriba caen. Las cascadas multiplican los puntos.',
    'Llegá a la meta de puntos antes de quedarte sin movimientos. Si no quedan jugadas posibles, el tablero se mezcla solo.',
  ],
  controls: ['Tocar dos caramelos vecinos', 'Ratón o pantalla táctil'],
  tip: 'Mirá primero las jugadas que arman grupos de cuatro o que preparan una cascada en la parte baja del tablero: valen mucho más que un tres simple.',
  levels: LEVELS,
  Component: DulceGame,
};

export default dulceExplosion;
