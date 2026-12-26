import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  ArrowDown,
  ArrowRight,
  BookOpenText,
  CheckCheck,
  Clock,
  Delete,
  Lightbulb,
  Maximize2,
  Minimize2,
  PencilLine,
} from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatClock } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { CRUCI_LEVELS } from './levels';
import { levelLabel } from '../levelHelpers';
import {
  ERROR_PENALTY,
  HINT_PENALTY,
  activeEntryFor,
  buildBoard,
  countEmptyCells,
  createInitialLetters,
  firstEmptyInEntry,
  isEditableCell,
  isPuzzleFilled,
  isPuzzleSolved,
  moveInDirection,
  nextEmptyInEntry,
  nextEntryWithEmpty,
  normalizeLetter,
  pickHintCell,
  preferredCellInEntry,
  previousEditableInEntry,
  scoreCruci,
  wrongCells,
  type CruciConfig,
  type CruciDirection,
} from './logic';

const KEY_ROWS: string[][] = [
  ['A', 'B', 'C', 'D', 'E', 'F'],
  ['G', 'H', 'I', 'J', 'K', 'L'],
  ['M', 'N', 'Ñ', 'O', 'P', 'Q'],
  ['R', 'S', 'T', 'U', 'V', 'W'],
  ['X', 'Y', 'Z'],
];

const HELPER_TEXT =
  'Tocá una casilla y escribí con el teclado o la pantalla. Las flechas te mueven y Espacio cambia de dirección.';

/** Mismo corte que el CSS: pantalla completa con tablero a la izquierda y teclado/pistas a la derecha. */
const WIDE_FULLSCREEN_QUERY = '(min-width: 980px) and (min-height: 560px)';

type MessageTone = 'info' | 'ok' | 'bad';

interface Message {
  text: string;
  tone: MessageTone;
}

interface FocusState {
  cellIndex: number;
  direction: CruciDirection;
}

function initialFocusFor(board: ReturnType<typeof buildBoard>): FocusState {
  const cellIndex = board.editableCells[0] ?? -1;
  if (cellIndex < 0) return { cellIndex, direction: 'across' };
  const cell = board.cells[cellIndex];
  let direction: CruciDirection = 'across';
  if (cell.acrossEntry === null && cell.downEntry !== null) {
    direction = 'down';
  } else if (cell.acrossEntry !== null && cell.downEntry !== null) {
    const acrossLength = board.entries[cell.acrossEntry].answer.length;
    const downLength = board.entries[cell.downEntry].answer.length;
    direction = acrossLength >= downLength ? 'across' : 'down';
  }
  return { cellIndex, direction };
}

