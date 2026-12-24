import { LEVELS } from './levels';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Clock, Eraser, Grid2x2, Lightbulb } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatClock } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  findConflicts,
  getSudokuPuzzle,
  isCompleteAndValid,
  scoreSudoku,
  SUDOKU_MAX_HINTS,
  type SudokuConfig,
} from './logic';


type NoticeTone = 'neutral' | 'bad' | 'good';

interface Notice {
  text: string;
  tone: NoticeTone;
}

const DEFAULT_NOTICE: Notice = {
  text: 'Elige una casilla vacía y coloca un número. Las casillas con números claros son fijas.',
  tone: 'neutral',
};

function SudokuGame({ level, api }: GameProps<SudokuConfig>) {
  const config = level.config;
  const [puzzleData] = useState(() => getSudokuPuzzle(config));
  const initialRef = useRef<number[]>(puzzleData.puzzle);
  const solutionRef = useRef<number[]>(puzzleData.solution);
  const firstEmpty = useMemo(
    () => puzzleData.puzzle.findIndex((value) => value === 0),
    [puzzleData],
  );

  const [board, setBoard] = useState<number[]>(() => [...puzzleData.puzzle]);
  const boardRef = useRef(board);
  boardRef.current = board;

  const [selected, setSelected] = useState(firstEmpty >= 0 ? firstEmpty : 0);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = useRef(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const hintsUsedRef = useRef(0);
  const [hinted, setHinted] = useState<Set<number>>(() => new Set());
  const [elapsedMs, setElapsedMs] = useState(0);
  const [notice, setNotice] = useState<Notice>(DEFAULT_NOTICE);

  const endedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    startedAtRef.current = performance.now();
    const id = window.setInterval(() => {
      if (endedRef.current) return;
      setElapsedMs(performance.now() - startedAtRef.current);
    }, 100);
    timerRef.current = id;
    return () => {
      window.clearInterval(id);
      timerRef.current = null;
    };
  }, []);

  const totalCells = config.size * config.size;
  const conflicts = useMemo(() => findConflicts(board, config), [board, config]);
  const remainingCounts = useMemo(() => {
    const counts = new Array<number>(config.size + 1).fill(0);
    for (const value of board) {
      if (value >= 1 && value <= config.size) counts[value] += 1;
    }
    return counts;
  }, [board, config.size]);

  const selectedLocked = initialRef.current[selected] !== 0;
  const hintsLeft = SUDOKU_MAX_HINTS - hintsUsed;

  const nextEmptyAfter = (from: number, nextBoard: readonly number[]): number | null => {
    for (let offset = 1; offset <= totalCells; offset += 1) {
      const candidate = (from + offset) % totalCells;
      if (initialRef.current[candidate] === 0 && nextBoard[candidate] === 0) return candidate;
    }
    return null;
  };

  const finishWin = (finalBoard: number[]) => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = Math.max(1, performance.now() - startedAtRef.current);
    const mistakeCount = mistakesRef.current;
    const hintCount = hintsUsedRef.current;
    const score = scoreSudoku({
      elapsedMs: elapsed,
      parTimeMs: config.parTimeMs,
      mistakes: mistakeCount,
      hintsUsed: hintCount,
    });
    const playerCells = finalBoard.reduce(
      (count, value, index) => (initialRef.current[index] === 0 && value !== 0 ? count + 1 : count),
      0,
    );
    const correct = Math.max(1, playerCells);
    api.finish({
      score,
      accuracy: (correct / (correct + mistakeCount)) * 100,
      correct,
      total: correct + mistakeCount,
      durationMs: elapsed,
      details: [
        { label: 'Tiempo', value: formatClock(elapsed) },
        { label: 'Errores', value: `${mistakeCount}` },
        { label: 'Pistas', value: `${hintCount}/${SUDOKU_MAX_HINTS}` },
      ],
    });
  };

  const selectCell = (index: number) => {
    if (endedRef.current) return;
    selectedRef.current = index;
    setSelected(index);
    if (initialRef.current[index] !== 0) {
      setNotice({ text: 'Casilla fija: elige una casilla vacía para colocar un número.', tone: 'neutral' });
    } else {
      setNotice((current) => (current.tone === 'neutral' && current.text !== DEFAULT_NOTICE.text ? DEFAULT_NOTICE : current));
    }
  };

  const placeDigit = (digit: number) => {
    if (endedRef.current || digit < 1 || digit > config.size) return;
    const index = selectedRef.current;
    const current = boardRef.current;
    if (initialRef.current[index] !== 0) {
      setNotice({ text: 'Casilla fija: elige una casilla vacía para colocar un número.', tone: 'neutral' });
      sfx.play('wrong');
      return;
    }
    if (current[index] === digit) return;

    const next = [...current];
    next[index] = digit;
    const nextConflicts = findConflicts(next, config);

    if (hinted.has(index)) {
      const nextHinted = new Set(hinted);
      nextHinted.delete(index);
      setHinted(nextHinted);
    }

    if (nextConflicts[index]) {
      mistakesRef.current += 1;
      setMistakes(mistakesRef.current);
      setNotice({
        text: '¡Conflicto! Ese número ya está en la misma fila, columna o caja. Puedes cambiarlo.',
        tone: 'bad',
      });
      sfx.play('wrong');
      boardRef.current = next;
      setBoard(next);
      return;
    }

    sfx.play('select');
    setNotice({ text: '', tone: 'neutral' });
    boardRef.current = next;
    setBoard(next);

    if (isCompleteAndValid(next, config)) {
      finishWin(next);
      return;
    }
    const nextCell = nextEmptyAfter(index, next);
    if (nextCell !== null) {
      selectedRef.current = nextCell;
      setSelected(nextCell);
    }
  };

  const eraseDigit = () => {
    if (endedRef.current) return;
    const index = selectedRef.current;
    if (initialRef.current[index] !== 0 || boardRef.current[index] === 0) return;
    const next = [...boardRef.current];
    next[index] = 0;
    boardRef.current = next;
    setBoard(next);
    if (hinted.has(index)) {
      const nextHinted = new Set(hinted);
      nextHinted.delete(index);
      setHinted(nextHinted);
    }
    setNotice({ text: '', tone: 'neutral' });
    sfx.play('click');
  };

  const revealHint = () => {
    if (endedRef.current || hintsUsedRef.current >= SUDOKU_MAX_HINTS) return;
    const current = boardRef.current;
    let target = selectedRef.current;
    if (target < 0 || initialRef.current[target] !== 0 || current[target] !== 0) {
      target = current.findIndex(
        (value, index) => initialRef.current[index] === 0 && value === 0,
      );
    }
    if (target === -1) {
      setNotice({ text: 'No quedan casillas vacías donde colocar una pista.', tone: 'neutral' });
      return;
    }
    const value = solutionRef.current[target];
    const next = [...current];
    next[target] = value;
    hintsUsedRef.current += 1;
    setHintsUsed(hintsUsedRef.current);
    const nextHinted = new Set(hinted);
    nextHinted.add(target);
    setHinted(nextHinted);
    boardRef.current = next;
    setBoard(next);
    selectedRef.current = target;
    setSelected(target);
    sfx.play('start');

    const conflictsAfter = findConflicts(next, config);
    setNotice({
      text: conflictsAfter[target]
        ? `Pista colocada: ${value}. Revisa los números en rojo que chocan con ella.`
        : `Pista colocada: ${value} en la casilla seleccionada.`,
      tone: conflictsAfter[target] ? 'bad' : 'good',
    });

    if (isCompleteAndValid(next, config)) {
      finishWin(next);
      return;
    }
    const nextCell = nextEmptyAfter(target, next);
    if (nextCell !== null) {
      selectedRef.current = nextCell;
      setSelected(nextCell);
    }
  };

  // Atajos de teclado: dígitos, flechas para moverse y Retroceso para borrar.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (/^[1-9]$/.test(event.key)) {
        const digit = Number(event.key);
        if (digit <= config.size) {
          event.preventDefault();
          placeDigit(digit);
        }
        return;
      }
      if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        eraseDigit();
        return;
      }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        const size = config.size;
        const current = selectedRef.current;
        let row = Math.floor(current / size);
        let col = current % size;
        if (event.key === 'ArrowUp') row = Math.max(0, row - 1);
        else if (event.key === 'ArrowDown') row = Math.min(size - 1, row + 1);
        else if (event.key === 'ArrowLeft') col = Math.max(0, col - 1);
        else if (event.key === 'ArrowRight') col = Math.min(size - 1, col + 1);
        const nextCell = row * size + col;
        selectedRef.current = nextCell;
        setSelected(nextCell);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const selectedRow = Math.floor(selected / config.size);
  const selectedCol = selected % config.size;
  const selectedBox =
    Math.floor(selectedRow / config.boxRows) * (config.size / config.boxCols) +
    Math.floor(selectedCol / config.boxCols);
  const selectedValue = board[selected];

  return (
    <div className="play-area sudoku-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <Clock size={15} aria-hidden="true" />
            <span className="hud-chip__label">Tiempo</span>
            <strong>{formatClock(elapsedMs)}</strong>
          </div>
          <div className={`hud-chip ${mistakes > 0 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Errores</span>
            <strong>{mistakes}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Pistas</span>
            <strong>
              {hintsLeft}
              <span className="hud-chip__muted">/{SUDOKU_MAX_HINTS}</span>
            </strong>
          </div>
        </div>
      </div>

      <div className="sudoku-layout">
        <div
          className={`sudoku-board sudoku-board--size-${config.size}`}
          style={{ ['--n' as string]: config.size } as CSSProperties}
          role="group"
          aria-label={`Sudoku de ${config.size} por ${config.size}`}
        >
          {board.map((value, index) => {
            const row = Math.floor(index / config.size);
            const col = index % config.size;
            const box =
              Math.floor(row / config.boxRows) * (config.size / config.boxCols) +
              Math.floor(col / config.boxCols);
            const isGiven = initialRef.current[index] !== 0;
            const isSelected = index === selected;
            const isConflict = conflicts[index];
            const isPeek =
              !isSelected &&
              (row === selectedRow || col === selectedCol || box === selectedBox);
            const isSame = !isSelected && value !== 0 && value === selectedValue;
            const isBoxRight = col < config.size - 1 && (col + 1) % config.boxCols === 0;
            const isBoxBottom = row < config.size - 1 && (row + 1) % config.boxRows === 0;
            const classes = [
              'sudoku-cell',
              isGiven ? 'is-given' : '',
              !isGiven && value !== 0 ? 'is-user' : '',
              hinted.has(index) ? 'is-hinted' : '',
              isPeek ? 'is-peek' : '',
              isSame ? 'is-same' : '',
              isConflict ? 'is-conflict' : '',
              isSelected ? 'is-selected' : '',
              isBoxRight ? 'is-box-right' : '',
              isBoxBottom ? 'is-box-bottom' : '',
              col === config.size - 1 ? 'is-last-col' : '',
              row === config.size - 1 ? 'is-last-row' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={index}
                type="button"
                className={classes}
                onClick={() => selectCell(index)}
                aria-label={`Fila ${row + 1}, columna ${col + 1}: ${
                  value === 0 ? 'vacía' : isGiven ? `${value} fija` : `${value}`
                }${isConflict ? ', conflicto' : ''}`}
                aria-pressed={isSelected}
              >
                {value !== 0 ? value : ''}
              </button>
            );
          })}
        </div>

        <div className="sudoku-side">
          <div
            className="sudoku-pad"
            style={{ ['--pad-cols' as string]: config.size === 4 ? 2 : 3 } as CSSProperties}
            role="group"
            aria-label="Teclado numérico del sudoku"
          >
            {Array.from({ length: config.size }, (_, index) => index + 1).map((digit) => {
              const remaining = Math.max(0, config.size - (remainingCounts[digit] ?? 0));
              return (
                <button
                  key={digit}
                  type="button"
                  className="sudoku-key"
                  onClick={() => placeDigit(digit)}
                  disabled={selectedLocked || remaining <= 0}
                  aria-label={`Número ${digit}, ${remaining === 0 ? 'completo' : `quedan ${remaining}`}`}
                >
                  <span>{digit}</span>
                  <small>{remaining === 0 ? '✓' : remaining}</small>
                </button>
              );
            })}
          </div>

          <div className="sudoku-actions">
            <button
              type="button"
              className="btn btn--ghost sudoku-action"
              onClick={eraseDigit}
              disabled={selectedLocked || board[selected] === 0}
            >
              <Eraser size={15} aria-hidden="true" /> Borrar
            </button>
            <button
              type="button"
              className="btn btn--ghost sudoku-action sudoku-action--hint"
              onClick={revealHint}
              disabled={hintsLeft <= 0}
            >
              <Lightbulb size={15} aria-hidden="true" /> Pista ({hintsLeft})
            </button>
          </div>

          <p
            className={`sudoku-status ${
              notice.tone === 'bad' ? 'is-bad' : notice.tone === 'good' ? 'is-good' : ''
            }`}
            aria-live="polite"
          >
            {notice.text || 'Cada fila, columna y caja debe tener todos los números sin repetir.'}
          </p>

          <p className="sudoku-legend">
            Rellena las casillas vacías con números del 1 al {config.size} sin repetir ninguno en
            cada fila, columna y caja {config.boxRows}×{config.boxCols}. Las pistas cuestan 80 puntos
            y cada conflicto 35.
          </p>
        </div>
      </div>
    </div>
  );
}

const sudokuEstelar: GameDefinition<SudokuConfig> = {
  id: 'sudoku-estelar',
  title: 'Sudoku Estelar',
  tagline: 'Deducción pura: cada número en su sitio, del 4×4 al 9×9.',
  description:
    'Diez sudokus con solución única, del mini 4×4 al 9×9 más exigente. Coloca los números sin repetirlos en filas, columnas y cajas, con pistas de ayuda, detección de conflictos y tiempos de referencia para cada nivel.',
  category: 'numeros',
  icon: Grid2x2,
  accent: '#63c7ff',
  howTo: [
    'Toca una casilla vacía y elige un número del teclado (o usa las teclas 1–9 y las flechas para moverte).',
    'Cada fila, columna y caja debe contener todos los números del 1 al tamaño del tablero sin repetir. Si un número choca con otro, se marca en rojo y suma un error.',
    'Completa todo el tablero para superar el nivel. Cuanto menos tardes y menos errores o pistas uses, mayor será tu puntuación.',
  ],
  controls: ['Toca casilla + número', 'Teclas 1–9 · Flechas · Retroceso'],
  tip: 'Empieza por las filas, columnas o cajas con más números fijas. Cuando un número solo cabe en una casilla de una caja, colócalo; las cajas con más pistas suelen abrir el resto del tablero.',
  levels: LEVELS,
  Component: SudokuGame,
};

export default sudokuEstelar;
