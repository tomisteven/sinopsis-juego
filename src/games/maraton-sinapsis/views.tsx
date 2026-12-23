import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  Hourglass,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import { QuizOptions } from '../../components/quiz/QuizUI';
import { sfx } from '../../lib/audio';
import { clamp } from '../../lib/random';
import {
  getMovableTiles,
  isSolved,
  slideTile,
  type SlideDirection,
} from '../puzzle-deslizante/logic';
import type {
  CazaChallenge,
  DeslizanteChallenge,
  QuizChallenge,
  ReflejoChallenge,
  SumaChallenge,
  SurvivalChallenge,
  TablaChallenge,
} from './logic';

export interface ChallengeOutcome {
  success: boolean;
  message?: string;
  speedRatio?: number;
  timeLeftMs?: number;
}

interface ViewProps<C extends SurvivalChallenge> {
  challenge: C;
  /** La ronda ya terminó (acierto o fallo): se ignora cualquier entrada. */
  locked: boolean;
  /** El fallo fue por tiempo agotado: conviene revelar la respuesta. */
  timeoutFailure: boolean;
  onResult: (outcome: ChallengeOutcome) => void;
}

const TILE_COLORS: Record<number, { background: string; color: string; boxShadow?: string }> = {
  2: { background: '#212b3d', color: '#cbd5e1' },
  4: { background: '#2b3b54', color: '#e2e8f0' },
  8: { background: '#0e7490', color: '#ecfeff' },
  16: { background: '#0891b2', color: '#ecfeff' },
  32: { background: '#4f46e5', color: '#eef2ff' },
  64: { background: '#7c3aed', color: '#f5f3ff' },
  128: { background: '#a21caf', color: '#fdf4ff' },
  256: { background: '#db2777', color: '#fff1f2' },
  512: { background: '#e11d48', color: '#fff1f2' },
  1024: { background: '#ea580c', color: '#fff7ed' },
  2048: { background: '#f59e0b', color: '#221500', boxShadow: '0 0 24px rgba(245, 158, 11, 0.5)' },
  4096: { background: '#facc15', color: '#221500', boxShadow: '0 0 28px rgba(250, 204, 21, 0.55)' },
};

function tileStyle(value: number): CSSProperties {
  const palette = TILE_COLORS[value] ?? {
    background: '#f472b6',
    color: '#22071a',
    boxShadow: '0 0 24px rgba(244, 114, 182, 0.5)',
  };
  return {
    background: palette.background,
    color: palette.color,
    boxShadow: palette.boxShadow ?? 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
  };
}

/* ==========================================================================
   Revelación previa (Cámara de Dígitos, Memoria Gemela, Simón Numérico)
   ========================================================================== */

