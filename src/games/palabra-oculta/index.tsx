import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Heart, SpellCheck } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import {
  isPalabraSolved,
  normalizeGuessLetter,
  pickPalabraWords,
  scorePalabra,
  type PalabraConfig,
} from './logic';

const ALPHABET = [...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'];

function PalabraGame({ level, api }: GameProps<PalabraConfig>) {
  const config = level.config;
  const [words] = useState(() => pickPalabraWords(config));
  const [wordIndex, setWordIndex] = useState(0);
  const [guessed, setGuessed] = useState<Set<string>>(() => new Set());
  const [errors, setErrors] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'word-done'>('playing');
  const [lastGuess, setLastGuess] = useState<{ letter: string; hit: boolean } | null>(null);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const wordsRef = useRef(words);
  const wordIndexRef = useRef(0);
  const guessedRef = useRef<Set<string>>(new Set());
  const errorsRef = useRef(0);
  const solvedRef = useRef(0);
  const phaseRef = useRef<'playing' | 'word-done'>('playing');
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(
    (wonAll: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      const now = performance.now();
      const elapsed = Math.min(config.timeLimitMs, Math.max(0, now - startedAtRef.current));
      const remainingMs = wonAll ? Math.max(0, deadlineRef.current - now) : 0;
      const total = wordsRef.current.length;
      apiRef.current.finish({
        score: scorePalabra({
          solved: solvedRef.current,
          totalWords: total,
          errors: errorsRef.current,
          remainingMs,
          timeLimitMs: config.timeLimitMs,
        }),
        accuracy: total > 0 ? (solvedRef.current / total) * 100 : 0,
        correct: solvedRef.current,
        total,
        durationMs: elapsed,
        details: [
          { label: 'Palabras resueltas', value: `${solvedRef.current}/${total}` },
          { label: 'Fallos', value: `${errorsRef.current}/${config.maxErrors}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    },
    [config.maxErrors, config.timeLimitMs],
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
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    };
  }, [config.timeLimitMs]);

  const guessLetter = useCallback(
    (raw: string) => {
      if (finishedRef.current || phaseRef.current !== 'playing') return;
      const letter = normalizeGuessLetter(raw);
      if (!letter || guessedRef.current.has(letter)) return;
      const word = wordsRef.current[wordIndexRef.current];
      if (!word) return;
      const nextGuessed = new Set(guessedRef.current);
      nextGuessed.add(letter);
      guessedRef.current = nextGuessed;
      setGuessed(nextGuessed);
      const hit = word.answer.includes(letter);
      setLastGuess({ letter, hit });
      if (hit) {
        sfx.play('select');
        if (isPalabraSolved(word.answer, nextGuessed)) {
          solvedRef.current += 1;
          setSolvedCount(solvedRef.current);
          sfx.play('correct');
          phaseRef.current = 'word-done';
          setPhase('word-done');
          if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
          advanceTimerRef.current = window.setTimeout(() => {
            advanceTimerRef.current = null;
            if (finishedRef.current) return;
            const nextIndex = wordIndexRef.current + 1;
            if (nextIndex >= wordsRef.current.length) {
              finishRef.current(true);
              return;
            }
            wordIndexRef.current = nextIndex;
            setWordIndex(nextIndex);
            guessedRef.current = new Set();
            setGuessed(new Set());
            setLastGuess(null);
            phaseRef.current = 'playing';
            setPhase('playing');
          }, 950);
        }
      } else {
        errorsRef.current += 1;
        setErrors(errorsRef.current);
        sfx.play('wrong');
        if (errorsRef.current >= config.maxErrors) finishRef.current(false);
      }
    },
    [config.maxErrors],
  );

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key.length === 1) {
        const letter = normalizeGuessLetter(event.key);
        if (letter) {
          event.preventDefault();
          guessLetter(letter);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [guessLetter]);

  const currentWord = words[wordIndex] ?? words[0] ?? { answer: '', clue: '' };
  const remainingErrors = Math.max(0, config.maxErrors - errors);
  const liveScore = scorePalabra({
    solved: solvedCount,
    totalWords: words.length,
    errors,
    remainingMs: timeLeftMs,
    timeLimitMs: config.timeLimitMs,
  });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const wordDone = phase === 'word-done';

  let statusText = 'Elegí letras para descubrir la palabra.';
  if (wordDone) {
    statusText = `¡Palabra completa! ${currentWord.answer}`;
  } else if (lastGuess) {
    statusText = lastGuess.hit
      ? `¡Bien! La letra ${lastGuess.letter} está en la palabra.`
      : `La letra ${lastGuess.letter} no está. Te quedan ${remainingErrors} fallos.`;
  }

  return (
    <div className="play-area palabra-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Palabra</span>
            <strong>
              {Math.min(wordIndex + 1, words.length)}
              <span className="hud-chip__muted">/{words.length}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Fallos</span>
            <strong>
              {errors}
              <span className="hud-chip__muted">/{config.maxErrors}</span>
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

      <div className="palabra-card">
        <span className="quiz-eyebrow">Palabra oculta</span>
        <p className="palabra-clue">{currentWord.clue}</p>
        <div
          className={`palabra-slots ${wordDone ? 'is-done' : ''}`}
          role="img"
          aria-label={`Palabra de ${currentWord.answer.length} letras`}
        >
          {[...currentWord.answer].map((letter, index) => {
            const revealed = wordDone || guessed.has(letter);
            return (
              <span key={index} className={`palabra-slot ${revealed ? 'is-revealed' : ''}`}>
                {revealed ? letter : ''}
              </span>
            );
          })}
        </div>
        <p className={`palabra-status ${lastGuess ? (lastGuess.hit ? 'is-ok' : 'is-bad') : ''}`} aria-live="polite">
          {statusText}
        </p>
        <span className="palabra-lives" aria-label={`${remainingErrors} fallos disponibles`}>
          {Array.from({ length: config.maxErrors }, (_, index) => (
            <Heart
              key={index}
              size={16}
              aria-hidden="true"
              fill={index < remainingErrors ? 'currentColor' : 'none'}
              className={index < remainingErrors ? 'is-alive' : 'is-lost'}
            />
          ))}
        </span>
      </div>

      <div className="palabra-keys" role="group" aria-label="Letras para adivinar">
        {ALPHABET.map((letter) => {
          const used = guessed.has(letter);
          const hit = used && currentWord.answer.includes(letter);
          const miss = used && !currentWord.answer.includes(letter);
          return (
            <button
              key={letter}
              type="button"
              className={`palabra-key ${hit ? 'is-hit' : ''} ${miss ? 'is-miss' : ''}`}
              onClick={() => guessLetter(letter)}
              disabled={used || wordDone}
              aria-label={`Letra ${letter}`}
            >
              {letter}
            </button>
          );
        })}
      </div>
      <p className="palabra-hint">
        <SpellCheck size={14} aria-hidden="true" /> También funciona con el teclado físico. Cada
        letra equivocada gasta un corazón.
      </p>
    </div>
  );
}

const palabraOculta: GameDefinition<PalabraConfig> = {
  id: 'palabra-oculta',
  title: 'Palabra Oculta',
  tagline: 'Descubre la palabra letra por letra antes de quedarte sin vidas.',
  description:
    'Lee la pista, elige letras y descubre la palabra oculta. Cada error gasta un corazón y en los niveles altos hay palabras más largas, menos vidas y varias rondas para completar.',
  category: 'palabras',
  icon: SpellCheck,
  accent: '#ff7f9f',
  howTo: [
    'Lee la pista de la palabra oculta y mira cuántas letras tiene.',
    'Toca las letras (o usa el teclado) para revelarlas; si la letra no está, pierdes un corazón.',
    'Adivina la palabra antes de quedarte sin corazones y completa todas las rondas antes de que se acabe el tiempo.',
  ],
  controls: ['Toca las letras', 'Teclado físico A–Z y Ñ'],
  tip: 'Empieza por las vocales y las consonantes más frecuentes (R, S, N, L). Si te quedan pocas vidas, arriesga letras probables.',
  levels: LEVELS,
  Component: PalabraGame,
};

export default palabraOculta;
