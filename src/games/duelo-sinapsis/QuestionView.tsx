import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, ListChecks } from 'lucide-react';
import { QuizOptions } from '../../components/quiz/QuizUI';
import { sfx } from '../../lib/audio';
import { QuizDisplay, RevealStage } from '../maraton-sinapsis/views';
import {
  normalizeDuelWord,
  type DuelAnswerValue,
  type DuelCruciRound,
  type DuelQuizRound,
  type DuelRound,
  type DuelSopaRound,
} from './logic';
import { findWordForSelection, lineBetween } from './sopa';

export type DuelRoundPhase = 'reveal' | 'answering' | 'waiting' | 'result';

interface DuelQuestionProps {
  round: DuelRound;
  phase: DuelRoundPhase;
  /** Respuesta de este jugador: opción, casillas o texto; null si todavía no respondió. */
  value: DuelAnswerValue | null;
  /** Sopa: casillas de las palabras que este jugador ya encontró en rondas anteriores. */
  foundCells: readonly number[];
  foundWordIds: readonly number[];
  /** Sopa tiempo completo: ids de las palabras encontradas durante la ronda (para el tiempo agotado). */
  onProgress?: (wordIds: number[]) => void;
  onAnswer: (value: DuelAnswerValue) => void;
  onRevealDone: () => void;
}

/**
 * Contenido interactivo de una ronda del duelo. Según el tipo de ronda muestra opciones
 * múltiples (con revelación previa si corresponde), la sopa de letras o las casillas del
 * crucigrama. La corrección recién se muestra cuando ambos respondieron o se agotó el tiempo.
 */
export function DuelQuestion(props: DuelQuestionProps) {
  if (props.round.kind === 'quiz') return <QuizQuestion {...props} round={props.round} />;
  if (props.round.kind === 'sopa') return <SopaQuestion {...props} round={props.round} />;
  return <CruciQuestion {...props} round={props.round} />;
}

/* ==========================================================================
   Opción múltiple (juegos de Sinapsis y cultura general)
   ========================================================================== */

