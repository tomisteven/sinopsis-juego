import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, CornerDownLeft, Delete, LockKeyhole } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatClock, formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  evaluateGuess,
  generateSecret,
  scoreCodigoSolve,
  type CodigoConfig,
  type GuessEvaluation,
  type GuessMark,
} from './logic';

const LEVELS: LevelDefinition<CodigoConfig>[] = [
  {
    id: 1,
    name: 'Candado pequeño',
    difficulty: 'Fácil',
    summary: 'Código de 3 dígitos del 1 al 6, con 8 intentos y 2 minutos.',
    config: { length: 3, maxDigit: 6, attempts: 8, timeLimitMs: 120_000 },
    targets: [400, 600, 800],
  },
  {
    id: 2,
    name: 'Más dígitos',
    difficulty: 'Fácil',
    summary: 'Código de 3 dígitos del 1 al 9. Un intento menos y las mismas pistas.',
    config: { length: 3, maxDigit: 9, attempts: 7, timeLimitMs: 120_000 },
    targets: [400, 600, 820],
  },
  {
    id: 3,
    name: 'Cuatro posiciones',
    difficulty: 'Medio',
    summary: 'El código crece a 4 dígitos (del 1 al 6). Tienes 9 intentos y 3 minutos.',
    config: { length: 4, maxDigit: 6, attempts: 9, timeLimitMs: 180_000 },
    targets: [400, 700, 870],
  },
  {
    id: 4,
    name: 'Caja fuerte',
    difficulty: 'Difícil',
    summary: '4 dígitos del 1 al 9 y solo 8 intentos. Piensa cada jugada.',
    config: { length: 4, maxDigit: 9, attempts: 8, timeLimitMs: 180_000 },
    targets: [400, 660, 830],
  },
  {
    id: 5,
    name: 'Bóveda maestra',
    difficulty: 'Maestro',
    summary: '4 dígitos del 1 al 9, 7 intentos y 2 minutos y medio. Solo para estrategas.',
    config: { length: 4, maxDigit: 9, attempts: 7, timeLimitMs: 150_000 },
    targets: [400, 650, 860],
  },
];

interface GuessEntry extends GuessEvaluation {
  guess: number[];
}

const MARK_LABEL: Record<GuessMark, string> = {
  exact: 'en su sitio',
  misplaced: 'en otra posición',
  absent: 'no está',
};

