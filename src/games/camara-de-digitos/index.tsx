import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Delete, ScanEye } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  applyRecall,
  digitsEqual,
  generateDigits,
  OPERATION_INSTRUCTION,
  OPERATION_LABEL,
  resolveOperation,
  roundPointsCamara,
  sequenceLength,
  type CamaraConfig,
  type RecallOperation,
} from './logic';

const LEVELS: LevelDefinition<CamaraConfig>[] = [
  {
    id: 1,
    name: 'Primer destello',
    difficulty: 'Fácil',
    summary: 'Números de 4 a 8 cifras, tres segundos para memorizar y escríbelos en el mismo orden.',
    config: { rounds: 5, startDigits: 4, step: 1, showMs: 3000, mode: 'forward' },
    targets: [250, 390, 500],
  },
  {
    id: 2,
    name: 'Más dígitos',
    difficulty: 'Fácil',
    summary: 'Empiezas con 5 cifras y el número se oculta a los 2,5 segundos. Cinco rondas.',
    config: { rounds: 5, startDigits: 5, step: 1, showMs: 2500, mode: 'forward' },
    targets: [260, 405, 520],
  },
  {
    id: 3,
    name: 'Velocidad luz',
    difficulty: 'Medio',
    summary: 'Solo 1,8 segundos para fotografiar cada número. El resto, igual que siempre.',
    config: { rounds: 5, startDigits: 5, step: 1, showMs: 1800, mode: 'forward' },
    targets: [270, 420, 540],
  },
  {
    id: 4,
    name: 'Al revés',
    difficulty: 'Medio',
    summary: 'Nueva regla: después de memorizar, escribe los dígitos en orden inverso.',
    config: { rounds: 5, startDigits: 4, step: 1, showMs: 2600, mode: 'reverse' },
    targets: [260, 390, 500],
  },
  {
    id: 5,
    name: 'Reverso largo',
    difficulty: 'Medio',
    summary: 'Seis rondas en orden inverso, de 4 a 9 cifras y 2 segundos de exhibición.',
    config: { rounds: 6, startDigits: 4, step: 1, showMs: 2000, mode: 'reverse' },
    targets: [330, 510, 670],
  },
  {
    id: 6,
    name: 'Ordena las cifras',
    difficulty: 'Medio',
    summary: 'Memoriza el número y escríbelo de menor a mayor. Las repeticiones cuentan.',
    config: { rounds: 5, startDigits: 5, step: 1, showMs: 2400, mode: 'ascending' },
    targets: [280, 430, 545],
  },
  {
    id: 7,
    name: 'Sin margen',
    difficulty: 'Difícil',
    summary: 'Vuelve al orden directo con 6 cifras iniciales, 1,4 segundos y seis rondas.',
    config: { rounds: 6, startDigits: 6, step: 1, showMs: 1400, mode: 'forward' },
    targets: [360, 560, 735],
  },
  {
    id: 8,
    name: 'Reverso exprés',
    difficulty: 'Difícil',
    summary: 'Seis rondas en orden inverso con 1,5 segundos por número. Un despiste y vuelves a empezar.',
    config: { rounds: 6, startDigits: 5, step: 1, showMs: 1500, mode: 'reverse' },
    targets: [350, 540, 700],
  },
  {
    id: 9,
    name: 'Mezcla total',
    difficulty: 'Experto',
    summary: 'Cada ronda elige al azar si debes escribir directo, al revés o de menor a mayor. 1,7 segundos.',
    config: { rounds: 6, startDigits: 5, step: 1, showMs: 1700, mode: 'mixed' },
    targets: [345, 535, 695],
  },
  {
    id: 10,
    name: 'Cámara maestra',
    difficulty: 'Maestro',
    summary: 'Seis rondas desde 6 cifras, 1,3 segundos y reglas mezcladas. Solo para mentes fotográficas.',
    config: { rounds: 6, startDigits: 6, step: 1, showMs: 1300, mode: 'mixed' },
    targets: [380, 590, 760],
  },
];

type CamaraPhase = 'show' | 'input' | 'correct' | 'error';

