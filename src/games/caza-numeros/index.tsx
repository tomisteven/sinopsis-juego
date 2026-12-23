import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Crosshair, Flame } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatNumber, formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  generateCazaRound,
  scoreCaza,
  type CazaConfig,
  type CazaRound,
} from './logic';

const LEVELS: LevelDefinition<CazaConfig>[] = [
  {
    id: 1,
    name: 'Primera cacería',
    difficulty: 'Fácil',
    summary: '9 madrigueras y 3 números a la vista. Solo tienes que encontrar el número exacto.',
    config: {
      timeLimitMs: 35_000,
      holes: 9,
      activeCount: 3,
      lifetimeMs: 2400,
      gapMs: 280,
      parHits: 26,
      maxValue: 30,
      rules: ['exact'],
    },
    targets: [350, 600, 800],
  },
  {
    id: 2,
    name: 'Mayor o menor',
    difficulty: 'Fácil',
    summary: '12 madrigueras, 4 números y nuevos objetivos: el mayor o el menor del grupo.',
    config: {
      timeLimitMs: 35_000,
      holes: 12,
      activeCount: 4,
      lifetimeMs: 2150,
      gapMs: 250,
      parHits: 27,
      maxValue: 50,
      rules: ['exact', 'max', 'min'],
    },
    targets: [380, 630, 820],
  },
  {
    id: 3,
    name: 'Múltiplos',
    difficulty: 'Medio',
    summary: 'Aparecen los múltiplos: solo uno de los 5 números lo es. 16 madrigueras.',
    config: {
      timeLimitMs: 38_000,
      holes: 16,
      activeCount: 5,
      lifetimeMs: 1900,
      gapMs: 230,
      parHits: 24,
      maxValue: 70,
      rules: ['exact', 'max', 'min', 'multiple'],
    },
    targets: [400, 650, 840],
  },
  {
    id: 4,
    name: 'El intruso',
    difficulty: 'Difícil',
    summary: '6 tarjetas por ronda, más rápidas, y objetivos de paridad: el único par o el único impar.',
    config: {
      timeLimitMs: 38_000,
      holes: 16,
      activeCount: 6,
      lifetimeMs: 1700,
      gapMs: 210,
      parHits: 23,
      maxValue: 99,
      rules: ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'],
    },
    targets: [420, 670, 860],
  },
  {
    id: 5,
    name: 'Cazador implacable',
    difficulty: 'Maestro',
    summary: '7 tarjetas, 1,5 segundos por ronda y todas las reglas mezcladas. 36 segundos.',
    config: {
      timeLimitMs: 36_000,
      holes: 16,
      activeCount: 7,
      lifetimeMs: 1500,
      gapMs: 190,
      parHits: 22,
      maxValue: 120,
      rules: ['exact', 'max', 'min', 'multiple', 'onlyEven', 'onlyOdd'],
    },
    targets: [430, 680, 870],
  },
];

type ActiveRound = CazaRound & { id: number };