function CodigoGame({ level, api }: GameProps<CodigoConfig>) {
  const config = level.config;
  const [secret] = useState(() => generateSecret(config));
  const [history, setHistory] = useState<GuessEntry[]>([]);
  const [input, setInput] = useState<number[]>([]);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const historyRef = useRef<GuessEntry[]>([]);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const stopClock = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const failRun = useCallback(
    (reason: 'time' | 'attempts', usedAttempts: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      stopClock();
      const elapsed = Math.min(
        config.timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      api.finish({
        score: 0,
        accuracy: 0,
        correct: 0,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Código secreto', value: secret.join(' ') },
          { label: 'Intentos usados', value: `${usedAttempts}/${config.attempts}` },
          { label: 'Estado', value: reason === 'time' ? 'Tiempo agotado' : 'Sin intentos' },
        ],
      });
    },
    [api, config.attempts, config.timeLimitMs, secret, stopClock],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) failRun('time', historyRef.current.length);
    };
    tick();
    intervalRef.current = window.setInterval(tick, 100);
    return () => stopClock();
  }, [config.timeLimitMs, failRun, stopClock]);

  const pressDigit = (digit: number) => {
    if (finishedRef.current || digit < 1 || digit > config.maxDigit) return;
    if (input.length >= config.length || input.includes(digit)) return;
    setInput((previous) => [...previous, digit]);
    sfx.play('select');
  };

  const pressBackspace = () => {
    if (finishedRef.current || input.length === 0) return;
    setInput((previous) => previous.slice(0, -1));
    sfx.play('click');
  };

  const submitGuess = () => {
    if (finishedRef.current || input.length !== config.length) return;
    const evaluation = evaluateGuess(secret, input);
    const entry: GuessEntry = { guess: [...input], ...evaluation };
    const attemptsUsed = historyRef.current.length + 1;
    const elapsed = Math.min(
      config.timeLimitMs,
      Math.max(0, performance.now() - startedAtRef.current),
    );

    if (evaluation.exact === config.length) {
      finishedRef.current = true;
      stopClock();
      const remainingRatio = 1 - elapsed / config.timeLimitMs;
      const score = scoreCodigoSolve(config.attempts, attemptsUsed, remainingRatio);
      api.finish({
        score,
        accuracy: 100,
        correct: 1,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Código secreto', value: secret.join(' ') },
          { label: 'Intentos usados', value: `${attemptsUsed}/${config.attempts}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
      return;
    }

    setHistory((previous) => [...previous, entry]);
    setInput([]);

    if (attemptsUsed >= config.attempts) {
      failRun('attempts', attemptsUsed);
      return;
    }
    sfx.play(evaluation.exact + evaluation.misplaced > 0 ? 'click' : 'wrong');
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (/^[1-9]$/.test(event.key)) {
        event.preventDefault();
        pressDigit(Number(event.key));
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        pressBackspace();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        submitGuess();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.2;
  const latest = history[history.length - 1];
  const attemptsUsed = history.length;
  const attemptsLeft = config.attempts - attemptsUsed;

  return (
    <div className="play-area code-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Intento</span>
            <strong>
              {Math.min(config.attempts, attemptsUsed + 1)}
              <span className="hud-chip__muted">/{config.attempts}</span>
            </strong>
          </div>
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Código</span>
            <strong>
              {config.length} <span className="hud-chip__muted">dígitos</span>
            </strong>
          </div>
          <div className={`hud-chip hud-chip--time ${isLow ? 'is-low' : ''}`}>
            <Clock size={15} aria-hidden="true" />
            <strong>{formatClock(timeLeftMs)}</strong>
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

      <div className="code-layout">
        <section className="code-history" aria-label="Historial de intentos">
          <header className="code-panel-header">
            <h3>Tus intentos</h3>
            <span className="code-legend">
              <i className="mark-dot mark-dot--exact" /> sitio
              <i className="mark-dot mark-dot--misplaced" /> otra
            </span>
          </header>

          {history.length === 0 ? (
            <div className="code-empty">
              <LockKeyhole size={28} aria-hidden="true" />
              <p>La caja fuerte está cerrada.</p>
              <span>
                Prueba combinaciones sin repetir dígitos. Las pistas te dirán qué dígitos existen y
                cuáles están bien colocados.
              </span>
            </div>
          ) : (
            <ol className="code-history__list">
              {history.map((entry, rowIndex) => (
                <li key={rowIndex} className="code-row">
                  <span className="code-row__index">{rowIndex + 1}</span>
                  <div className="code-row__digits" aria-label={`Intento ${entry.guess.join(' ')}`}>
                    {entry.guess.map((digit, index) => (
                      <span
                        key={index}
                        className={`code-mark code-mark--${entry.marks[index]}`}
                        title={MARK_LABEL[entry.marks[index]]}
                      >
                        {digit}
                      </span>
                    ))}
                  </div>
                  <div className="code-row__feedback">
                    <span className="feedback-pill feedback-pill--exact">{entry.exact} exactos</span>
                    <span className="feedback-pill feedback-pill--misplaced">
                      {entry.misplaced} desubicados
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="sr-only" role="status" aria-live="polite">
            {latest
              ? `Intento ${latest.guess.join(', ')}: ${latest.exact} dígitos en su sitio y ${latest.misplaced} en otra posición.`
              : 'Sin intentos todavía.'}
          </div>
        </section>

        <section className="code-play" aria-label="Entrada de código">
          <div className="code-slots" aria-label={`Código introducido: ${input.join(' ') || 'vacío'}`}>
            {Array.from({ length: config.length }, (_, index) => (
              <div
                key={index}
                className={`code-slot ${input[index] !== undefined ? 'is-filled' : ''} ${
                  index === input.length && input.length < config.length ? 'is-active' : ''
                }`}
              >
                {input[index] ?? ''}
              </div>
            ))}
          </div>
          <p className="code-helper">
            {attemptsLeft === 0
              ? 'Último intento disponible'
              : `Dígitos del 1 al ${config.maxDigit}, sin repetir · ${attemptsLeft} ${
                  attemptsLeft === 1 ? 'intento restante' : 'intentos restantes'
                }`}
          </p>

          <div className="code-keypad" role="group" aria-label="Teclado numérico">
            {Array.from({ length: 9 }, (_, index) => index + 1).map((digit) => {
              const unavailable = digit > config.maxDigit;
              const used = input.includes(digit);
              return (
                <button
                  key={digit}
                  type="button"
                  className="key-btn"
                  onClick={() => pressDigit(digit)}
                  disabled={unavailable || used || input.length >= config.length}
                  aria-label={
                    unavailable ? `Dígito ${digit} no disponible` : `Dígito ${digit}`
                  }
                >
                  {digit}
                </button>
              );
            })}
            <button
              type="button"
              className="key-btn key-btn--action"
              onClick={pressBackspace}
              disabled={input.length === 0}
            >
              <Delete size={18} aria-hidden="true" /> Borrar
            </button>
            <button
              type="button"
              className="key-btn key-btn--action key-btn--primary"
              onClick={submitGuess}
              disabled={input.length !== config.length}
            >
              <CornerDownLeft size={18} aria-hidden="true" /> Probar
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

const codigoSecreto: GameDefinition<CodigoConfig> = {
  id: 'codigo-secreto',
  title: 'Código Secreto',
  tagline: 'Pistas, descarte y lógica para abrir la caja fuerte.',
  description:
    'Adivina el código de dígitos únicos con las mínimas pistas posibles. Cada intento te dice qué dígitos están en su sitio, cuáles existen pero están desubicados y cuáles sobran.',
  category: 'logica',
  icon: LockKeyhole,
  accent: '#c084fc',
  howTo: [
    'Escribe una combinación de dígitos sin repetir y pulsa Probar.',
    'Verde = dígito correcto en la posición correcta. Ámbar = existe, pero va en otro sitio. Gris = no pertenece al código.',
    'Abre la caja antes de quedarte sin intentos o sin tiempo. Cuantos menos intentos uses, mayor será tu puntuación.',
  ],
  controls: ['Teclado en pantalla', 'Teclas 1–9, Retroceso y Enter'],
  tip: 'Empieza probando dígitos distintos para descubrir cuáles existen; después mueve posiciones para colocarlos. Si un intento tiene 0 exactos y 0 desubicados, descarta todos sus dígitos.',
  levels: LEVELS,
  Component: CodigoGame,
};

export default codigoSecreto;