function CruciGame({ level, api }: GameProps<CruciConfig>) {
  const config = level.config;
  const board = useMemo(() => buildBoard(config), [config]);
  const initial = useMemo(() => createInitialLetters(board), [board]);
  const initialFocus = useMemo(() => initialFocusFor(board), [board]);

  const [letters, setLetters] = useState<string[]>(() => [...initial.letters]);
  const [revealed, setRevealed] = useState<boolean[]>(() => [...initial.revealed]);
  const [activeCell, setActiveCell] = useState<number>(initialFocus.cellIndex);
  const [direction, setDirection] = useState<CruciDirection>(initialFocus.direction);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [errors, setErrors] = useState(0);
  const [wrongMarks, setWrongMarks] = useState<Set<number>>(() => new Set<number>());
  const [message, setMessage] = useState<Message | null>(null);
  const [solved, setSolved] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [gridSize, setGridSize] = useState({ cell: 38, gap: 4 });

  const rootRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const cluesRef = useRef<HTMLElement>(null);
  const startedAtRef = useRef<number>(performance.now());
  const finishTimerRef = useRef<number | null>(null);

  const lettersRef = useRef(letters);
  const revealedRef = useRef(revealed);
  const activeCellRef = useRef(activeCell);
  const directionRef = useRef(direction);
  const hintsRef = useRef(hintsUsed);
  const errorsRef = useRef(errors);
  const solvedRef = useRef(solved);
  const fullscreenRef = useRef(fullscreen);

  lettersRef.current = letters;
  revealedRef.current = revealed;
  activeCellRef.current = activeCell;
  directionRef.current = direction;
  hintsRef.current = hintsUsed;
  errorsRef.current = errors;
  solvedRef.current = solved;
  fullscreenRef.current = fullscreen;

  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {});

  /* ---------------- reloj y ciclo de vida ---------------- */

  useEffect(() => {
    startedAtRef.current = performance.now();
    const id = window.setInterval(() => {
      if (!solvedRef.current) {
        setElapsedMs(performance.now() - startedAtRef.current);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(
    () => () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
      if (
        typeof document !== 'undefined' &&
        document.fullscreenElement &&
        typeof document.exitFullscreen === 'function'
      ) {
        void document.exitFullscreen().catch(() => {});
      }
    },
    [],
  );

  /* ---------------- pantalla completa ---------------- */

  const exitFullscreenMode = useCallback(() => {
    fullscreenRef.current = false;
    setFullscreen(false);
    if (
      typeof document !== 'undefined' &&
      document.fullscreenElement &&
      typeof document.exitFullscreen === 'function'
    ) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleFullscreenMode = useCallback(() => {
    if (fullscreenRef.current) {
      exitFullscreenMode();
      return;
    }
    fullscreenRef.current = true;
    setFullscreen(true);
    const element = rootRef.current;
    if (!element || typeof document === 'undefined' || document.fullscreenElement) return;
    const legacy = (
      element as HTMLElement & { webkitRequestFullscreen?: () => void }
    ).webkitRequestFullscreen;
    const tryLegacy = () => {
      if (typeof legacy === 'function') {
        try {
          legacy.call(element);
        } catch {
          /* El modo CSS de pantalla completa sigue activo. */
        }
      }
    };
    try {
      if (typeof element.requestFullscreen === 'function') {
        void element.requestFullscreen().catch(tryLegacy);
      } else {
        tryLegacy();
      }
    } catch {
      tryLegacy();
    }
  }, [exitFullscreenMode]);

  useEffect(() => {
    const handleChange = () => {
      if (typeof document === 'undefined') return;
      const nativeActive = Boolean(
        document.fullscreenElement ||
          (document as Document & { webkitFullscreenElement?: Element | null })
            .webkitFullscreenElement,
      );
      if (!nativeActive && fullscreenRef.current) {
        fullscreenRef.current = false;
        setFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
    };
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // El navegador sin Fullscreen API usa una superposición fija: quita el transform de la
    // página para que `position: fixed` se refiera al viewport y no al contenedor animado.
    document.body.classList.add('cruci-fs-active');
    return () => {
      document.body.style.overflow = previous;
      document.body.classList.remove('cruci-fs-active');
    };
  }, [fullscreen]);

  /* ---------------- tamaño de las casillas ---------------- */

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const compute = () => {
      const width = wrap.clientWidth;
      if (width <= 0) return;
      const compact = window.innerWidth <= 480;
      const gap = compact ? 3 : 5;
      const constrainHeight = fullscreen && window.matchMedia(WIDE_FULLSCREEN_QUERY).matches;
      const height = wrap.clientHeight;

      const byWidth = (width - gap * (board.cols - 1)) / board.cols;
      let cell = byWidth;
      if (constrainHeight && height > 80) {
        const byHeight = (height - gap * (board.rows - 1)) / board.rows;
        cell = Math.min(cell, byHeight);
      }
      const maxCell = fullscreen ? 72 : compact ? 52 : 50;
      cell = Math.floor(Math.min(cell, maxCell));
      cell = Math.max(16, cell);
      setGridSize((previous) =>
        previous.cell === cell && previous.gap === gap ? previous : { cell, gap },
      );
    };

    compute();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(compute);
      observer.observe(wrap);
    }
    window.addEventListener('resize', compute);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [board.cols, board.rows, fullscreen]);

  /* ---------------- estado derivado ---------------- */

  const activeEntryIndex =
    activeCell >= 0 ? activeEntryFor(board, activeCell, direction) : -1;
  const activeEntry = activeEntryIndex >= 0 ? board.entries[activeEntryIndex] : null;
  const activeEntrySet = new Set<number>(
    activeEntryIndex >= 0 ? board.entryCells[activeEntryIndex] : [],
  );
  const editableTotal = board.editableCells.length;
  const emptyCount = countEmptyCells(board, letters, revealed);
  const placedCount = Math.max(0, editableTotal - emptyCount);

  // En pantalla completa las listas de pistas tienen scroll propio: acerca la pista activa.
  useEffect(() => {
    const container = cluesRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>('.cruci-clue.is-active');
    if (!active) return;
    const list = active.closest<HTMLElement>('.cruci-clues__list');
    if (!list) return;
    const listRect = list.getBoundingClientRect();
    const rect = active.getBoundingClientRect();
    if (rect.top < listRect.top) {
      list.scrollTop -= listRect.top - rect.top + 8;
    } else if (rect.bottom > listRect.bottom) {
      list.scrollTop += rect.bottom - listRect.bottom + 8;
    }
  }, [activeEntryIndex]);

  /* ---------------- acciones ---------------- */

  function setActive(index: number, nextDirection?: CruciDirection) {
    activeCellRef.current = index;
    setActiveCell(index);
    if (nextDirection) {
      directionRef.current = nextDirection;
      setDirection(nextDirection);
    }
  }

  function clearWrong(index: number) {
    setWrongMarks((previous) => {
      if (!previous.has(index)) return previous;
      const next = new Set(previous);
      next.delete(index);
      return next;
    });
  }

  function completePuzzle() {
    if (solvedRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    setElapsedMs(elapsed);
    const total = board.editableCells.length;
    const score = scoreCruci({
      elapsedMs: elapsed,
      parTimeMs: config.parTimeMs,
      hintsUsed: hintsRef.current,
      errors: errorsRef.current,
    });
    setMessage({ text: '¡Crucigrama resuelto! Preparando tus resultados…', tone: 'ok' });
    sfx.play('correct');
    finishTimerRef.current = window.setTimeout(() => {
      finishTimerRef.current = null;
      api.finish({
        score,
        accuracy: 100,
        correct: total,
        total,
        durationMs: elapsed,
        details: [
          { label: 'Palabras', value: `${board.entries.length}` },
          { label: 'Pistas usadas', value: `${hintsRef.current}` },
          { label: 'Errores de comprobación', value: `${errorsRef.current}` },
          { label: 'Tiempo', value: formatClock(elapsed) },
        ],
      });
    }, 1100);
  }

  function runCheck(lettersArg: string[], revealedArg: boolean[], penalize: boolean) {
    if (solvedRef.current) return;
    const empty = countEmptyCells(board, lettersArg, revealedArg);
    if (empty > 0) {
      if (penalize) {
        setMessage({
          text:
            empty === 1
              ? 'Falta 1 letra para completar el crucigrama.'
              : `Faltan ${empty} letras para completar el crucigrama.`,
          tone: 'info',
        });
        sfx.play('click');
      }
      return;
    }

    if (isPuzzleSolved(board, lettersArg)) {
      completePuzzle();
      return;
    }

    const wrong = wrongCells(board, lettersArg, revealedArg);
    setWrongMarks(new Set(wrong));
    if (penalize) {
      errorsRef.current += 1;
      setErrors(errorsRef.current);
    }
    const firstWrong = wrong[0];
    if (firstWrong !== undefined) {
      const cell = board.cells[firstWrong];
      const currentDirection = directionRef.current;
      const keepsDirection =
        currentDirection === 'across' ? cell.acrossEntry !== null : cell.downEntry !== null;
      const nextDirection: CruciDirection = keepsDirection
        ? currentDirection
        : currentDirection === 'across'
          ? 'down'
          : 'across';
      setActive(firstWrong, nextDirection);
    }
    setMessage({
      text: `${
        wrong.length === 1
          ? 'Hay 1 letra mal ubicada.'
          : `Hay ${wrong.length} letras mal ubicadas.`
      } Revisá las casillas marcadas y probá de nuevo.${
        penalize ? ` (−${ERROR_PENALTY} pts)` : ''
      }`,
      tone: 'bad',
    });
    sfx.play('wrong');
  }

  function selectCell(index: number) {
    if (solvedRef.current) return;
    const cell = board.cells[index];
    if (!cell || cell.block) return;
    const currentDirection = directionRef.current;

    if (isEditableCell(board, revealedRef.current, index)) {
      if (activeCellRef.current === index) {
        const crossesBoth = cell.acrossEntry !== null && cell.downEntry !== null;
        if (crossesBoth) {
          setActive(index, currentDirection === 'across' ? 'down' : 'across');
        } else {
          setActive(index);
        }
        return;
      }
      const fitsDirection =
        currentDirection === 'across' ? cell.acrossEntry !== null : cell.downEntry !== null;
      setActive(index, fitsDirection ? currentDirection : currentDirection === 'across' ? 'down' : 'across');
      return;
    }

    // Casilla revelada (dada o pista): activa su palabra y lleva el cursor a una casilla editable.
    const primary: CruciDirection = currentDirection === 'across' ? 'across' : 'down';
    const other: CruciDirection = primary === 'across' ? 'down' : 'across';
    const candidates: CruciDirection[] = [];
    const hasPrimary =
      primary === 'across' ? cell.acrossEntry !== null : cell.downEntry !== null;
    const hasOther = other === 'across' ? cell.acrossEntry !== null : cell.downEntry !== null;
    if (hasPrimary) candidates.push(primary);
    if (hasOther) candidates.push(other);
    for (const candidate of candidates) {
      const entryIndex = activeEntryFor(board, index, candidate);
      if (entryIndex < 0) continue;
      const target = preferredCellInEntry(
        board,
        lettersRef.current,
        revealedRef.current,
        entryIndex,
      );
      if (target !== -1) {
        setActive(target, candidate);
        return;
      }
    }
  }

  function goToEntry(entryIndex: number) {
    if (entryIndex < 0 || solvedRef.current) return;
    const entry = board.entries[entryIndex];
    if (!entry) return;
    const target = preferredCellInEntry(
      board,
      lettersRef.current,
      revealedRef.current,
      entryIndex,
    );
    if (target === -1) return;
    setActive(target, entry.dir);
    setMessage(null);
  }

  function advanceAfterInput(
    nextLetters: string[],
    nextRevealed: boolean[],
    fromIndex: number,
  ) {
    const currentEntry = activeEntryFor(board, fromIndex, directionRef.current);
    let nextCell =
      currentEntry >= 0
        ? nextEmptyInEntry(board, nextLetters, nextRevealed, currentEntry, fromIndex)
        : -1;
    if (nextCell === -1) {
      const nextEntry = nextEntryWithEmpty(
        board,
        nextLetters,
        nextRevealed,
        currentEntry,
        1,
      );
      if (nextEntry >= 0) {
        const candidate = firstEmptyInEntry(board, nextLetters, nextRevealed, nextEntry);
        if (candidate !== -1) {
          setActive(candidate, board.entries[nextEntry].dir);
        }
      }
      return;
    }
    setActive(nextCell);
  }

  function handleLetter(raw: string) {
    if (solvedRef.current) return;
    const letter = normalizeLetter(raw);
    if (!letter) return;

    let index = activeCellRef.current;
    if (index < 0) return;
    if (!isEditableCell(board, revealedRef.current, index)) {
      const entryIndex = activeEntryFor(board, index, directionRef.current);
      const candidate =
        entryIndex >= 0
          ? preferredCellInEntry(board, lettersRef.current, revealedRef.current, entryIndex)
          : -1;
      if (candidate < 0) return;
      index = candidate;
      activeCellRef.current = index;
      setActiveCell(index);
    }

    const previousLetters = lettersRef.current;
    const wasEmpty = previousLetters[index] === '';
    const nextLetters = [...previousLetters];
    nextLetters[index] = letter;
    lettersRef.current = nextLetters;
    setLetters(nextLetters);
    clearWrong(index);
    setMessage((previous) => (previous && previous.tone !== 'ok' ? null : previous));
    sfx.play('click');

    const revealedNow = revealedRef.current;
    if (isPuzzleFilled(board, nextLetters, revealedNow)) {
      if (isPuzzleSolved(board, nextLetters)) {
        completePuzzle();
        return;
      }
      if (wasEmpty) {
        runCheck(nextLetters, revealedNow, true);
        return;
      }
      return;
    }

    advanceAfterInput(nextLetters, revealedNow, index);
  }

  function handleBackspace() {
    if (solvedRef.current) return;
    const index = activeCellRef.current;
    if (index < 0) return;
    const nextLetters = [...lettersRef.current];
    const revealedNow = revealedRef.current;

    if (isEditableCell(board, revealedNow, index)) {
      if (nextLetters[index] !== '') {
        nextLetters[index] = '';
        lettersRef.current = nextLetters;
        setLetters(nextLetters);
        clearWrong(index);
        setMessage((previous) => (previous && previous.tone !== 'ok' ? null : previous));
        sfx.play('click');
        return;
      }
      const entryIndex = activeEntryFor(board, index, directionRef.current);
      const previous =
        entryIndex >= 0
          ? previousEditableInEntry(board, revealedNow, entryIndex, index)
          : -1;
      if (previous === -1) return;
      setActive(previous);
      if (nextLetters[previous] !== '') {
        nextLetters[previous] = '';
        lettersRef.current = nextLetters;
        setLetters(nextLetters);
        clearWrong(previous);
        setMessage((current) => (current && current.tone !== 'ok' ? null : current));
        sfx.play('click');
      }
    }
  }

  function handleHint() {
    if (solvedRef.current) return;
    const lettersNow = lettersRef.current;
    const revealedNow = revealedRef.current;
    const currentCell = activeCellRef.current;
    const entryIndex =
      currentCell >= 0 ? activeEntryFor(board, currentCell, directionRef.current) : -1;
    const target = pickHintCell(board, lettersNow, revealedNow, currentCell, entryIndex);
    if (target === -1) {
      setMessage({
        text: 'No queda nada por revelar: el crucigrama ya está completo.',
        tone: 'info',
      });
      return;
    }

    const nextLetters = [...lettersNow];
    const nextRevealed = [...revealedNow];
    nextLetters[target] = board.cells[target].letter;
    nextRevealed[target] = true;
    lettersRef.current = nextLetters;
    revealedRef.current = nextRevealed;
    setLetters(nextLetters);
    setRevealed(nextRevealed);
    clearWrong(target);
    hintsRef.current += 1;
    setHintsUsed(hintsRef.current);
    sfx.play('flip');
    const targetCell = board.cells[target];
    setMessage({
      text: `Pista: en la fila ${targetCell.row + 1}, columna ${targetCell.col + 1} va la «${targetCell.letter}» (−${HINT_PENALTY} pts).`,
      tone: 'info',
    });

    if (isPuzzleFilled(board, nextLetters, nextRevealed)) {
      if (isPuzzleSolved(board, nextLetters)) {
        completePuzzle();
      } else {
        runCheck(nextLetters, nextRevealed, false);
      }
      return;
    }

    let nextCell =
      entryIndex >= 0
        ? nextEmptyInEntry(board, nextLetters, nextRevealed, entryIndex, target)
        : -1;
    if (nextCell === -1) {
      const nextEntry = nextEntryWithEmpty(board, nextLetters, nextRevealed, entryIndex, 1);
      if (nextEntry >= 0) {
        const candidate = firstEmptyInEntry(board, nextLetters, nextRevealed, nextEntry);
        if (candidate !== -1) {
          setActive(candidate, board.entries[nextEntry].dir);
          return;
        }
      }
      return;
    }
    setActive(nextCell);
  }

  function toggleDirection() {
    if (solvedRef.current) return;
    const next: CruciDirection = directionRef.current === 'across' ? 'down' : 'across';
    directionRef.current = next;
    setDirection(next);
    setMessage(null);
  }

  function handleCheck() {
    runCheck(lettersRef.current, revealedRef.current, true);
  }

  function moveCursor(rowStep: number, colStep: number) {
    const index = activeCellRef.current;
    if (index < 0) return;
    const next = moveInDirection(board, revealedRef.current, index, rowStep, colStep);
    if (next === index) return;
    const cell = board.cells[next];
    const currentDirection = directionRef.current;
    const keepsDirection =
      currentDirection === 'across' ? cell.acrossEntry !== null : cell.downEntry !== null;
    setActive(
      next,
      keepsDirection ? currentDirection : currentDirection === 'across' ? 'down' : 'across',
    );
    setMessage((previous) => (previous && previous.tone === 'bad' ? null : previous));
  }

  function jumpEntry(step: number) {
    const currentCell = activeCellRef.current;
    const currentEntry =
      currentCell >= 0 ? activeEntryFor(board, currentCell, directionRef.current) : -1;
    const nextEntry = nextEntryWithEmpty(
      board,
      lettersRef.current,
      revealedRef.current,
      currentEntry,
      step,
    );
    if (nextEntry >= 0) goToEntry(nextEntry);
  }

  /* ---------------- teclado físico ---------------- */

  keyHandlerRef.current = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const key = event.key;
    if (key === 'Escape') {
      if (fullscreenRef.current) {
        event.preventDefault();
        exitFullscreenMode();
      }
      return;
    }

    const isButton = target?.tagName === 'BUTTON';
    if (isButton && (key === 'Enter' || key === ' ' || key === 'Tab')) return;
    if (solvedRef.current) return;

    if (key === 'ArrowRight') {
      event.preventDefault();
      if (!event.repeat) moveCursor(0, 1);
      return;
    }
    if (key === 'ArrowLeft') {
      event.preventDefault();
      if (!event.repeat) moveCursor(0, -1);
      return;
    }
    if (key === 'ArrowDown') {
      event.preventDefault();
      if (!event.repeat) moveCursor(1, 0);
      return;
    }
    if (key === 'ArrowUp') {
      event.preventDefault();
      if (!event.repeat) moveCursor(-1, 0);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      if (!event.repeat) toggleDirection();
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      if (!event.repeat) handleBackspace();
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      if (!event.repeat) jumpEntry(event.shiftKey ? -1 : 1);
      return;
    }
    if (key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) handleCheck();
      return;
    }
    if (key.length === 1) {
      const letter = normalizeLetter(key);
      if (letter) {
        event.preventDefault();
        if (!event.repeat) handleLetter(letter);
      }
    }
  };

  useEffect(() => {
    const listener = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  /* ---------------- render ---------------- */

  const helperMessage: Message = message ?? { text: HELPER_TEXT, tone: 'info' };
  const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsedLabel = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
  const boardStyle = {
    '--cell': `${gridSize.cell}px`,
    '--gap': `${gridSize.gap}px`,
    '--cols': board.cols,
    '--rows': board.rows,
  } as CSSProperties;

  const blurAfter = (event: ReactMouseEvent<HTMLElement>) => event.currentTarget.blur();

  return (
    <div
      ref={rootRef}
      className={`play-area cruci-game ${fullscreen ? 'is-fullscreen' : ''} ${
        solved ? 'is-solved' : ''
      }`}
    >
      <div className="cruci-topbar">
        <div className="cruci-topbar__title">
          <span className="cruci-topbar__badge">
            <BookOpenText size={15} aria-hidden="true" /> Nivel {levelLabel(level.id)}
          </span>
          <strong>{level.name}</strong>
        </div>

        <div className="cruci-stats" aria-label="Progreso de la partida">
          <span className="cruci-stat" title="Tiempo transcurrido">
            <Clock size={14} aria-hidden="true" />
            <span>{elapsedLabel}</span>
          </span>
          <span
            className="cruci-stat"
            title={`${placedCount} de ${editableTotal} letras colocadas`}
          >
            <PencilLine size={14} aria-hidden="true" />
            <span>
              {placedCount}/{editableTotal}
            </span>
          </span>
          <span className="cruci-stat" title="Pistas usadas">
            <Lightbulb size={14} aria-hidden="true" />
            <span>{hintsUsed}</span>
          </span>
        </div>

        <div className="cruci-actions">
          <button
            type="button"
            className="cruci-tool"
            onClick={(event) => {
              handleHint();
              blurAfter(event);
            }}
            disabled={solved}
            aria-label={`Pedir una pista (resta ${HINT_PENALTY} puntos)`}
          >
            <Lightbulb size={16} aria-hidden="true" />
            <span>Pista</span>
            <small>−{HINT_PENALTY}</small>
          </button>
          <button
            type="button"
            className="cruci-tool"
            onClick={(event) => {
              handleCheck();
              blurAfter(event);
            }}
            disabled={solved}
            aria-label="Comprobar respuestas"
          >
            <CheckCheck size={16} aria-hidden="true" />
            <span>Comprobar</span>
          </button>
          <button
            type="button"
            className="cruci-tool cruci-tool--fullscreen"
            onClick={(event) => {
              toggleFullscreenMode();
              blurAfter(event);
            }}
            aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-pressed={fullscreen}
          >
            {fullscreen ? (
              <Minimize2 size={16} aria-hidden="true" />
            ) : (
              <Maximize2 size={16} aria-hidden="true" />
            )}
            <span>{fullscreen ? 'Salir' : 'Pantalla completa'}</span>
          </button>
        </div>
      </div>

      <div className="cruci-layout">
        <div className="cruci-main">
          <div className="cruci-active-clue">
            <button
              type="button"
              className="cruci-dir-toggle"
              onClick={(event) => {
                toggleDirection();
                blurAfter(event);
              }}
              aria-label={`Cambiar dirección (${activeEntry?.dir === 'down' ? 'vertical' : 'horizontal'})`}
              title="Cambiar dirección (Espacio)"
            >
              {activeEntry?.dir === 'down' ? (
                <>
                  <ArrowDown size={15} aria-hidden="true" /> Vertical
                </>
              ) : (
                <>
                  <ArrowRight size={15} aria-hidden="true" /> Horizontal
                </>
              )}
            </button>
            <p className="cruci-active-clue__text" aria-live="polite">
              {activeEntry ? (
                <>
                  <strong>{activeEntry.number}.</strong> {activeEntry.clue}
                </>
              ) : (
                '¡Crucigrama completado!'
              )}
            </p>
          </div>

          <div className="cruci-grid-wrap" ref={wrapRef}>
            <div
              className="cruci-grid"
              style={boardStyle}
              role="group"
              aria-label={`Tablero del crucigrama ${level.name}, ${board.cols} columnas por ${board.rows} filas`}
            >
              {board.cells.map((cell) => {
                if (cell.block) {
                  return (
                    <div
                      key={cell.index}
                      className="cruci-cell cruci-cell--block"
                      aria-hidden="true"
                    />
                  );
                }
                const value = letters[cell.index] ?? '';
                const isGiven = cell.given;
                const isHinted = revealed[cell.index] && !cell.given;
                const isActive = cell.index === activeCell && !solved;
                const inWord = activeEntrySet.has(cell.index) && !isActive && !solved;
                const isWrong = wrongMarks.has(cell.index);
                const className = [
                  'cruci-cell',
                  isGiven ? 'is-given' : '',
                  isHinted ? 'is-hinted' : '',
                  isActive ? 'is-active' : '',
                  inWord ? 'is-word' : '',
                  isWrong ? 'is-wrong' : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                const stateLabel = isGiven
                  ? 'letra revelada'
                  : isHinted
                    ? 'letra de pista'
                    : value
                      ? `letra ${value}`
                      : 'vacía';
                return (
                  <button
                    key={cell.index}
                    type="button"
                    className={className}
                    tabIndex={-1}
                    onClick={(event) => {
                      selectCell(cell.index);
                      blurAfter(event);
                    }}
                    aria-label={`Fila ${cell.row + 1}, columna ${cell.col + 1}: ${stateLabel}${
                      cell.number ? `, pista ${cell.number}` : ''
                    }${isActive ? ', seleccionada' : ''}`}
                    aria-pressed={isActive}
                  >
                    {cell.number !== null && (
                      <span className="cruci-cell__num" aria-hidden="true">
                        {cell.number}
                      </span>
                    )}
                    <span className="cruci-cell__letter" aria-hidden="true">
                      {value}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p
            className={`cruci-message is-${helperMessage.tone}`}
            role="status"
            aria-live="polite"
          >
            {helperMessage.text}
          </p>
        </div>

        <div className="cruci-keyboard" role="group" aria-label="Teclado en pantalla">
          {KEY_ROWS.flat().map((letter) => (
            <button
              key={letter}
              type="button"
              className="cruci-key"
              tabIndex={-1}
              disabled={solved}
              onClick={(event) => {
                handleLetter(letter);
                blurAfter(event);
              }}
              aria-label={`Letra ${letter}`}
            >
              {letter}
            </button>
          ))}
          <button
            type="button"
            className="cruci-key cruci-key--delete"
            tabIndex={-1}
            disabled={solved}
            onClick={(event) => {
              handleBackspace();
              blurAfter(event);
            }}
            aria-label="Borrar letra"
          >
            <Delete size={18} aria-hidden="true" />
            <span>Borrar</span>
          </button>
        </div>

        <aside className="cruci-side" ref={cluesRef} aria-label="Pistas del crucigrama">
          <section className="cruci-clues cruci-clues--across">
            <h3>
              <span>Horizontales</span>
              <ArrowRight size={14} aria-hidden="true" />
            </h3>
            <div className="cruci-clues__list">
              {board.acrossEntries.map((entryIndex) => {
                const entry = board.entries[entryIndex];
                const isActive = entryIndex === activeEntryIndex;
                return (
                  <button
                    key={entryIndex}
                    type="button"
                    className={`cruci-clue ${isActive ? 'is-active' : ''}`}
                    onClick={(event) => {
                      goToEntry(entryIndex);
                      blurAfter(event);
                    }}
                    aria-pressed={isActive}
                  >
                    <span className="cruci-clue__num">{entry.number}</span>
                    <span className="cruci-clue__text">{entry.clue}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="cruci-clues cruci-clues--down">
            <h3>
              <span>Verticales</span>
              <ArrowDown size={14} aria-hidden="true" />
            </h3>
            <div className="cruci-clues__list">
              {board.downEntries.map((entryIndex) => {
                const entry = board.entries[entryIndex];
                const isActive = entryIndex === activeEntryIndex;
                return (
                  <button
                    key={entryIndex}
                    type="button"
                    className={`cruci-clue ${isActive ? 'is-active' : ''}`}
                    onClick={(event) => {
                      goToEntry(entryIndex);
                      blurAfter(event);
                    }}
                    aria-pressed={isActive}
                  >
                    <span className="cruci-clue__num">{entry.number}</span>
                    <span className="cruci-clue__text">{entry.clue}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

const crucigramaCriollo: GameDefinition<CruciConfig> = {
  id: 'crucigrama-criollo',
  title: 'Crucigrama Criollo',
  tagline: 'Palabras de acá, cultura general y letras para completar.',
  description:
    '30 crucigramas ambientados en el español rioplatense y la cultura general: comidas, paisajes, historia argentina, música, literatura universal, ciencia y tecnología. Cada nivel trae palabras horizontales y verticales que se cruzan, con algunas letras ya reveladas y casillas para completar las que faltan. Incluye teclado en pantalla, pistas, comprobación de errores y modo pantalla completa.',
  category: 'palabras',
  icon: BookOpenText,
  accent: '#f7c948',
  howTo: [
    'Leé la pista de la palabra activa (arriba del tablero) y fijate en las casillas resaltadas. Las letras de color ya vienen reveladas; las demás las completás vos.',
    'Tocá una casilla para elegirla y escribí con el teclado o con el teclado en pantalla. Las flechas te mueven por el tablero, Espacio cambia entre horizontal y vertical, y Tab salta a la siguiente palabra con huecos.',
    'Cuando todas las casillas estén llenas, el juego comprueba el crucigrama automáticamente. También podés usar Comprobar cuando quieras: si hay letras mal, se marcan en rojo y perdés 25 puntos.',
    'Si te trabás, pedí una Pista: revela una letra y descuenta 55 puntos. Cuanto más rápido resuelvas y menos pistas uses, más alta será tu puntuación y más estrellas ganás.',
  ],
  controls: [
    'Tocá las casillas o las pistas',
    'Teclado físico: letras, flechas, Espacio, Tab, Retroceso',
    'Teclado en pantalla de la A a la Z con Ñ',
    'Botón Pantalla completa para jugar a pantalla completa',
  ],
  tip: 'Empezá por las palabras con letras reveladas y por las pistas más fáciles. Si una palabra no sale, cambiá de eje con Espacio o pasá a otra con Tab: las letras que cruzan suelen resolver el bloqueo. En los niveles Maestro, cada pista cuenta: reservalas para las palabras más largas.',
  levels: CRUCI_LEVELS,
  Component: CruciGame,
};

export default crucigramaCriollo;
