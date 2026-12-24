import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, Clock, Search } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import {
  findWordForLine,
  generateSopaPuzzle,
  lineBetween,
  scoreSopa,
  type SopaLevelConfig,
  type SopaPuzzle,
} from './logic';

function cellFromPoint(x: number, y: number): number | null {
  const element = document.elementFromPoint(x, y) as HTMLElement | null;
  const cell = element?.closest<HTMLElement>('[data-sopa-game-cell]');
  if (!cell) return null;
  const index = Number(cell.dataset.sopaGameCell);
  return Number.isInteger(index) ? index : null;
}

interface SopaNotice {
  text: string;
  tone: 'ok' | 'bad';
}

function SopaGame({ level, api }: GameProps<SopaLevelConfig>) {
  const config = level.config;
  const [puzzle] = useState<SopaPuzzle>(() => generateSopaPuzzle(config));
  const [foundWordIds, setFoundWordIds] = useState<Set<number>>(() => new Set());
  const [foundCells, setFoundCells] = useState<Set<number>>(() => new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ start: number; end: number } | null>(null);
  const [notice, setNotice] = useState<SopaNotice | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const foundIdsRef = useRef<Set<number>>(new Set());
  const foundCellsRef = useRef<Set<number>>(new Set());
  const pointerRef = useRef<{ pointerId: number; start: number; end: number } | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(
    (completedAll: boolean) => {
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
      const remainingMs = completedAll ? Math.max(0, deadlineRef.current - now) : 0;
      const found = foundIdsRef.current.size;
      const total = puzzle.words.length;
      apiRef.current.finish({
        score: scoreSopa({
          found,
          totalWords: total,
          remainingMs,
          timeLimitMs: config.timeLimitMs,
        }),
        accuracy: total > 0 ? (found / total) * 100 : 0,
        correct: found,
        total,
        durationMs: elapsed,
        details: [
          { label: 'Palabras encontradas', value: `${found}/${total}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    },
    [config.timeLimitMs, puzzle.words.length],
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

  const showNotice = (text: string, tone: SopaNotice['tone']) => {
    setNotice({ text, tone });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 1900);
  };

  const attempt = (cells: number[]) => {
    if (finishedRef.current || cells.length < 2) return;
    setAnchor(null);
    setDrag(null);
    const word = findWordForLine(puzzle, cells);
    if (!word) {
      sfx.play('tick');
      showNotice('Esa no es una palabra de la lista. Seguí buscando.', 'bad');
      return;
    }
    if (foundIdsRef.current.has(word.id)) {
      showNotice(`Ya encontraste ${word.word}.`, 'bad');
      return;
    }
    const nextIds = new Set(foundIdsRef.current);
    nextIds.add(word.id);
    foundIdsRef.current = nextIds;
    const nextCells = new Set(foundCellsRef.current);
    word.cells.forEach((cell) => nextCells.add(cell));
    foundCellsRef.current = nextCells;
    setFoundWordIds(nextIds);
    setFoundCells(nextCells);
    sfx.play('correct');
    if (nextIds.size >= puzzle.words.length) {
      finishRef.current(true);
      return;
    }
    showNotice(`¡Bien! Encontraste ${word.word}.`, 'ok');
  };

  const handleCellTap = (cell: number) => {
    if (finishedRef.current) return;
    if (anchor === null) {
      setAnchor(cell);
      setNotice(null);
      return;
    }
    if (anchor === cell) {
      setAnchor(null);
      return;
    }
    const cells = lineBetween(anchor, cell, puzzle.rows, puzzle.cols);
    setAnchor(null);
    if (cells && cells.length >= 2) attempt(cells);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (finishedRef.current) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (cell === null) return;
    event.preventDefault();
    pointerRef.current = { pointerId: event.pointerId, start: cell, end: cell };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* sin captura: el arrastre sigue funcionando dentro de la grilla */
    }
    setNotice(null);
    setDrag({ start: cell, end: cell });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId || finishedRef.current) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (cell === null || cell === pointer.end) return;
    pointer.end = cell;
    setDrag({ start: pointer.start, end: cell });
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId) return;
    pointerRef.current = null;
    const cell = cellFromPoint(event.clientX, event.clientY);
    const end = cell ?? pointer.end;
    setDrag(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* ignorar */
    }
    if (finishedRef.current) return;
    if (end !== pointer.start) {
      const cells = lineBetween(pointer.start, end, puzzle.rows, puzzle.cols);
      setAnchor(null);
      if (cells && cells.length >= 2) attempt(cells);
      return;
    }
    handleCellTap(pointer.start);
  };

  const handlePointerCancel = () => {
    pointerRef.current = null;
    setDrag(null);
  };

  const handleCellClick = (event: ReactMouseEvent<HTMLButtonElement>, cell: number) => {
    if (event.detail !== 0) return;
    handleCellTap(cell);
  };

  const previewCells = useMemo(() => {
    if (finishedRef.current) return [];
    if (drag) {
      if (drag.start === drag.end) return [drag.start];
      return lineBetween(drag.start, drag.end, puzzle.rows, puzzle.cols) ?? [drag.start];
    }
    return anchor !== null ? [anchor] : [];
  }, [drag, anchor, puzzle.rows, puzzle.cols]);
  const previewSet = useMemo(() => new Set(previewCells), [previewCells]);
  const letters = useMemo(() => puzzle.grid.split(''), [puzzle.grid]);

  const liveScore = scoreSopa({
    found: foundWordIds.size,
    totalWords: puzzle.words.length,
    remainingMs: timeLeftMs,
    timeLimitMs: config.timeLimitMs,
  });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area sopa-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Palabras</span>
            <strong>
              {foundWordIds.size}
              <span className="hud-chip__muted">/{puzzle.words.length}</span>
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

      <div className="sopa-prompt-card">
        <span className="quiz-eyebrow">Sopa de letras</span>
        <p className="sopa-prompt">
          <Search size={20} aria-hidden="true" /> Encontrá las {puzzle.words.length} palabras
          escondidas
        </p>
        <div className="sopa-words" aria-label="Palabras para encontrar">
          {puzzle.words.map((word) => {
            const done = foundWordIds.has(word.id);
            return (
              <span key={word.id} className={`sopa-word ${done ? 'is-done' : ''}`}>
                {done && <Check size={13} aria-hidden="true" />}
                {word.word}
              </span>
            );
          })}
        </div>
      </div>

      <div
        className={`sopa-game-grid ${finishedRef.current ? 'is-locked' : ''}`}
        style={{ ['--sopa-cols' as string]: puzzle.cols } as CSSProperties}
        role="group"
        aria-label={`Sopa de letras de ${puzzle.rows} por ${puzzle.cols}. Arrastrá de la primera a la última letra de cada palabra.`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {letters.map((letter, index) => {
          const classes = [
            'sopa-game-cell',
            foundCells.has(index) ? 'is-found' : '',
            previewSet.has(index) ? 'is-preview' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={index}
              type="button"
              data-sopa-game-cell={index}
              className={classes}
              disabled={finishedRef.current}
              onClick={(event) => handleCellClick(event, index)}
              aria-label={`Letra ${letter}, fila ${Math.floor(index / puzzle.cols) + 1}, columna ${
                (index % puzzle.cols) + 1
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <p
        className={`sopa-notice ${notice ? (notice.tone === 'ok' ? 'is-ok' : 'is-bad') : ''}`}
        role="status"
        aria-live="polite"
      >
        {notice?.text ?? '\u00A0'}
      </p>
      <p className="sopa-hint">
        Arrastrá el dedo o el mouse de la primera a la última letra. También podés tocar la primera
        letra y después la última.
      </p>
    </div>
  );
}

const sopaDeLetras: GameDefinition<SopaLevelConfig> = {
  id: 'sopa-letras',
  title: 'Sopa de Letras',
  tagline: 'Encuentra todas las palabras escondidas en la grilla.',
  description:
    'Busca las palabras de la lista dentro de la sopa de letras y márcalas arrastrando de la primera a la última letra. Las grillas crecen de 6×6 a 12×12, con diagonales, palabras al revés y mucho más tiempo de juego.',
  category: 'palabras',
  icon: Search,
  accent: '#5cd6ff',
  howTo: [
    'Mira la lista de palabras que tenés que encontrar.',
    'Arrastrá el dedo o el mouse desde la primera hasta la última letra de la palabra.',
    'Encontrá todas las palabras antes de que se agote el tiempo; las diagonales y las palabras al revés aparecen en los niveles altos.',
  ],
  controls: ['Arrastra o toca inicio y fin', 'Grillas de 6×6 a 12×12'],
  tip: 'Busca la primera letra de cada palabra y prueba en las ocho direcciones. Las palabras más largas suelen esconderse en horizontal o vertical.',
  levels: LEVELS,
  Component: SopaGame,
};

export default sopaDeLetras;
