import { useCallback, useEffect, useRef, useState } from 'react';
import { clamp } from '../lib/random';
import { sfx } from '../lib/audio';

export interface QuizRound<TData> {
  data: TData;
  options: string[];
  answer: number;
}

export interface SpeedQuizResult {
  score: number;
  correct: number;
  total: number;
  elapsedMs: number;
  timedOut: boolean;
}

export interface SpeedQuizOptions<TData> {
  rounds: number;
  timeLimitMs: number;
  makeRound: (roundIndex: number) => QuizRound<TData>;
  basePoints?: number;
  speedBonus?: number;
  speedWindowMs?: number;
  feedbackMs?: number;
  onFinish: (result: SpeedQuizResult) => void;
}

export interface SpeedQuizController<TData> {
  round: QuizRound<TData>;
  roundIndex: number;
  totalRounds: number;
  score: number;
  correct: number;
  selected: number | null;
  isCorrect: boolean | null;
  lastGain: number;
  timeLeftMs: number;
  timeLimitMs: number;
  answer: (optionIndex: number) => void;
}

/**
 * Motor compartido para juegos de preguntas contrarreloj (Cálculo, Ecuación,
 * Patrón, Balanza...). Gestiona ronda actual, puntuación con bonus de velocidad,
 * bloqueo durante el feedback, teclado 1-4 / A-D y final por tiempo o rondas.
 */
export function useSpeedQuiz<TData>(options: SpeedQuizOptions<TData>): SpeedQuizController<TData> {
  const optsRef = useRef(options);
  optsRef.current = options;

  const totalRounds = options.rounds;
  const timeLimitMs = options.timeLimitMs;

  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState<QuizRound<TData>>(() => options.makeRound(0));
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [lastGain, setLastGain] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(timeLimitMs);

  const roundRef = useRef(round);
  const roundIndexRef = useRef(0);
  const scoreRef = useRef(0);
  const correctRef = useRef(0);
  const finishedRef = useRef(false);
  const lockedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const questionStartedAtRef = useRef<number>(startedAtRef.current);
  const intervalRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const finishNow = useCallback(
    (timedOut: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      const elapsed = Math.min(
        timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      optsRef.current.onFinish({
        score: scoreRef.current,
        correct: correctRef.current,
        total: optsRef.current.rounds,
        elapsedMs: elapsed,
        timedOut,
      });
    },
    [timeLimitMs],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    questionStartedAtRef.current = startedAtRef.current;

    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) finishNow(true);
    };

    tick();
    intervalRef.current = window.setInterval(tick, 50);

    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, [finishNow, timeLimitMs]);

  const answer = useCallback(
    (optionIndex: number) => {
      if (lockedRef.current || finishedRef.current) return;
      const currentRound = roundRef.current;
      if (optionIndex < 0 || optionIndex >= currentRound.options.length) return;

      lockedRef.current = true;
      const now = performance.now();
      const responseMs = Math.max(0, now - questionStartedAtRef.current);
      const isRight = optionIndex === currentRound.answer;
      const config = optsRef.current;

      if (isRight) {
        const base = config.basePoints ?? 55;
        const bonus = config.speedBonus ?? 20;
        const windowMs = config.speedWindowMs ?? 4000;
        const gain = base + Math.round(bonus * clamp(1 - responseMs / windowMs, 0, 1));
        scoreRef.current += gain;
        correctRef.current += 1;
        setScore(scoreRef.current);
        setCorrect(correctRef.current);
        setLastGain(gain);
        sfx.play('correct');
      } else {
        setLastGain(0);
        sfx.play('wrong');
      }

      setSelected(optionIndex);
      const nextIndex = roundIndexRef.current + 1;

      feedbackTimerRef.current = window.setTimeout(
        () => {
          feedbackTimerRef.current = null;
          if (finishedRef.current) return;
          if (nextIndex >= optsRef.current.rounds) {
            finishNow(false);
            return;
          }
          const nextRound = optsRef.current.makeRound(nextIndex);
          roundRef.current = nextRound;
          roundIndexRef.current = nextIndex;
          setRound(nextRound);
          setRoundIndex(nextIndex);
          setSelected(null);
          setLastGain(0);
          lockedRef.current = false;
          questionStartedAtRef.current = performance.now();
        },
        optsRef.current.feedbackMs ?? 560,
      );
    },
    [finishNow],
  );

  // Atajos de teclado: 1-4 y A-D seleccionan la opción correspondiente.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      let index = -1;
      if (/^[1-9]$/.test(event.key)) index = Number(event.key) - 1;
      else if (/^[a-dA-D]$/.test(event.key)) index = event.key.toLowerCase().charCodeAt(0) - 97;

      if (index >= 0 && index < roundRef.current.options.length) {
        event.preventDefault();
        answer(index);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [answer]);

  return {
    round,
    roundIndex,
    totalRounds,
    score,
    correct,
    selected,
    isCorrect: selected === null ? null : selected === round.answer,
    lastGain,
    timeLeftMs,
    timeLimitMs,
    answer,
  };
}
