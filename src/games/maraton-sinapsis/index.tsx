import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Flame, Zap } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatDuration, formatNumber, formatSeconds } from '../../lib/format';
import { clamp } from '../../lib/random';
import { sfx } from '../../lib/audio';
import {
  MARATHON_MAX_TIER,
  SURVIVAL_GAME_META,
  generateSurvivalChallenge,
  nextSurvivalGame,
  rewardForChallenge,
  startSurvivalRun,
  tierForCompleted,
  type MarathonConfig,
  type QuizChallenge,
  type ReflejoChallenge,
  type SurvivalChallenge,
  type SurvivalGameId,
} from './logic';
import {
  CazaChallengeView,
  DeslizanteChallengeView,
  QuizChallengeView,
  ReflejoChallengeView,
  SumaChallengeView,
  TablaChallengeView,
  type ChallengeOutcome,
} from './views';

const LEVELS: LevelDefinition<MarathonConfig>[] = [
  {
    id: 1,
    name: 'Calentamiento',
    difficulty: 'Fácil',
    summary:
      'Los 17 juegos en una sola racha, con retos suaves y un 30 % más de tiempo. Cada acierto suma; el primer fallo termina la partida.',
    config: { startTier: 0, timeScale: 1.3 },
    targets: [220, 420, 650],
  },
  {
    id: 2,
    name: 'Ritmo firme',
    difficulty: 'Fácil',
    summary:
      'Sin margen extra de tiempo: empiezas en el nivel base y la dificultad sube cada 4 aciertos. La bolsa de 17 juegos no se repite hasta agotarse.',
    config: { startTier: 0, timeScale: 1 },
    targets: [250, 480, 740],
  },
  {
    id: 3,
    name: 'Sin red',
    difficulty: 'Medio',
    summary:
      'Empiezas directamente en dificultad 2: más operandos, tableros más grandes, revelaciones más cortas y reflejos más exigentes.',
    config: { startTier: 1, timeScale: 1 },
    targets: [280, 540, 820],
  },
  {
    id: 4,
    name: 'Pulso de acero',
    difficulty: 'Difícil',
    summary:
      'Arrancas en dificultad 3 con un 5 % menos de tiempo. Cada reto vale más puntos, pero también perdona menos errores.',
    config: { startTier: 2, timeScale: 0.95 },
    targets: [300, 600, 900],
  },
  {
    id: 5,
    name: 'Hasta que te confundas',
    difficulty: 'Maestro',
    summary:
      'Dificultad máxima desde el primer reto y un 10 % menos de tiempo. Sudokus de 9×9, códigos de 4 cifras, reflejos de 684 ms y presupuestos al límite.',
    config: { startTier: 4, timeScale: 0.9 },
    targets: [350, 680, 1000],
  },
];

const KIND_EYEBROW: Record<SurvivalChallenge['kind'], string> = {
  quiz: 'Responde la pregunta',
  suma: 'Suma Exacta · toca las fichas',
  tabla: 'Tabla Veloz · en orden',
  caza: 'Caza Números · encuentra el objetivo',
  reflejo: 'Reflejo Verde · espera el verde',
  deslizante: 'Puzzle Deslizante · ordena del 1 al 8',
};

const IDLE_HINT: Record<SurvivalChallenge['kind'], string> = {
  quiz: 'Toca una opción o pulsa 1–4. Un fallo termina la racha.',
  suma: 'Toca fichas hasta sumar el objetivo sin pasarte.',
  tabla: 'Toca los números en el orden indicado. Un error termina la racha.',
  caza: 'Toca la tarjeta que cumpla el objetivo. Solo una es correcta.',
  reflejo: 'Espera a que el panel se ponga verde y toca (o pulsa Espacio).',
  deslizante: 'Toca una ficha movible o usa las flechas. Si se acaban los movimientos, fallas.',
};

type RunPhase = 'reveal' | 'playing' | 'success' | 'failure';

function isRevealQuiz(
  challenge: SurvivalChallenge,
): challenge is QuizChallenge & { reveal: NonNullable<QuizChallenge['reveal']> } {
  return challenge.kind === 'quiz' && Boolean(challenge.reveal);
}

function initialPhase(challenge: SurvivalChallenge): RunPhase {
  return isRevealQuiz(challenge) ? 'reveal' : 'playing';
}