function RevealStage({
  challenge,
  onDone,
}: {
  challenge: QuizChallenge;
  onDone: () => void;
}) {
  const reveal = challenge.reveal;
  const [activePad, setActivePad] = useState<number | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!reveal) {
      onDoneRef.current();
      return;
    }
    const timers: number[] = [];
    let total: number;
    if (reveal.type === 'simon') {
      const step = reveal.flashMs + reveal.gapMs;
      total = reveal.sequence.length * step;
      reveal.sequence.forEach((pad, index) => {
        const startAt = index * step + 60;
        timers.push(
          window.setTimeout(() => {
            setActivePad(pad);
            sfx.pad(pad);
          }, startAt),
        );
        timers.push(
          window.setTimeout(() => {
            setActivePad((current) => (current === pad ? null : current));
          }, startAt + reveal.flashMs),
        );
      });
      timers.push(
        window.setTimeout(() => {
          setActivePad(null);
          onDoneRef.current();
        }, total + 260),
      );
    } else {
      total = reveal.showMs;
      sfx.play('flip');
      timers.push(window.setTimeout(() => onDoneRef.current(), total + 140));
    }
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [reveal]);

  if (!reveal) return null;

  const bar = (
    <div className="marathon-reveal-bar" aria-hidden="true">
      <i
        style={{
          animationDuration: `${Math.max(
            300,
            reveal.type === 'simon'
              ? reveal.sequence.length * (reveal.flashMs + reveal.gapMs)
              : reveal.showMs,
          )}ms`,
        }}
      />
    </div>
  );

  if (reveal.type === 'digits') {
    return (
      <div className="marathon-reveal marathon-reveal--digits">
        <span className="quiz-eyebrow">{reveal.instruction}</span>
        <div className="marathon-digits" aria-label={`Número a memorizar: ${reveal.digits.join(', ')}`}>
          {reveal.digits.join('')}
        </div>
        {bar}
        <p className="marathon-reveal-hint">Memorízalo: en cuanto desaparezca empieza tu tiempo.</p>
      </div>
    );
  }

  if (reveal.type === 'cards') {
    return (
      <div className="marathon-reveal marathon-reveal--cards">
        <span className="quiz-eyebrow">Memoriza las cartas y fíjate en la casilla marcada</span>
        <div
          className="marathon-memory-grid"
          style={{ ['--cols' as string]: reveal.cols } as CSSProperties}
          role="img"
          aria-label="Cartas descubiertas durante unos segundos"
        >
          {reveal.cards.map((card, index) => (
            <span
              key={index}
              className={`marathon-memory-card ${index === reveal.askIndex ? 'is-target' : ''}`}
            >
              <span aria-hidden="true">{card.symbol}</span>
              {index === reveal.askIndex && <i aria-hidden="true">?</i>}
            </span>
          ))}
        </div>
        {bar}
      </div>
    );
  }

  return (
    <div className="marathon-reveal marathon-reveal--simon">
      <span className="quiz-eyebrow">Observa la secuencia de las casillas</span>
      <div
        className={`marathon-simon marathon-simon--pads-${reveal.pads}`}
        style={{ ['--cols' as string]: reveal.pads === 4 ? 2 : 3 } as CSSProperties}
        role="img"
        aria-label={`Secuencia de ${reveal.sequence.length} destellos`}
      >
        {Array.from({ length: reveal.pads }, (_, index) => (
          <span
            key={index}
            className={`marathon-simon__pad ${activePad === index ? 'is-active' : ''}`}
          >
            {index + 1}
          </span>
        ))}
      </div>
      {bar}
    </div>
  );
}

/* ==========================================================================
   Preguntas con opciones (10 juegos)
   ========================================================================== */