function CamaraGame({ level, api }: GameProps<CamaraConfig>) {
  const config = level.config;
  const [phase, setPhase] = useState<CamaraPhase>('show');
  const [roundIndex, setRoundIndex] = useState(0);
  const [sequence, setSequence] = useState<number[]>([]);
  const [operation, setOperation] = useState<RecallOperation>('forward');
  const [input, setInput] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [statusText, setStatusText] = useState('');

  const phaseRef = useRef<CamaraPhase>('show');
  const roundIndexRef = useRef(0);
  const sequenceRef = useRef<number[]>([]);
  const operationRef = useRef<RecallOperation>('forward');
  const inputRef = useRef<number[]>([]);
  const scoreRef = useRef(0);
  const completedRef = useRef(0);
  const correctDigitsRef = useRef(0);
  const totalDigitsRef = useRef(0);
  const endedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const roundTimerRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const beginRoundRef = useRef<(index: number) => void>(() => {});
  const finishRef = useRef<() => void>(() => {});
  const pressDigitRef = useRef<(digit: number) => void>(() => {});
  const backspaceRef = useRef<() => void>(() => {});

  const clearTimers = () => {
    if (roundTimerRef.current !== null) {
      window.clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  };

  const finishRun = () => {
    if (endedRef.current) return;
    endedRef.current = true;
    clearTimers();
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const total = totalDigitsRef.current;
    const correct = correctDigitsRef.current;
    api.finish({
      score: scoreRef.current,
      accuracy: total > 0 ? (correct / total) * 100 : 0,
      correct,
      total,
      durationMs: elapsed,
      details: [
        { label: 'Rondas superadas', value: `${completedRef.current}/${config.rounds}` },
        { label: 'Dígitos recordados', value: `${correct}` },
        { label: 'Tiempo', value: formatSeconds(elapsed) },
      ],
    });
  };
  finishRef.current = finishRun;

  const submitInput = (entered: number[]) => {
    const seq = sequenceRef.current;
    const op = operationRef.current;
    const expected = applyRecall(seq, op);
    totalDigitsRef.current += seq.length;
    const roundNumber = roundIndexRef.current + 1;

    if (digitsEqual(entered, expected)) {
      correctDigitsRef.current += seq.length;
      completedRef.current += 1;
      const gain = roundPointsCamara(roundNumber, seq.length);
      scoreRef.current += gain;
      setScore(scoreRef.current);
      phaseRef.current = 'correct';
      setPhase('correct');
      setStatusText(`¡Correcto! +${gain} pts`);
      sfx.play('correct');
      const isLast = roundNumber >= config.rounds;
      nextTimerRef.current = window.setTimeout(() => {
        nextTimerRef.current = null;
        if (endedRef.current) return;
        if (isLast) finishRef.current();
        else beginRoundRef.current(roundIndexRef.current + 1);
      }, 820);
      return;
    }

    phaseRef.current = 'error';
    setPhase('error');
    setStatusText(`Casi… la respuesta era ${expected.join(' ')}`);
    sfx.play('wrong');
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      finishRef.current();
    }, 1100);
  };

  const beginRound = (index: number) => {
    if (endedRef.current) return;
    clearTimers();
    const length = sequenceLength(config, index);
    const seq = generateDigits(length);
    const op = resolveOperation(config.mode);
    roundIndexRef.current = index;
    setRoundIndex(index);
    sequenceRef.current = seq;
    setSequence(seq);
    operationRef.current = op;
    setOperation(op);
    inputRef.current = [];
    setInput([]);
    phaseRef.current = 'show';
    setPhase('show');
    setStatusText(OPERATION_INSTRUCTION[op]);
    sfx.play('flip');

    roundTimerRef.current = window.setTimeout(() => {
      roundTimerRef.current = null;
      if (endedRef.current) return;
      phaseRef.current = 'input';
      setPhase('input');
      setStatusText(`Teclea los ${length} dígitos de memoria.`);
      sfx.play('select');
    }, config.showMs);
  };
  beginRoundRef.current = beginRound;

  const pressDigit = (digit: number) => {
    if (endedRef.current || phaseRef.current !== 'input') return;
    const length = sequenceRef.current.length;
    if (inputRef.current.length >= length) return;
    const next = [...inputRef.current, digit];
    inputRef.current = next;
    setInput(next);
    if (next.length === length) {
      submitInput(next);
    } else {
      sfx.play('click');
    }
  };
  pressDigitRef.current = pressDigit;

  const pressBackspace = () => {
    if (endedRef.current || phaseRef.current !== 'input' || inputRef.current.length === 0) return;
    const next = inputRef.current.slice(0, -1);
    inputRef.current = next;
    setInput(next);
    sfx.play('click');
  };
  backspaceRef.current = pressBackspace;

  useEffect(() => {
    startedAtRef.current = performance.now();
    beginRoundRef.current(0);
    return () => {
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        pressDigitRef.current(Number(event.key));
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        backspaceRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const keypadDisabled = phase !== 'input' || endedRef.current;
  const hintsDots = Array.from({ length: config.rounds }, (_, index) => index);

  return (
    <div className="play-area camara-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Ronda</span>
            <strong>
              {roundIndex + 1}
              <span className="hud-chip__muted">/{config.rounds}</span>
            </strong>
          </div>
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{score}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Cifras</span>
            <strong>{sequence.length}</strong>
          </div>
        </div>
        <div className="camara-rounds" aria-label={`Ronda ${roundIndex + 1} de ${config.rounds}`}>
          {hintsDots.map((index) => (
            <span
              key={index}
              className={`camara-rounds__dot ${
                index < completedRef.current
                  ? 'is-done'
                  : index === roundIndex
                    ? 'is-current'
                    : ''
              }`}
            />
          ))}
        </div>
      </div>

      <div className="camara-layout">
        <div
          className={`camara-card camara-card--${phase}`}
          aria-label={`Ronda ${roundIndex + 1}. ${OPERATION_LABEL[operation]}.`}
        >
          <div className="camara-card__top">
            <span className={`camara-mode camara-mode--${operation}`}>
              {OPERATION_LABEL[operation]}
            </span>
            <span className="camara-step">
              {phase === 'show'
                ? 'Memoriza'
                : phase === 'input'
                  ? 'Tu turno'
                  : phase === 'correct'
                    ? '¡Bien!'
                    : 'Fin de la ronda'}
            </span>
          </div>

          {phase === 'show' ? (
            <>
              <span className="quiz-eyebrow">Memoriza este número</span>
              <div
                className="camara-number"
                key={`number-${roundIndex}`}
                aria-label={`Número a memorizar: ${sequence.join(', ')}`}
              >
                {sequence.join('')}
              </div>
              <div className="camara-timer" aria-hidden="true">
                <div
                  key={`bar-${roundIndex}`}
                  style={{ animationDuration: `${config.showMs}ms` }}
                />
              </div>
              <p className="camara-instruction">{OPERATION_INSTRUCTION[operation]}</p>
            </>
          ) : (
            <>
              <span className="quiz-eyebrow">{OPERATION_INSTRUCTION[operation]}</span>
              <div
                className="digit-slots"
                style={{ ['--len' as string]: Math.max(1, sequence.length) } as CSSProperties}
                role="group"
                aria-label={`Secuencia introducida: ${input.join(' ') || 'vacía'}`}
              >
                {sequence.map((_, index) => {
                  const filled = input[index] !== undefined;
                  const stateClass = filled
                    ? phase === 'correct'
                      ? 'is-ok'
                      : phase === 'error'
                        ? 'is-bad'
                        : 'is-filled'
                    : '';
                  return (
                    <span
                      key={index}
                      className={`digit-slot ${stateClass} ${
                        phase === 'input' && index === input.length ? 'is-active' : ''
                      }`}
                    >
                      {filled ? input[index] : ''}
                    </span>
                  );
                })}
              </div>
              <p
                className={`camara-status ${
                  phase === 'correct' ? 'is-ok' : phase === 'error' ? 'is-bad' : ''
                }`}
                aria-live="polite"
              >
                {statusText}
              </p>
            </>
          )}
        </div>

        <div className="camara-keypad-wrap">
          <div className="camara-keypad" role="group" aria-label="Teclado numérico">
            {Array.from({ length: 9 }, (_, index) => index + 1).map((digit) => (
              <button
                key={digit}
                type="button"
                className="camara-key"
                onClick={() => pressDigit(digit)}
                disabled={keypadDisabled}
                aria-label={`Dígito ${digit}`}
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              className="camara-key"
              onClick={() => pressDigit(0)}
              disabled={keypadDisabled}
              aria-label="Dígito 0"
            >
              0
            </button>
            <button
              type="button"
              className="camara-key camara-key--wide camara-key--action"
              onClick={pressBackspace}
              disabled={keypadDisabled || input.length === 0}
            >
              <Delete size={17} aria-hidden="true" /> Borrar
            </button>
          </div>
          <p className="camara-help">
            {phase === 'show'
              ? 'Observa los dígitos: el teclado se activa cuando desaparecen.'
              : 'Toca las cifras o usa el teclado (0–9 y Retroceso). La secuencia se comprueba sola al completarla.'}
          </p>
        </div>
      </div>
    </div>
  );
}

const camaraDeDigitos: GameDefinition<CamaraConfig> = {
  id: 'camara-de-digitos',
  title: 'Cámara de Dígitos',
  tagline: 'Fotografía el número en tu mente antes de que desaparezca.',
  description:
    'Un número aparece durante unos segundos y desaparece. Escríbelo de memoria en el mismo orden, al revés o de menor a mayor según indique la ronda. Diez niveles con secuencias de hasta once cifras, tiempos cada vez más cortos y reglas mezcladas.',
  category: 'numeros',
  icon: ScanEye,
  accent: '#5eead4',
  howTo: [
    'Observa el número que aparece en pantalla y memorízalo. La barra inferior indica cuánto tiempo queda antes de que se oculte.',
    'Cuando desaparezca, escribe los dígitos con el teclado o la pantalla según la regla de la ronda: mismo orden, al revés o de menor a mayor. Si te equivocas puedes borrar antes de completar la secuencia.',
    'La secuencia se comprueba automáticamente al introducir todos los dígitos. Cada acierto suma puntos y alarga el número; un fallo termina la partida.',
  ],
  controls: ['Toca el teclado en pantalla', 'Teclas 0–9 y Retroceso'],
  tip: 'Agrupa las cifras en bloques de dos o tres y repítelos mentalmente como si fueran un ritmo. En modo invertido, intenta leer los grupos de derecha a izquierda mientras los memorizas.',
  levels: LEVELS,
  Component: CamaraGame,
};

export default camaraDeDigitos;