function CazaGame({ level, api }: GameProps<CazaConfig>) {
  const config = level.config;
  const [round, setRound] = useState<ActiveRound | null>(null);
  const [hitHole, setHitHole] = useState<number | null>(null);
  const [wrongPulse, setWrongPulse] = useState<{ hole: number; tick: number } | null>(null);
  const [hits, setHits] = useState(0);
  const [errors, setErrors] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const hitsRef = useRef(0);
  const errorsRef = useRef(0);
  const missedRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const roundSeqRef = useRef(0);
  const currentRoundRef = useRef<{ id: number; targetHole: number } | null>(null);

  const intervalRef = useRef<number | null>(null);
  const roundTimerRef = useRef<number | null>(null);
  const gapTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const spawnRef = useRef<() => void>(() => {});
  const finishRef = useRef<() => void>(() => {});

  const clearAllTimers = () => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (roundTimerRef.current !== null) {
      window.clearTimeout(roundTimerRef.current);
      roundTimerRef.current = null;
    }
    if (gapTimerRef.current !== null) {
      window.clearTimeout(gapTimerRef.current);
      gapTimerRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
  };

  const finishGame = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearAllTimers();
    const elapsed = Math.min(
      config.timeLimitMs,
      Math.max(0, performance.now() - startedAtRef.current),
    );
    const hitCount = hitsRef.current;
    const errorCount = errorsRef.current;
    api.finish({
      score: scoreCaza({ hits: hitCount, errors: errorCount, parHits: config.parHits }),
      accuracy: hitCount + errorCount > 0 ? (hitCount / (hitCount + errorCount)) * 100 : 0,
      correct: hitCount,
      total: hitCount + errorCount,
      durationMs: elapsed,
      details: [
        { label: 'Aciertos', value: `${hitCount}` },
        { label: 'Errores', value: `${errorCount}` },
        { label: 'Objetivos fallados', value: `${missedRef.current}` },
        { label: 'Mejor racha', value: `${bestComboRef.current}` },
      ],
    });
  };
  finishRef.current = finishGame;

  const scheduleNextRound = (delay: number) => {
    gapTimerRef.current = window.setTimeout(() => {
      gapTimerRef.current = null;
      spawnRef.current();
    }, delay);
  };

  const spawnRound = () => {
    if (finishedRef.current) return;
    if (performance.now() - startedAtRef.current >= config.timeLimitMs) {
      finishRef.current();
      return;
    }
    roundSeqRef.current += 1;
    const id = roundSeqRef.current;
    const generated = generateCazaRound(config);
    currentRoundRef.current = { id, targetHole: generated.targetHole };
    setRound({ ...generated, id });
    setHitHole(null);
    setWrongPulse(null);

    roundTimerRef.current = window.setTimeout(() => {
      roundTimerRef.current = null;
      if (finishedRef.current || currentRoundRef.current?.id !== id) return;
      currentRoundRef.current = null;
      missedRef.current += 1;
      comboRef.current = 0;
      setCombo(0);
      setRound(null);
      setWrongPulse(null);
      scheduleNextRound(config.gapMs);
    }, config.lifetimeMs);
  };
  spawnRef.current = spawnRound;

  useEffect(() => {
    startedAtRef.current = performance.now();
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) finishRef.current();
    };
    tick();
    intervalRef.current = window.setInterval(tick, 50);
    scheduleNextRound(380);
    return () => clearAllTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.timeLimitMs]);

  const handleCard = (hole: number) => {
    if (finishedRef.current) return;
    const active = currentRoundRef.current;
    if (!active) return;

    if (hole === active.targetHole) {
      currentRoundRef.current = null;
      if (roundTimerRef.current !== null) {
        window.clearTimeout(roundTimerRef.current);
        roundTimerRef.current = null;
      }
      hitsRef.current += 1;
      comboRef.current += 1;
      bestComboRef.current = Math.max(bestComboRef.current, comboRef.current);
      setHits(hitsRef.current);
      setCombo(comboRef.current);
      setScore(scoreCaza({ hits: hitsRef.current, errors: errorsRef.current, parHits: config.parHits }));
      setHitHole(hole);
      setWrongPulse(null);
      sfx.play('correct');
      if (gapTimerRef.current !== null) window.clearTimeout(gapTimerRef.current);
      gapTimerRef.current = window.setTimeout(() => {
        gapTimerRef.current = null;
        if (finishedRef.current) return;
        setRound(null);
        setHitHole(null);
        spawnRef.current();
      }, config.gapMs);
      return;
    }

    errorsRef.current += 1;
    comboRef.current = 0;
    setErrors(errorsRef.current);
    setCombo(0);
    setScore(scoreCaza({ hits: hitsRef.current, errors: errorsRef.current, parHits: config.parHits }));
    const tick = errorsRef.current;
    setWrongPulse({ hole, tick });
    sfx.play('wrong');
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      flashTimerRef.current = null;
      setWrongPulse((current) => (current && current.tick === tick ? null : current));
    }, 330);
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const acceptingInput = round !== null && hitHole === null;
  const columns = config.holes === 9 ? 3 : 4;

  const cardByHole = new Map<number, number>();
  if (round) {
    for (const card of round.cards) cardByHole.set(card.hole, card.value);
  }

  let challengeText = 'Prepárate…';
  if (round) {
    challengeText = hitHole !== null ? '¡Cazado! Siguiente objetivo…' : round.challenge;
  }

  return (
    <div className="play-area caza-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{formatNumber(score)}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Aciertos</span>
            <strong>{hits}</strong>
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

      <div className="caza-topline">
        <div className={`caza-challenge ${hitHole !== null ? 'is-hit' : ''}`} aria-live="polite">
          <span className="caza-challenge__icon" aria-hidden="true">
            <Crosshair size={22} />
          </span>
          <div className="caza-challenge__text">
            <span>Objetivo</span>
            <strong>{challengeText}</strong>
          </div>
          {round && (
            <div className="caza-life" aria-hidden="true">
              <div
                key={round.id}
                className="caza-life__fill"
                style={{
                  animationDuration: `${config.lifetimeMs}ms`,
                  animationPlayState: hitHole !== null ? 'paused' : 'running',
                }}
              />
            </div>
          )}
        </div>
        <div className={`caza-combo ${combo >= 2 ? 'is-hot' : ''}`} aria-label={`Racha de ${combo}`}>
          <Flame size={17} aria-hidden="true" />
          <span>Racha</span>
          <strong>×{combo}</strong>
        </div>
      </div>

      <div
        className={`caza-board caza-board--holes-${config.holes}`}
        style={{ ['--cols' as string]: columns } as CSSProperties}
        role="group"
        aria-label="Tablero de caza"
      >
        {Array.from({ length: config.holes }, (_, hole) => {
          const value = cardByHole.get(hole);
          const isHit = hitHole === hole;
          const isWrong = wrongPulse?.hole === hole;
          return (
            <div key={hole} className={`caza-hole ${isHit ? 'is-hit' : ''}`}>
              {round && value !== undefined ? (
                <button
                  key={`${round.id}-${hole}-${isWrong ? wrongPulse?.tick : 0}`}
                  type="button"
                  className={`caza-card ${isHit ? 'is-hit' : ''} ${isWrong ? 'is-wrong' : ''}`}
                  onClick={() => handleCard(hole)}
                  disabled={!acceptingInput || isHit}
                  aria-label={`Número ${value}`}
                >
                  {value}
                </button>
              ) : (
                <span className="caza-hole__empty" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <p className="caza-help">
        Toca la tarjeta que cumple el objetivo antes de que se agote su barra. Cada error resta 35
        puntos y rompe la racha · Errores: <strong>{errors}</strong>
      </p>
    </div>
  );
}

const cazaNumeros: GameDefinition<CazaConfig> = {
  id: 'caza-numeros',
  title: 'Caza Números',
  tagline: 'Lee el objetivo, encuéntralo y tócalo antes de que se escape.',
  description:
    'Las tarjetas numéricas brotan de las madrigueras y desaparecen en cuestión de segundos. Caza la que cumple el objetivo: el número exacto, el mayor, el menor, el múltiplo o el único par o impar. Reflejos y lectura numérica a toda velocidad.',
  category: 'destreza',
  icon: Crosshair,
  accent: '#ff9248',
  howTo: [
    'Lee el objetivo de la parte superior: puede pedir un número exacto, el mayor, el menor, un múltiplo o el único par o impar.',
    'Toca la tarjeta correcta antes de que su barra de tiempo llegue a cero. Si desaparece, pierdes la racha.',
    'Cada acierto suma puntos y cada error resta 35. La partida dura 35-38 segundos: cuantos más aciertos, más puntos.',
  ],
  controls: ['Toca la tarjeta correcta'],
  tip: 'Antes de tocar, comprueba la regla completa: en «múltiplo de 7» no sirve cualquier número grande, y en «único par» los demás son todos impares.',
  levels: LEVELS,
  Component: CazaGame,
};

export default cazaNumeros;