function QuizQuestion({
  round,
  phase,
  value,
  onAnswer,
  onRevealDone,
}: DuelQuestionProps & { round: DuelQuizRound }) {
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;

  useEffect(() => {
    if (phase !== 'answering') return;
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const numeric = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
      const letter = event.key.length === 1 ? 'abcd'.indexOf(event.key.toLowerCase()) : -1;
      const index = numeric >= 0 ? numeric : letter;
      if (index >= 0 && index < round.options.length) {
        event.preventDefault();
        onAnswerRef.current(index);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, round.options.length]);

  if (round.reveal && phase === 'reveal') {
    return (
      <div className="duel-question duel-question--reveal">
        <RevealStage reveal={round.reveal} onDone={onRevealDone} />
      </div>
    );
  }

  const correct = phase === 'result';
  const selected = typeof value === 'number' ? value : null;
  const picked = phase === 'answering' || phase === 'waiting';

  return (
    <div className={`duel-question ${correct ? 'is-result' : ''}`}>
      {round.display.type !== 'none' && <QuizDisplay display={round.display} />}

      {correct ? (
        <QuizOptions
          options={round.options}
          selected={selected ?? -1}
          answer={round.answer}
          onSelect={() => {}}
          columns={round.optionColumns}
          size={round.optionSize}
          variant={round.optionVariant === 'duel' ? 'duel' : 'default'}
          label={`Respuestas de la ronda ${round.id}`}
        />
      ) : (
        <div
          className={`option-grid option-grid--cols-${round.optionColumns} option-grid--${round.optionSize} ${
            round.optionVariant === 'duel' ? 'option-grid--duel' : ''
          }`}
          role="group"
          aria-label="Opciones de respuesta"
        >
          {round.options.map((option, index) => {
            const isPicked = selected === index;
            const dimmed = picked && selected !== null && !isPicked;
            return (
              <button
                key={`${index}-${option}`}
                type="button"
                className={`option-btn duel-option ${isPicked ? 'is-picked' : ''} ${
                  dimmed ? 'is-dimmed' : ''
                }`}
                disabled={phase !== 'answering'}
                onClick={() => onAnswer(index)}
                aria-label={`Opción ${index + 1}: ${option}`}
                aria-pressed={isPicked}
              >
                <kbd className="option-btn__key" aria-hidden="true">
                  {index + 1}
                </kbd>
                <span className="option-btn__value">{option}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   Sopa de letras
   ========================================================================== */

function cellFromPoint(x: number, y: number): number | null {
  const element = document.elementFromPoint(x, y) as HTMLElement | null;
  const cell = element?.closest<HTMLElement>('[data-sopa-cell]');
  if (!cell) return null;
  const index = Number(cell.dataset.sopaCell);
  return Number.isInteger(index) ? index : null;
}

function sameCellSet(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((value, index) => value === sortedB[index]);
}

type SopaNotice = { text: string; tone: 'ok' | 'bad' };

function SopaQuestion({
  round,
  phase,
  value,
  foundCells,
  foundWordIds,
  onProgress,
  onAnswer,
}: DuelQuestionProps & { round: DuelSopaRound }) {
  const complete = round.sopaMode === 'completa';
  const wordRound = round.sopaMode === 'palabra' ? round : null;
  const boardRound = round.sopaMode === 'completa' ? round : null;
  const [anchor, setAnchor] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ start: number; end: number } | null>(null);
  const [notice, setNotice] = useState<SopaNotice | null>(null);
  const [localIds, setLocalIds] = useState<number[]>([]);
  const [localCells, setLocalCells] = useState<number[]>([]);
  const pointerRef = useRef<{ pointerId: number; start: number; end: number } | null>(null);
  const localIdsRef = useRef<number[]>([]);
  const noticeTimerRef = useRef<number | null>(null);
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const answering = phase === 'answering';
  const valueIds = useMemo(() => {
    if (!complete || !Array.isArray(value)) return [];
    return value.filter((item): item is number => typeof item === 'number');
  }, [complete, value]);
  const foundWordSet = useMemo(() => {
    if (!complete) return new Set<number>(foundWordIds);
    return new Set<number>([...localIds, ...valueIds]);
  }, [complete, foundWordIds, localIds, valueIds]);
  const foundCellSet = useMemo(() => {
    if (!complete) return new Set<number>(foundCells);
    const set = new Set<number>(localCells);
    if (boardRound) {
      for (const placement of boardRound.placements) {
        if (foundWordSet.has(placement.wordId)) {
          for (const cell of placement.cells) set.add(cell);
        }
      }
    }
    return set;
  }, [complete, foundCells, localCells, boardRound, foundWordSet]);
  const pickedCells = useMemo(
    () => (wordRound && Array.isArray(value) ? value : []),
    [wordRound, value],
  );
  const pickedSet = useMemo(() => new Set(pickedCells), [pickedCells]);

  const previewCells = useMemo(() => {
    if (!answering) return [];
    if (drag) {
      if (drag.start === drag.end) return [drag.start];
      return lineBetween(drag.start, drag.end, round.rows, round.cols) ?? [drag.start];
    }
    return anchor !== null ? [anchor] : [];
  }, [answering, drag, anchor, round.rows, round.cols]);
  const previewSet = useMemo(() => new Set(previewCells), [previewCells]);

  // En tiempo completo, al terminar la ronda se revelan las palabras que el jugador no encontró.
  const revealSet = useMemo(() => {
    if (phase !== 'result') return new Set<number>();
    if (wordRound) return new Set(wordRound.answerCells);
    if (!boardRound) return new Set<number>();
    const set = new Set<number>();
    for (const placement of boardRound.placements) {
      if (!foundWordSet.has(placement.wordId)) {
        for (const cell of placement.cells) set.add(cell);
      }
    }
    return set;
  }, [phase, wordRound, boardRound, foundWordSet]);

  useEffect(() => {
    setAnchor(null);
    setDrag(null);
    setNotice(null);
    localIdsRef.current = [];
    setLocalIds([]);
    setLocalCells([]);
    pointerRef.current = null;
  }, [round.id]);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    },
    [],
  );

  const showNotice = (text: string, tone: SopaNotice['tone'] = 'bad') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 1900);
  };

  const attempt = (cells: number[]) => {
    if (phaseRef.current !== 'answering' || cells.length < 2) return;
    if (boardRound) {
      const wordId = findWordForSelection(boardRound, cells[0], cells[cells.length - 1]);
      if (wordId === null) {
        sfx.play('tick');
        showNotice('Esa no es una palabra de la sopa. Seguí intentando.');
        return;
      }
      const word = boardRound.words.find((item) => item.id === wordId);
      if (localIdsRef.current.includes(wordId)) {
        sfx.play('tick');
        setAnchor(null);
        setDrag(null);
        showNotice(`Ya encontraste ${word?.word ?? 'esa palabra'}.`);
        return;
      }
      const nextIds = [...localIdsRef.current, wordId];
      localIdsRef.current = nextIds;
      setLocalIds(nextIds);
      const placement = boardRound.placements.find((item) => item.wordId === wordId);
      if (placement) {
        setLocalCells((previous) => [...new Set([...previous, ...placement.cells])]);
      }
      onProgressRef.current?.(nextIds);
      setAnchor(null);
      setDrag(null);
      sfx.play('correct');
      if (nextIds.length >= boardRound.words.length) {
        setNotice(null);
        onAnswerRef.current(nextIds);
        return;
      }
      showNotice(`¡Bien! Encontraste ${word?.word ?? 'una palabra'}.`, 'ok');
      return;
    }
    if (wordRound && sameCellSet(cells, wordRound.answerCells)) {
      setNotice(null);
      setAnchor(null);
      setDrag(null);
      onAnswerRef.current(cells);
      return;
    }
    sfx.play('tick');
    showNotice('Esa no es la palabra que buscamos. Seguí intentando.');
  };

  const handleCellTap = (cell: number) => {
    if (phaseRef.current !== 'answering') return;
    if (anchor === null) {
      setAnchor(cell);
      setNotice(null);
      return;
    }
    if (anchor === cell) {
      setAnchor(null);
      return;
    }
    const cells = lineBetween(anchor, cell, round.rows, round.cols);
    setAnchor(null);
    if (cells && cells.length >= 2) attempt(cells);
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!answering) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (cell === null) return;
    event.preventDefault();
    pointerRef.current = { pointerId: event.pointerId, start: cell, end: cell };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Navegadores sin captura de puntero: el arrastre sigue funcionando dentro de la grilla. */
    }
    setNotice(null);
    setDrag({ start: cell, end: cell });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pointer = pointerRef.current;
    if (!pointer || pointer.pointerId !== event.pointerId || !answering) return;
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
    if (!answering) return;

    if (end !== pointer.start) {
      const cells = lineBetween(pointer.start, end, round.rows, round.cols);
      setAnchor(null);
      if (cells && cells.length >= 2) attempt(cells);
      return;
    }

    // Toque sin arrastre: el primero marca el inicio y el segundo cierra la palabra.
    handleCellTap(pointer.start);
  };

  const handlePointerCancel = () => {
    pointerRef.current = null;
    setDrag(null);
  };

  const handleCellClick = (event: ReactMouseEvent<HTMLButtonElement>, cell: number) => {
    // Los clics de puntero ya se procesan con eventos pointer; esto cubre teclado (Enter/Espacio).
    if (event.detail !== 0) return;
    handleCellTap(cell);
  };

  const letters = useMemo(() => round.grid.split(''), [round.grid]);
  const foundCount = complete ? foundWordSet.size : 0;

  return (
    <div className={`duel-question duel-sopa ${complete ? 'duel-sopa--completa' : ''}`}>
      {complete && (
        <div className="duel-sopa-progress" role="status" aria-live="polite">
          <ListChecks size={14} aria-hidden="true" /> {foundCount} de {round.words.length}{' '}
          palabras encontradas
        </div>
      )}

      <div className="duel-sopa-words" aria-label="Palabras de la sopa">
        {round.words.map((word) => {
          const isCurrent = wordRound ? word.id === wordRound.wordId : false;
          const done =
            foundWordSet.has(word.id) || (isCurrent && pickedCells.length > 0);
          const missed = phase === 'result' && !done && (complete || isCurrent);
          return (
            <span
              key={word.id}
              className={`duel-sopa-word ${isCurrent ? 'is-current' : ''} ${
                done ? 'is-done' : ''
              } ${missed ? 'is-missed' : ''}`}
            >
              {done && <Check size={12} aria-hidden="true" />}
              {word.word}
            </span>
          );
        })}
      </div>

      <div
        className={`duel-sopa-grid ${answering ? '' : 'is-locked'} ${
          complete ? 'duel-sopa-grid--completa' : ''
        } ${round.cols >= 16 ? 'duel-sopa-grid--grande' : ''}`}
        style={{ ['--sopa-cols' as string]: round.cols } as CSSProperties}
        role="group"
        aria-label={`Sopa de letras de ${round.rows} por ${round.cols}. ${
          answering
            ? complete
              ? 'Arrastrá de la primera a la última letra para encontrar las palabras.'
              : 'Arrastrá de la primera a la última letra de la palabra.'
            : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {letters.map((letter, index) => {
          const classes = [
            'duel-sopa-cell',
            foundCellSet.has(index) ? 'is-found' : '',
            pickedSet.has(index) && phase !== 'result' ? 'is-picked' : '',
            previewSet.has(index) ? 'is-preview' : '',
            revealSet.has(index) ? 'is-target' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={index}
              type="button"
              data-sopa-cell={index}
              className={classes}
              disabled={!answering}
              onClick={(event) => handleCellClick(event, index)}
              aria-label={`Letra ${letter}, fila ${Math.floor(index / round.cols) + 1}, columna ${
                (index % round.cols) + 1
              }`}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <p
        className={`duel-sopa-notice ${notice ? (notice.tone === 'ok' ? 'is-ok' : 'is-bad') : ''}`}
        role="status"
        aria-live="polite"
      >
        {notice?.text ?? '\u00A0'}
      </p>
    </div>
  );
}

/* ==========================================================================
   Crucigrama: completar la palabra a partir de la pista
   ========================================================================== */

function buildCruciCandidate(
  answer: string,
  revealIndices: readonly number[],
  typed: string,
): string {
  const revealed = new Set(revealIndices);
  let typedIndex = 0;
  let out = '';
  for (let index = 0; index < answer.length; index += 1) {
    if (revealed.has(index)) {
      out += answer[index];
    } else {
      out += typed[typedIndex] ?? '';
      typedIndex += 1;
    }
  }
  return out;
}

function CruciQuestion({
  round,
  phase,
  onAnswer,
}: DuelQuestionProps & { round: DuelCruciRound }) {
  const [typed, setTyped] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;

  const answering = phase === 'answering';
  const showCorrect = phase === 'result';
  const revealedSet = useMemo(() => new Set(round.revealIndices), [round.revealIndices]);
  const blankOrder = useMemo(
    () =>
      Array.from({ length: round.answerWord.length }, (_, index) => index).filter(
        (index) => !revealedSet.has(index),
      ),
    [round.answerWord.length, revealedSet],
  );
  const blankCount = blankOrder.length;
  const candidate = useMemo(
    () => buildCruciCandidate(round.answerWord, round.revealIndices, typed),
    [round.answerWord, round.revealIndices, typed],
  );
  const normalizedAnswer = useMemo(() => normalizeDuelWord(round.answerWord), [round.answerWord]);
  const isComplete = typed.length >= blankCount;

  useEffect(() => {
    if (!answering) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [answering]);

  // Al completar la palabra correcta se envía sola, para que el duelo no se trabe.
  useEffect(() => {
    if (!answering || !isComplete) return;
    if (normalizeDuelWord(candidate) === normalizedAnswer) {
      onAnswerRef.current(candidate);
    }
  }, [answering, isComplete, candidate, normalizedAnswer]);

  const submit = () => {
    if (!answering || !isComplete) return;
    onAnswerRef.current(candidate);
  };

  const handleChange = (raw: string) => {
    if (!answering) return;
    setTyped(normalizeDuelWord(raw).slice(0, blankCount));
  };

  const nextBlank = answering && typed.length < blankCount ? blankOrder[typed.length] : null;

  return (
    <div className="duel-question duel-cruci">
      <div
        className={`duel-cruci-boxes ${answering ? 'is-active' : ''} ${
          showCorrect ? 'is-result' : ''
        }`}
        style={{ ['--cruci-len' as string]: round.answerWord.length } as CSSProperties}
      >
        {Array.from({ length: round.answerWord.length }, (_, index) => {
          const revealed = revealedSet.has(index);
          const typedIndex = blankOrder.indexOf(index);
          const letter = showCorrect
            ? round.answerWord[index]
            : revealed
              ? round.answerWord[index]
              : typed[typedIndex] ?? '';
          const classes = [
            'duel-cruci-box',
            revealed ? 'is-revealed' : '',
            letter ? 'is-filled' : '',
            index === nextBlank ? 'is-next' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <span
              key={index}
              className={classes}
              data-cruci-box={index}
              data-revealed={revealed ? 'true' : undefined}
              aria-hidden="true"
            >
              {letter || '\u00A0'}
            </span>
          );
        })}
        {answering && (
          <input
            ref={inputRef}
            className="duel-cruci-input"
            value={typed}
            onChange={(event) => handleChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                submit();
              }
            }}
            maxLength={blankCount}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            enterKeyHint="done"
            aria-label={`Escribí la palabra de ${round.answerWord.length} letras`}
          />
        )}
      </div>

      {answering && (
        <div className="duel-cruci-actions">
          <span className="duel-cruci-count" aria-hidden="true">
            {typed.length}/{blankCount} letras
          </span>
          <button
            type="button"
            className="btn btn--secondary duel-cruci-submit"
            onClick={submit}
            disabled={!isComplete}
          >
            <Check size={16} aria-hidden="true" /> Responder
          </button>
        </div>
      )}
    </div>
  );
}
