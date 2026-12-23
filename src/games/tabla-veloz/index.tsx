import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowDown, ArrowUp, Check, Clock, Grid3x3 } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  generateTablaBoard,
  partialTablaScore,
  scoreTabla,
  type TablaConfig,
} from './logic';

const LEVELS: LevelDefinition<TablaConfig>[] = [
  {
    id: 1,
    name: 'Tres por tres',
    difficulty: 'Fácil',
    summary: 'Del 1 al 9 en orden ascendente. 40 segundos para calentar motores.',
    config: { size: 3, order: 'asc', timeLimitMs: 40_000 },
    targets: [380, 600, 780],
  },
  {
    id: 2,
    name: 'Cuatro por cuatro',
    difficulty: 'Fácil',
    summary: 'Del 1 al 16 con un minuto completo por delante.',
    config: { size: 4, order: 'asc', timeLimitMs: 60_000 },
    targets: [400, 620, 800],
  },
  {
    id: 3,
    name: 'Tabla exprés',
    difficulty: 'Medio',
    summary: 'La misma tabla de 16 números, pero solo 42 segundos.',
    config: { size: 4, order: 'asc', timeLimitMs: 42_000 },
    targets: [400, 630, 810],
  },
  {
    id: 4,
    name: 'Veinticinco',
    difficulty: 'Difícil',
    summary: 'Tabla 5×5: del 1 al 25 en orden ascendente. 100 segundos.',
    config: { size: 5, order: 'asc', timeLimitMs: 100_000 },
    targets: [420, 650, 830],
  },
  {
    id: 5,
    name: 'Cuenta atrás',
    difficulty: 'Maestro',
    summary: 'Tabla 5×5 en orden inverso: del 25 al 1 en 80 segundos.',
    config: { size: 5, order: 'desc', timeLimitMs: 80_000 },
    targets: [420, 650, 830],
  },
];

function TablaGame({ level, api }: GameProps<TablaConfig>) {
  const config = level.config;
  const totalCells = config.size * config.size;
  const step = config.order === 'asc' ? 1 : -1;
  const startValue = config.order === 'asc' ? 1 : totalCells;
  const endValue = config.order === 'asc' ? totalCells : 1;

  const [numbers] = useState<number[]>(() => generateTablaBoard(config.size));
  const [nextValue, setNextValue] = useState(startValue);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState(0);
  const [wrongPulse, setWrongPulse] = useState<{ value: number; tick: number } | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const nextValueRef = useRef(startValue);
  const doneRef = useRef<Set<number>>(new Set());
  const errorsRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const intervalRef = useRef<number | null>(null);
  const wrongTimerRef = useRef<number | null>(null);

  const finishNow = useCallback(
    (won: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = null;
      }
      const elapsed = Math.min(
        config.timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      const found = doneRef.current.size;
      const errorCount = errorsRef.current;
      const remainingMs = Math.max(0, config.timeLimitMs - elapsed);
      const score = won
        ? scoreTabla({ remainingMs, timeLimitMs: config.timeLimitMs, errors: errorCount })
        : partialTablaScore(found, totalCells);
      api.finish({
        score,
        accuracy: found + errorCount > 0 ? (found / (found + errorCount)) * 100 : 0,
        correct: found,
        total: found + errorCount,
        durationMs: elapsed,
        details: [
          { label: 'Encontrados', value: `${found}/${totalCells}` },
          { label: 'Errores', value: `${errorCount}` },
          {
            label: won ? 'Tiempo' : 'Estado',
            value: won ? formatSeconds(elapsed) : 'Tiempo agotado',
          },
        ],
      });
    },
    [api, config.timeLimitMs, totalCells],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) finishNow(false);
    };
    tick();
    intervalRef.current = window.setInterval(tick, 50);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
    };
  }, [config.timeLimitMs, finishNow]);

  const handleCell = (value: number) => {
    if (finishedRef.current || doneRef.current.has(value)) return;

    if (value !== nextValueRef.current) {
      errorsRef.current += 1;
      setErrors(errorsRef.current);
      setWrongPulse({ value, tick: errorsRef.current });
      sfx.play('wrong');
      if (wrongTimerRef.current !== null) window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = window.setTimeout(() => {
        wrongTimerRef.current = null;
        setWrongPulse(null);
      }, 380);
      return;
    }

    const nextDone = new Set(doneRef.current);
    nextDone.add(value);
    doneRef.current = nextDone;
    setDone(nextDone);

    if (nextDone.size === totalCells) {
      sfx.play('match');
      finishNow(true);
      return;
    }

    sfx.play('select');
    const following = nextValueRef.current + step;
    nextValueRef.current = following;
    setNextValue(following);
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area tabla-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Encuentra</span>
            <strong className="tabla-next-value">
              {nextValue}
              {config.order === 'asc' ? (
                <ArrowUp size={15} aria-hidden="true" />
              ) : (
                <ArrowDown size={15} aria-hidden="true" />
              )}
            </strong>
          </div>
          <div className={`hud-chip hud-chip--score ${errors > 0 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Errores</span>
            <strong>{errors}</strong>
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

      <div
        className={`tabla-board tabla-board--size-${config.size}`}
        style={{ ['--n' as string]: config.size } as CSSProperties}
        role="group"
        aria-label={`Tabla de ${config.size} por ${config.size}. Busca el ${nextValue}.`}
      >
        {numbers.map((value) => {
          const isDone = done.has(value);
          const isWrong = wrongPulse?.value === value;
          return (
            <button
              key={`${value}-${isWrong ? wrongPulse.tick : 0}`}
              type="button"
              className={`tabla-cell ${isDone ? 'is-done' : ''} ${isWrong ? 'is-wrong' : ''}`}
              onClick={() => handleCell(value)}
              disabled={isDone}
              aria-label={isDone ? `${value}, encontrado` : `Número ${value}`}
            >
              <span>{value}</span>
              {isDone && <Check className="tabla-cell__check" size={16} aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <p className="tabla-help">
        Toca los números del <strong>{startValue}</strong> al <strong>{endValue}</strong> en orden.
        Cada fallo reduce tu bonus de precisión.
      </p>
    </div>
  );
}

const tablaVeloz: GameDefinition<TablaConfig> = {
  id: 'tabla-veloz',
  title: 'Tabla Veloz',
  tagline: 'Encuentra cada número en un mar de cifras.',
  description:
    'El clásico ejercicio Schulte: una cuadrícula con números desordenados y una misión, tocarlos en orden ascendente (o descendente) lo más rápido posible sin equivocarte.',
  category: 'destreza',
  icon: Grid3x3,
  accent: '#ffc24b',
  howTo: [
    'Fíjate en el número que aparece bajo «Encuentra» y búscalo en la cuadrícula.',
    'Tócalo y aparecerá el siguiente. Si tocas el número equivocado, pierdes bonus de precisión.',
    'Completa toda la secuencia antes de que se agote el tiempo. Los niveles más altos usan cuadrículas de 4×4 y 5×5, y el último va del 25 al 1.',
  ],
  controls: ['Toca los números en orden'],
  tip: 'No persigas números al azar: barre la cuadrícula por filas o columnas y usa la memoria visual de la zona donde estaban los números cercanos.',
  levels: LEVELS,
  Component: TablaGame,
};

export default tablaVeloz;