function MaratonGame({ level, api }: GameProps<MarathonConfig>) {
  const config = level.config;

  const initRef = useRef<{
    challenge: SurvivalChallenge;
    remaining: SurvivalGameId[];
    lastGame: SurvivalGameId;
    nextId: number;
  } | null>(null);
  if (initRef.current === null) {
    const start = startSurvivalRun(config);
    initRef.current = start;
  }
  const initial = initRef.current;

  const [challenge, setChallenge] = useState<SurvivalChallenge>(initial.challenge);
  const [phase, setPhase] = useState<RunPhase>(() => initialPhase(initial.challenge));
  const [score, setScore] = useState(0);
  const [cleared, setCleared] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(initial.challenge.timeLimitMs);
  const [lastGain, setLastGain] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);

  const bagRef = useRef({
    remaining: initial.remaining,
    lastGame: initial.lastGame,
    nextId: initial.nextId,
  });
  const challengeRef = useRef(challenge);
  challengeRef.current = challenge;
  const phaseRef = useRef<RunPhase>(phase);
  const scoreRef = useRef(0);
  const clearedRef = useRef(0);
  const lockedRef = useRef(false);
  const endedRef = useRef(false);
  const deadlineRef = useRef(0);
  const startedAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const schedule = useCallback((callback: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((timer) => timer !== id);
      callback();
    }, delay);
    timersRef.current.push(id);
  }, []);

  const changePhase = (next: RunPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    endedRef.current = false;
    startedAtRef.current = performance.now();
    return () => {
      endedRef.current = true;
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current = [];
    };
  }, []);

  const failRef = useRef<(message: string, isTimeout?: boolean) => void>(() => {});
  failRef.current = (message, isTimeout = false) => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setTimedOut(isTimeout);
    changePhase('failure');
    setStatusMessage(message);
    sfx.play('wrong');
    const failedChallenge = challengeRef.current;
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    schedule(() => {
      if (endedRef.current) return;
      endedRef.current = true;
      const correct = clearedRef.current;
      const total = correct + 1;
      api.finish({
        score: scoreRef.current,
        accuracy: total > 0 ? (correct / total) * 100 : 0,
        correct,
        total,
        durationMs: elapsed,
        details: [
          { label: 'Retos superados', value: `${correct}` },
          { label: 'Cayó en', value: SURVIVAL_GAME_META[failedChallenge.gameId].title },
          { label: 'Tiempo en racha', value: formatDuration(elapsed) },
        ],
      });
    }, 1300);
  };

  // Cuenta atrás de los retos con tiempo límite. Reflejo Verde controla su propio reloj.
  useEffect(() => {
    if (phase !== 'playing') return;
    if (challenge.kind === 'reflejo') return;
    const limit = challenge.timeLimitMs;
    if (deadlineRef.current <= 0) {
      deadlineRef.current = performance.now() + limit;
      setTimeLeftMs(limit);
    }
    const tick = () => {
      const left = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(left);
      if (left <= 0) failRef.current('Se acabó el tiempo', true);
    };
    tick();
    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [phase, challenge.id, challenge.kind, challenge.timeLimitMs]);

  const handleRevealDone = useCallback(() => {
    if (lockedRef.current || phaseRef.current !== 'reveal') return;
    const current = challengeRef.current;
    deadlineRef.current = performance.now() + current.timeLimitMs;
    setTimeLeftMs(current.timeLimitMs);
    changePhase('playing');
  }, []);

  const handleResult = useCallback(
    (outcome: ChallengeOutcome) => {
      if (lockedRef.current) return;
      const current = challengeRef.current;
      if (!outcome.success) {
        failRef.current(outcome.message ?? 'Fallaste');
        return;
      }
      lockedRef.current = true;
      const remainingMs =
        outcome.timeLeftMs ?? Math.max(0, deadlineRef.current - performance.now());
      const gain = rewardForChallenge(current, {
        timeLeftMs: remainingMs,
        speedRatio: outcome.speedRatio,
      });
      scoreRef.current += gain;
      clearedRef.current += 1;
      setScore(scoreRef.current);
      setCleared(clearedRef.current);
      setLastGain(gain);
      setStatusMessage(null);
      setTimedOut(false);
      changePhase('success');
      sfx.play('correct');

      schedule(() => {
        if (endedRef.current) return;
        const bag = bagRef.current;
        const next = nextSurvivalGame(bag.remaining, bag.lastGame);
        const nextChallenge = generateSurvivalChallenge(next.gameId, {
          id: bag.nextId,
          tier: tierForCompleted(clearedRef.current, config.startTier),
          timeScale: config.timeScale,
          rng: Math.random,
        });
        bagRef.current = {
          remaining: next.remaining,
          lastGame: next.gameId,
          nextId: bag.nextId + 1,
        };
        challengeRef.current = nextChallenge;
        setChallenge(nextChallenge);
        setTimeLeftMs(nextChallenge.timeLimitMs);
        setLastGain(0);
        setStatusMessage(null);
        setTimedOut(false);
        deadlineRef.current = 0;
        lockedRef.current = false;
        changePhase(initialPhase(nextChallenge));
      }, 1000);
    },
    [config.startTier, config.timeScale, schedule],
  );

  const meta = SURVIVAL_GAME_META[challenge.gameId];
  const timed = challenge.kind !== 'reflejo';
  const reflectionMs =
    challenge.kind === 'reflejo' ? (challenge as ReflejoChallenge).maxReactionMs : 0;
  const ratio = timed
    ? clamp(timeLeftMs / Math.max(1, challenge.timeLimitMs), 0, 1)
    : 1;
  const isLow = timed && phase === 'playing' && ratio <= 0.25;
  const locked = phase === 'success' || phase === 'failure';
  const eyebrow = challenge.kind === 'quiz' ? challenge.eyebrow : KIND_EYEBROW[challenge.kind];
  const idleHint = IDLE_HINT[challenge.kind];

  const renderChallenge = () => {
    switch (challenge.kind) {
      case 'quiz':
        return (
          <QuizChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            revealing={phase === 'reveal'}
            onResult={handleResult}
            onRevealDone={handleRevealDone}
          />
        );
      case 'suma':
        return (
          <SumaChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            onResult={handleResult}
          />
        );
      case 'tabla':
        return (
          <TablaChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            onResult={handleResult}
          />
        );
      case 'caza':
        return (
          <CazaChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            onResult={handleResult}
          />
        );
      case 'reflejo':
        return (
          <ReflejoChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            onResult={handleResult}
          />
        );
      case 'deslizante':
      default:
        return (
          <DeslizanteChallengeView
            key={challenge.id}
            challenge={challenge}
            locked={locked}
            timeoutFailure={timedOut && phase === 'failure'}
            onResult={handleResult}
          />
        );
    }
  };

  return (
    <div
      className="play-area marathon-game"
      style={{ '--game-accent': meta.accent } as CSSProperties}
    >
      <div className="quiz-hud marathon-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip marathon-hud__streak">
            <Flame size={15} aria-hidden="true" />
            <span className="hud-chip__label">Racha</span>
            <strong>{cleared}</strong>
          </div>
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{formatNumber(score)}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Reto</span>
            <strong>#{challenge.id}</strong>
          </div>
          {timed ? (
            <div className={`hud-chip hud-chip--time ${isLow ? 'is-low' : ''}`}>
              <Clock size={15} aria-hidden="true" />
              <strong>{formatSeconds(timeLeftMs)}</strong>
            </div>
          ) : (
            <div className="hud-chip hud-chip--time marathon-hud__reflex">
              <Zap size={15} aria-hidden="true" />
              <strong>{formatSeconds(reflectionMs)}</strong>
            </div>
          )}
        </div>
        {timed ? (
          <div
            className={`timer-bar ${isLow ? 'is-low' : ''}`}
            role="progressbar"
            aria-label="Tiempo restante del reto"
            aria-valuemin={0}
            aria-valuemax={Math.round(challenge.timeLimitMs)}
            aria-valuenow={Math.round(timeLeftMs)}
          >
            <div className="timer-bar__fill" style={{ width: `${ratio * 100}%` }} />
          </div>
        ) : (
          <div className="marathon-hud__rule" aria-hidden="true" />
        )}
      </div>

      <div
        className={`marathon-card marathon-card--${challenge.kind} ${
          phase === 'success' ? 'is-success' : phase === 'failure' ? 'is-failure' : ''
        }`}
        data-game-id={challenge.gameId}
        data-kind={challenge.kind}
        data-tier={challenge.tier}
        data-phase={phase}
        data-challenge-id={challenge.id}
      >
        <header className="marathon-card__head">
          <div className="marathon-card__game">
            <span className="marathon-card__dot" aria-hidden="true" />
            <div>
              <span className="marathon-card__eyebrow">{meta.title}</span>
              <span className="marathon-card__sub">{eyebrow}</span>
            </div>
          </div>
          <div
            className="marathon-tier"
            aria-label={`Dificultad ${challenge.tier + 1} de ${MARATHON_MAX_TIER + 1}`}
          >
            <span className="marathon-tier__label">Nivel {challenge.tier + 1}</span>
            <span className="marathon-tier__pips" aria-hidden="true">
              {Array.from({ length: MARATHON_MAX_TIER + 1 }, (_, index) => (
                <i key={index} className={index <= challenge.tier ? 'is-on' : ''} />
              ))}
            </span>
          </div>
        </header>

        <h2 className="marathon-prompt">{challenge.prompt}</h2>

        <div className="marathon-body">{renderChallenge()}</div>
      </div>

      <div
        className={`marathon-feedback ${
          phase === 'success' ? 'is-ok' : phase === 'failure' ? 'is-bad' : ''
        }`}
        aria-live="assertive"
      >
        {phase === 'success' ? (
          <span className="marathon-feedback__gain">
            ¡{meta.title} superado! <strong>+{formatNumber(lastGain)} pts</strong>
          </span>
        ) : phase === 'failure' ? (
          <span>{statusMessage ?? 'Fin de la racha'} · preparando resultados…</span>
        ) : phase === 'reveal' ? (
          <span>Memoriza: el tiempo de respuesta empieza cuando desaparezca.</span>
        ) : (
          <span>{idleHint}</span>
        )}
      </div>
    </div>
  );
}