function QuizDisplay({ challenge }: { challenge: QuizChallenge }) {
  const { display } = challenge;

  if (display.type === 'equation') {
    const long = display.text.length > 11;
    return (
      <div className="quiz-card marathon-quiz-card">
        <div className={`equation ${long ? 'equation--algebra' : 'equation--xl'}`}>
          {display.text}
        </div>
      </div>
    );
  }

  if (display.type === 'sequence') {
    return (
      <div className="quiz-card quiz-card--sequence marathon-quiz-card">
        <div className="sequence-row">
          {display.chips.map((chip, index) =>
            chip === null ? (
              <span key={index} className="sequence-chip sequence-chip--missing">
                ?
              </span>
            ) : (
              <span key={index} className="sequence-chip">
                {chip}
              </span>
            ),
          )}
        </div>
      </div>
    );
  }

  if (display.type === 'balance') {
    return (
      <div className="quiz-card quiz-card--balance marathon-quiz-card">
        <div className="balance-lines">
          {display.lines.map((line, index) => (
            <div key={index} className="balance-line">
              {line}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (display.type === 'sudoku') {
    const { size, cells, missingIndex, boxRows, boxCols } = display;
    return (
      <div
        className={`marathon-sudoku marathon-sudoku--size-${size}`}
        role="img"
        aria-label={`Sudoku de ${size} por ${size} con una casilla marcada sin resolver`}
      >
        {cells.map((value, index) => {
          const row = Math.floor(index / size);
          const col = index % size;
          const classes = [
            'marathon-sudoku__cell',
            index === missingIndex ? 'is-missing' : '',
            value === 0 && index !== missingIndex ? 'is-empty' : '',
            (col + 1) % boxCols === 0 && col < size - 1 ? 'is-box-right' : '',
            (row + 1) % boxRows === 0 && row < size - 1 ? 'is-box-bottom' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <span key={index} className={classes}>
              {index === missingIndex ? '?' : value > 0 ? value : ''}
            </span>
          );
        })}
      </div>
    );
  }

  if (display.type === 'nonogram') {
    const { size, clues, cells, hiddenRow } = display;
    return (
      <div
        className="marathon-nono"
        style={{ ['--n' as string]: size } as CSSProperties}
        role="img"
        aria-label={`Nonograma de ${size} por ${size} con la fila ${hiddenRow + 1} oculta`}
      >
        <span className="marathon-nono__corner" aria-hidden="true" />
        {clues.cols.map((clue, col) => (
          <span key={`col-${col}`} className="marathon-nono__colclue">
            {(clue.length > 0 ? clue : [0]).map((run, index) => (
              <i key={index}>{run}</i>
            ))}
          </span>
        ))}
        {clues.rows.map((clue, row) => (
          <Fragment key={`row-${row}`}>
            <span className="marathon-nono__rowclue">
              {(clue.length > 0 ? clue : [0]).join(' ')}
            </span>
            {cells.slice(row * size, row * size + size).map((value, col) => {
              const index = row * size + col;
              const hidden = row === hiddenRow || value === -1;
              return (
                <span
                  key={index}
                  className={`marathon-nono__cell ${hidden ? 'is-hidden' : ''} ${
                    !hidden && value === 1 ? 'is-filled' : ''
                  }`}
                >
                  {hidden ? '?' : ''}
                </span>
              );
            })}
          </Fragment>
        ))}
      </div>
    );
  }

  if (display.type === 'f2048') {
    return (
      <div
        className={`f2048-board f2048-board--size-${display.size} marathon-f2048`}
        style={{ ['--n' as string]: display.size } as CSSProperties}
        role="img"
        aria-label={`Tablero de 2048 de ${display.size} por ${display.size}`}
      >
        {display.board.map((value, index) => (
          <div key={index} className={`f2048-cell ${value === 0 ? 'is-empty' : ''}`}>
            {value > 0 && (
              <div className="f2048-tile" style={tileStyle(value)}>
                <span>{value}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (display.type === 'code-clues') {
    return (
      <div className="marathon-code">
        <div className="marathon-code__rows">
          {display.rows.map((row, index) => (
            <div key={index} className="marathon-code__row">
              <span className="marathon-code__index">{index + 1}</span>
              <div className="marathon-code__digits">
                {row.guess.map((digit, digitIndex) => (
                  <span
                    key={digitIndex}
                    className={`code-mark code-mark--${row.marks[digitIndex]}`}
                  >
                    {digit}
                  </span>
                ))}
              </div>
              <div className="marathon-code__legend">
                <span className="feedback-pill feedback-pill--exact">
                  {row.exact} en su sitio
                </span>
                <span className="feedback-pill feedback-pill--misplaced">
                  {row.misplaced} en otro sitio
                </span>
              </div>
            </div>
          ))}
        </div>
        <p className="marathon-code__hint">
          <span>
            <i className="mark-dot mark-dot--exact" aria-hidden="true" /> verde = dígito y posición
            correctos
          </span>
          <span>
            <i className="mark-dot mark-dot--misplaced" aria-hidden="true" /> ámbar = está, pero en
            otra posición
          </span>
        </p>
      </div>
    );
  }

  return null;
}

export function QuizChallengeView({
  challenge,
  locked,
  timeoutFailure,
  revealing,
  onResult,
  onRevealDone,
}: ViewProps<QuizChallenge> & {
  revealing: boolean;
  onRevealDone: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const selectedRef = useRef<number | null>(null);
  const lockedRef = useRef(locked);
  const revealingRef = useRef(revealing);
  lockedRef.current = locked;
  revealingRef.current = revealing;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const choose = useCallback(
    (index: number) => {
      if (lockedRef.current || revealingRef.current || selectedRef.current !== null) return;
      if (index < 0 || index >= challenge.options.length) return;
      selectedRef.current = index;
      setSelected(index);
      sfx.play('select');
      const correct = index === challenge.answer;
      onResultRef.current(
        correct
          ? { success: true }
          : {
              success: false,
              message: `Casi… la respuesta era ${challenge.options[challenge.answer]}`,
            },
      );
    },
    [challenge],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const numeric = Number(event.key);
      const isNumber = /^[1-9]$/.test(event.key);
      const letterIndex =
        event.key.length === 1 ? 'abcd'.indexOf(event.key.toLowerCase()) : -1;
      if (isNumber) {
        event.preventDefault();
        choose(numeric - 1);
      } else if (letterIndex >= 0) {
        event.preventDefault();
        choose(letterIndex);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [choose]);

  if (challenge.reveal && revealing) {
    return <RevealStage challenge={challenge} onDone={onRevealDone} />;
  }

  const displaySelected =
    selected !== null ? selected : timeoutFailure ? -1 : null;

  return (
    <div className="marathon-quiz">
      {challenge.display.type !== 'none' && <QuizDisplay challenge={challenge} />}
      <QuizOptions
        options={challenge.options}
        selected={displaySelected}
        answer={challenge.answer}
        onSelect={choose}
        columns={challenge.optionColumns}
        size={challenge.optionSize}
        variant={challenge.optionVariant === 'duel' ? 'duel' : 'default'}
        label={`Opciones para ${challenge.prompt}`}
      />
    </div>
  );
}

/* ==========================================================================
   Suma Exacta
   ========================================================================== */

export function SumaChallengeView({ challenge, locked, onResult }: ViewProps<SumaChallenge>) {
  const [selected, setSelected] = useState<number[]>([]);
  const selectedRef = useRef<number[]>([]);
  const doneRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const sum = selected.reduce((total, index) => total + challenge.tiles[index], 0);

  const pickTile = (index: number) => {
    if (doneRef.current || lockedRef.current) return;
    if (selectedRef.current.includes(index)) return;
    const next = [...selectedRef.current, index];
    selectedRef.current = next;
    setSelected(next);
    const total = next.reduce((accumulator, tileIndex) => accumulator + challenge.tiles[tileIndex], 0);
    if (total === challenge.target) {
      doneRef.current = true;
      onResultRef.current({ success: true });
    } else if (total > challenge.target) {
      doneRef.current = true;
      onResultRef.current({
        success: false,
        message: `Te pasaste: ${total} > ${challenge.target}`,
      });
    } else if (next.length === challenge.tiles.length) {
      doneRef.current = true;
      onResultRef.current({
        success: false,
        message: `No quedan fichas: te faltó llegar a ${challenge.target}`,
      });
    } else {
      sfx.play('select');
    }
  };

  const ratio = Math.min(1, sum / challenge.target);

  return (
    <div className="suma-layout marathon-suma">
      <div className="suma-panel">
        <div className="suma-target-card">
          <span className="suma-target__label">Objetivo exacto</span>
          <strong className="suma-target__value">{challenge.target}</strong>
          <span className="suma-target__hint">
            Suma fichas hasta {challenge.target} justo. Si te pasas, pierdes la racha.
          </span>
        </div>
        <div
          className={`suma-meter ${sum > challenge.target ? 'is-over' : ''} ${
            sum === challenge.target ? 'is-solved' : ''
          }`}
        >
          <div className="suma-meter__numbers">
            <span>Tu suma</span>
            <strong>
              {sum} <span>/ {challenge.target}</span>
            </strong>
          </div>
          <div className="suma-meter__track" aria-hidden="true">
            <div className="suma-meter__fill" style={{ width: `${ratio * 100}%` }} />
          </div>
        </div>
      </div>

      <div
        className={`suma-board ${sum === challenge.target ? 'is-solved' : ''}`}
        style={{ ['--n' as string]: challenge.gridSize } as CSSProperties}
        role="group"
        aria-label={`Fichas para sumar ${challenge.target}`}
      >
        {challenge.tiles.map((value, index) => {
          const isSelected = selected.includes(index);
          return (
            <button
              key={index}
              type="button"
              className={`suma-tile ${isSelected ? 'is-selected' : ''} ${
                sum > challenge.target && isSelected ? 'is-over' : ''
              } ${sum === challenge.target && isSelected ? 'is-exact' : ''}`}
              onClick={() => pickTile(index)}
              disabled={locked || isSelected}
              aria-pressed={isSelected}
              aria-label={`Ficha ${value}${isSelected ? ', seleccionada' : ''}`}
            >
              {value}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   Tabla Veloz
   ========================================================================== */

export function TablaChallengeView({ challenge, locked, onResult }: ViewProps<TablaChallenge>) {
  const total = challenge.size * challenge.size;
  const [progress, setProgress] = useState(0);
  const [wrongValue, setWrongValue] = useState<number | null>(null);
  const progressRef = useRef(0);
  const doneRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const expected =
    challenge.order === 'asc' ? progress + 1 : total - progress;

  const pick = (value: number) => {
    if (doneRef.current || lockedRef.current) return;
    if (value !== expected) {
      doneRef.current = true;
      setWrongValue(value);
      onResultRef.current({
        success: false,
        message: `Tocaba el ${expected}, no el ${value}`,
      });
      return;
    }
    progressRef.current += 1;
    setProgress(progressRef.current);
    if (progressRef.current >= total) {
      doneRef.current = true;
      onResultRef.current({ success: true });
      return;
    }
    sfx.play('click');
  };

  return (
    <div className="tabla-game marathon-tabla">
      <div className="tabla-next-value">
        <span>
          Toca el <strong>{expected}</strong>
        </span>
        <span className="marathon-tabla__progress">
          {progress}/{total}
        </span>
      </div>
      <div
        className={`tabla-board tabla-board--size-${challenge.size}`}
        style={{ ['--n' as string]: challenge.size } as CSSProperties}
        role="group"
        aria-label={`Tabla de ${challenge.size} por ${challenge.size}. Busca el ${expected}.`}
      >
        {challenge.numbers.map((value) => {
          const isDone =
            challenge.order === 'asc' ? value <= progress : value > total - progress;
          const isWrong = wrongValue === value;
          return (
            <button
              key={value}
              type="button"
              className={`tabla-cell ${isDone ? 'is-done' : ''} ${isWrong ? 'is-wrong' : ''}`}
              onClick={() => pick(value)}
              disabled={locked || isDone}
              aria-label={isDone ? `${value}, encontrado` : `Número ${value}`}
            >
              <span>{value}</span>
              {isDone && <Check className="tabla-cell__check" size={16} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   Caza Números
   ========================================================================== */

export function CazaChallengeView({ challenge, locked, onResult }: ViewProps<CazaChallenge>) {
  const [picked, setPicked] = useState<number | null>(null);
  const doneRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const pick = (hole: number, value: number) => {
    if (doneRef.current || lockedRef.current) return;
    doneRef.current = true;
    setPicked(hole);
    if (hole === challenge.targetHole) {
      onResultRef.current({ success: true });
    } else {
      onResultRef.current({
        success: false,
        message: `No era el ${value}: ${challenge.prompt.toLowerCase()}`,
      });
    }
  };

  const cardByHole = new Map(challenge.cards.map((card) => [card.hole, card]));

  return (
    <div className="marathon-caza">
      <div
        className={`caza-board caza-board--holes-${challenge.holes}`}
        style={{ ['--cols' as string]: challenge.columns } as CSSProperties}
        role="group"
        aria-label={challenge.prompt}
      >
        {Array.from({ length: challenge.holes }, (_, hole) => {
          const card = cardByHole.get(hole);
          if (!card) {
            return (
              <div key={hole} className="caza-hole" aria-hidden="true">
                <span className="caza-hole__empty" />
              </div>
            );
          }
          const isPicked = picked === hole;
          const showHit = locked && hole === challenge.targetHole;
          const showWrong = isPicked && hole !== challenge.targetHole;
          return (
            <div key={hole} className="caza-hole">
              <button
                type="button"
                className={`caza-card ${showHit ? 'is-hit' : ''} ${showWrong ? 'is-wrong' : ''}`}
                onClick={() => pick(hole, card.value)}
                disabled={locked}
                aria-label={`Número ${card.value}`}
              >
                {card.value}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==========================================================================
   Reflejo Verde
   ========================================================================== */

type ReflejoPhase = 'waiting' | 'decoy' | 'go' | 'result' | 'falseStart';

export function ReflejoChallengeView({ challenge, locked, onResult }: ViewProps<ReflejoChallenge>) {
  const { plan, maxReactionMs } = challenge;
  const [phase, setPhase] = useState<ReflejoPhase>('waiting');
  const [headline, setHeadline] = useState('');
  const phaseRef = useRef<ReflejoPhase>('waiting');
  const doneRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const goAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  const setPhaseSafe = (next: ReflejoPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const scheduleRef = useRef<(callback: () => void, delay: number) => void>(() => {});
  scheduleRef.current = (callback, delay) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((timer) => timer !== id);
      callback();
    }, delay);
    timersRef.current.push(id);
  };

  useEffect(() => {
    const schedule = (callback: () => void, delay: number) =>
      scheduleRef.current(callback, delay);
    const timers: number[] = [];

    if (plan.decoyAtMs !== null && plan.decoyMs > 0) {
      timers.push(
        window.setTimeout(() => {
          if (doneRef.current || phaseRef.current !== 'waiting') return;
          setPhaseSafe('decoy');
          setHeadline('Casi…');
          sfx.play('tick');
        }, plan.decoyAtMs),
      );
      timers.push(
        window.setTimeout(() => {
          if (doneRef.current || phaseRef.current !== 'decoy') return;
          setPhaseSafe('waiting');
          setHeadline('');
        }, plan.decoyAtMs + plan.decoyMs),
      );
    }

    timers.push(
      window.setTimeout(() => {
        if (doneRef.current) return;
        goAtRef.current = performance.now();
        setPhaseSafe('go');
        setHeadline('¡AHORA!');
        sfx.play('go');
        schedule(() => {
          if (doneRef.current) return;
          doneRef.current = true;
          setPhaseSafe('falseStart');
          setHeadline('Demasiado lento');
          onResultRef.current({
            success: false,
            message: `Demasiado lento: el margen era de ${Math.round(maxReactionMs)} ms`,
          });
        }, maxReactionMs + 20);
      }, plan.waitMs),
    );

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, maxReactionMs]);

  const handleInput = useCallback(() => {
    if (doneRef.current || lockedRef.current || locked) return;
    const current = phaseRef.current;
    if (current === 'waiting' || current === 'decoy') {
      doneRef.current = true;
      setPhaseSafe('falseStart');
      setHeadline('¡Demasiado pronto!');
      onResultRef.current({
        success: false,
        message:
          current === 'decoy'
            ? 'Picaste el cebo ámbar: había que esperar el verde'
            : 'Te adelantaste: había que esperar el verde',
      });
      return;
    }
    if (current === 'go') {
      doneRef.current = true;
      const reaction = Math.max(0, performance.now() - goAtRef.current);
      if (reaction > maxReactionMs + 30) {
        setPhaseSafe('falseStart');
        setHeadline('Demasiado lento');
        onResultRef.current({
          success: false,
          message: `Demasiado lento: el margen era de ${Math.round(maxReactionMs)} ms`,
        });
        return;
      }
      setPhaseSafe('result');
      setHeadline(`${Math.round(reaction)} ms`);
      onResultRef.current({
        success: true,
        speedRatio: clamp(1 - reaction / maxReactionMs, 0, 1),
        timeLeftMs: Math.max(0, maxReactionMs - reaction),
      });
    }
  }, [locked, maxReactionMs]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === 'Space' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleInput();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleInput]);

  let title = 'Espera…';
  let subtitle = 'No toques hasta que el panel se ponga verde.';
  if (phase === 'decoy') {
    title = 'Casi…';
    subtitle = 'Todavía no: este aviso ámbar es un cebo.';
  } else if (phase === 'go') {
    title = '¡AHORA!';
    subtitle = 'Toca el panel o pulsa Espacio lo más rápido que puedas.';
  } else if (phase === 'result') {
    title = headline;
    subtitle = '¡Buen reflejo! El tiempo restante suma puntos extra.';
  } else if (phase === 'falseStart') {
    title = headline || '¡Demasiado pronto!';
    subtitle = 'La racha termina con el primer fallo.';
  }

  return (
    <div className="play-area reflejo-game marathon-reflejo">
      <button
        type="button"
        className={`reflejo-pad reflejo-pad--${phase}`}
        onClick={handleInput}
        aria-label={`Panel de reacción: ${title}. ${subtitle}`}
      >
        <span className="reflejo-pad__glow" aria-hidden="true" />
        <span className="reflejo-pad__icon">
          {phase === 'go' ? (
            <Zap size={48} strokeWidth={2.4} aria-hidden="true" />
          ) : phase === 'decoy' ? (
            <Eye size={42} aria-hidden="true" />
          ) : phase === 'result' ? (
            <Timer size={42} aria-hidden="true" />
          ) : phase === 'falseStart' ? (
            <X size={46} strokeWidth={2.6} aria-hidden="true" />
          ) : (
            <Hourglass size={42} aria-hidden="true" />
          )}
        </span>
        <span className="reflejo-pad__text">
          <strong className="reflejo-pad__title">{title}</strong>
          <span className="reflejo-pad__subtitle">{subtitle}</span>
        </span>
        {phase === 'waiting' && (
          <span className="reflejo-wait-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        {phase === 'go' && <span className="reflejo-pad__pulse" aria-hidden="true" />}
      </button>
      <p className="reflejo-help">
        Margen máximo: <strong>{Math.round(maxReactionMs)} ms</strong>. Tocar antes del verde (o en
        el cebo ámbar) termina la racha. También funciona con <kbd>Espacio</kbd>.
      </p>
    </div>
  );
}

/* ==========================================================================
   Puzzle Deslizante (3×3)
   ========================================================================== */

export function DeslizanteChallengeView({
  challenge,
  locked,
  onResult,
}: ViewProps<DeslizanteChallenge>) {
  const size = 3;
  const [tiles, setTiles] = useState<number[]>(() => [...challenge.tiles]);
  const [moves, setMoves] = useState(0);
  const tilesRef = useRef(tiles);
  const movesRef = useRef(0);
  const doneRef = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const pointerStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const swipeGuardRef = useRef(false);
  const swipeGuardTimerRef = useRef<number | null>(null);

  const moveTile = useCallback(
    (tileIndex: number) => {
      if (doneRef.current || lockedRef.current) return;
      const current = tilesRef.current;
      if (!getMovableTiles(current, size).includes(tileIndex)) return;
      const next = slideTile(current, size, tileIndex);
      tilesRef.current = next;
      setTiles(next);
      movesRef.current += 1;
      setMoves(movesRef.current);

      if (isSolved(next)) {
        doneRef.current = true;
        onResultRef.current({ success: true });
        return;
      }
      if (movesRef.current >= challenge.maxMoves) {
        doneRef.current = true;
        onResultRef.current({
          success: false,
          message: `Sin movimientos: ${movesRef.current}/${challenge.maxMoves} y el puzzle seguía desordenado`,
        });
        return;
      }
      sfx.play('click');
    },
    [challenge.maxMoves],
  );

  const moveInDirection = useCallback(
    (direction: SlideDirection) => {
      if (doneRef.current || lockedRef.current) return;
      const current = tilesRef.current;
      const blank = current.indexOf(0);
      if (blank === -1) return;
      const row = Math.floor(blank / size);
      const col = blank % size;
      let target = -1;
      if (direction === 'up' && row < size - 1) target = blank + size;
      else if (direction === 'down' && row > 0) target = blank - size;
      else if (direction === 'left' && col < size - 1) target = blank + 1;
      else if (direction === 'right' && col > 0) target = blank - 1;
      if (target >= 0) moveTile(target);
    },
    [moveTile],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const key = event.key.toLowerCase();
      let direction: SlideDirection | null = null;
      if (key === 'arrowup' || key === 'w') direction = 'up';
      else if (key === 'arrowdown' || key === 's') direction = 'down';
      else if (key === 'arrowleft' || key === 'a') direction = 'left';
      else if (key === 'arrowright' || key === 'd') direction = 'right';
      if (direction) {
        event.preventDefault();
        moveInDirection(direction);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moveInDirection]);

  useEffect(
    () => () => {
      if (swipeGuardTimerRef.current !== null) {
        window.clearTimeout(swipeGuardTimerRef.current);
      }
    },
    [],
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointerStartRef.current = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;

    // Un gesto de deslizar no debe activar además el click de la ficha de origen.
    swipeGuardRef.current = true;
    if (swipeGuardTimerRef.current !== null) {
      window.clearTimeout(swipeGuardTimerRef.current);
    }
    swipeGuardTimerRef.current = window.setTimeout(() => {
      swipeGuardTimerRef.current = null;
      swipeGuardRef.current = false;
    }, 140);

    if (Math.abs(dx) > Math.abs(dy)) moveInDirection(dx > 0 ? 'right' : 'left');
    else moveInDirection(dy > 0 ? 'down' : 'up');
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
  };

  const movable = new Set(getMovableTiles(tiles, size));
  const movesLeft = Math.max(0, challenge.maxMoves - moves);

  return (
    <div className="play-area slide-game marathon-slide">
      <div className="marathon-slide__hud">
        <span className={`hud-chip ${movesLeft <= 2 ? 'is-low' : ''}`}>
          <span className="hud-chip__label">Movimientos</span>
          <strong>
            {moves}
            <span className="hud-chip__muted">/{challenge.maxMoves}</span>
          </strong>
        </span>
        <span className="marathon-slide__hint">
          Toca, desliza el dedo o usa las <kbd>flechas</kbd>.
        </span>
      </div>

      <div
        className="slide-board slide-board--size-3"
        style={{ ['--n' as string]: size } as CSSProperties}
        role="group"
        aria-label="Puzzle deslizante de 3 por 3"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {tiles.map((value, index) => {
          if (value === 0) {
            return <div key="blank" className="slide-blank" aria-hidden="true" />;
          }
          const isMovable = movable.has(index);
          const isPlaced = value === index + 1;
          return (
            <button
              key={value}
              type="button"
              className={`slide-tile ${isMovable ? 'is-movable' : ''} ${
                isPlaced ? 'is-placed' : ''
              }`}
              onClick={() => {
                if (swipeGuardRef.current) return;
                moveTile(index);
              }}
              disabled={locked || !isMovable || doneRef.current}
              aria-label={`Ficha ${value}${isPlaced ? ', en su sitio' : ''}${
                isMovable ? ', se puede mover' : ''
              }`}
            >
              {value}
            </button>
          );
        })}
      </div>

      <div className="marathon-slide__dpad" role="group" aria-label="Mover ficha con flechas">
        <button
          type="button"
          onClick={() => moveInDirection('up')}
          disabled={locked}
          aria-label="Mover ficha hacia arriba"
        >
          <ArrowUp size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveInDirection('left')}
          disabled={locked}
          aria-label="Mover ficha hacia la izquierda"
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveInDirection('down')}
          disabled={locked}
          aria-label="Mover ficha hacia abajo"
        >
          <ArrowDown size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => moveInDirection('right')}
          disabled={locked}
          aria-label="Mover ficha hacia la derecha"
        >
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