const maratonSinapsis: GameDefinition<MarathonConfig> = {
  id: 'maraton-sinapsis',
  title: 'Maratón Sinapsis',
  tagline: 'Los 17 juegos en una sola racha: suma puntos hasta que te confundas.',
  description:
    'La modalidad de supervivencia de Sinapsis: los 17 minijuegos se encadenan sin repetir hasta agotar la bolsa, cada acierto suma puntos según la dificultad y la velocidad, y el primer error termina la partida. Cinco niveles de dificultad, con revelaciones, tableros, reflejos y preguntas en la misma racha.',
  category: 'especial',
  icon: Flame,
  accent: '#ff9d4d',
  howTo: [
    'Cada reto es un mini-reto de uno de los 17 juegos: preguntas con opciones, Suma Exacta, Tabla Veloz, Caza Números, Reflejo Verde, Puzzle Deslizante o retos con revelación (Cámara de Dígitos, Memoria Gemela y Simón Numérico). La bolsa se baraja y no repite juego hasta recorrerlos todos.',
    'Acierta para sumar puntos y pasar al siguiente reto. Cuanto más rápido respondas (y más alto sea el nivel), más puntos ganas: base de 60 + 15 por nivel de dificultad + hasta 35 de bonus de velocidad.',
    'El primer fallo, una salida falsa en Reflejo Verde o quedarte sin tiempo termina la racha. Se guarda tu puntuación total, los retos superados, las estrellas y tu marca para el ranking.',
    'La dificultad sube un escalón cada 4 aciertos. Cada nivel de la maratón fija la dificultad inicial y el multiplicador de tiempo.',
  ],
  controls: [
    'Toca o haz clic en las opciones',
    'Teclas 1–4 o A–D en preguntas',
    'Flechas o WASD en Puzzle Deslizante',
    'Espacio o Enter en Reflejo Verde',
  ],
  tip: 'La velocidad multiplica tu puntuación, pero un solo fallo lo termina todo. En los retos con revelación guarda el tiempo de respuesta para el final; en Reflejo Verde, espera el verde sin nervios y en Suma Exacta comprueba la suma antes de tocar la última ficha.',
  levels: LEVELS,
  Component: MaratonGame,
};

export default maratonSinapsis;
