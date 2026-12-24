import { LEVELS } from './levels';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, LayoutGrid, Sparkles } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { createDeck, scoreMemoria, type MemoriaCard, type MemoriaConfig } from './logic';


function MemoriaGame({ level, api }: GameProps<MemoriaConfig>) {
  const config = level.config;
  const [deck] = useState<MemoriaCard[]>(() => createDeck(config.pairs));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [resolving, setResolving] = useState(false);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const flippedRef = useRef<number[]>([]);
  const matchedRef = useRef<Set<number>>(new Set());
  const movesRef = useRef(0);
  const lockRef = useRef(false);
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);
  const flipBackRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (flipBackRef.current !== null) {
      window.clearTimeout(flipBackRef.current);
      flipBackRef.current = null;
    }
  }, []);

  const failRun = useCallback(
    (reason: 'time' | 'moves') => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearTimers();
      const elapsed = Math.min(
        config.timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      const found = matchedRef.current.size;
      api.finish({
        score: 0,
        accuracy: (found / config.pairs) * 100,
        correct: found,
        total: config.pairs,
        durationMs: elapsed,
        details: [
          { label: 'Parejas encontradas', value: `${found}/${config.pairs}` },
          { label: 'Movimientos', value: `${movesRef.current}/${config.maxMoves}` },
          { label: 'Estado', value: reason === 'time' ? 'Tiempo agotado' : 'Sin movimientos' },
        ],
      });
    },
    [api, clearTimers, config.maxMoves, config.pairs, config.timeLimitMs],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) failRun('time');
    };
    tick();
    timerRef.current = window.setInterval(tick, 100);
    return () => clearTimers();
  }, [clearTimers, config.timeLimitMs, failRun]);

  const finishWin = (movesUsed: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    clearTimers();
    const elapsed = Math.min(
      config.timeLimitMs,
      Math.max(0, performance.now() - startedAtRef.current),
    );
    const score = scoreMemoria({
      pairs: config.pairs,
      moves: movesUsed,
      maxMoves: config.maxMoves,
      timeLimitMs: config.timeLimitMs,
      remainingMs: Math.max(0, config.timeLimitMs - elapsed),
    });
    api.finish({
      score,
      accuracy: 100,
      correct: config.pairs,
      total: config.pairs,
      durationMs: elapsed,
      details: [
        { label: 'Parejas', value: `${config.pairs}/${config.pairs}` },
        { label: 'Movimientos', value: `${movesUsed}/${config.maxMoves}` },
        { label: 'Tiempo', value: formatSeconds(elapsed) },
      ],
    });
  };

  const handleCard = (card: MemoriaCard) => {
    if (finishedRef.current || lockRef.current) return;
    if (matchedRef.current.has(card.pairKey)) return;
    if (flippedRef.current.includes(card.id)) return;

    // Primera carta del par
    if (flippedRef.current.length === 0) {
      flippedRef.current = [card.id];
      setFlipped([card.id]);
      sfx.play('flip');
      return;
    }

    // Segunda carta: cuenta como movimiento
    const firstId = flippedRef.current[0];
    const firstCard = deck.find((item) => item.id === firstId);
    if (!firstCard) return;

    const nextMoves = movesRef.current + 1;
    movesRef.current = nextMoves;
    setMoves(nextMoves);
    flippedRef.current = [firstId, card.id];
    setFlipped([firstId, card.id]);

    if (firstCard.pairKey === card.pairKey) {
      const nextMatched = new Set(matchedRef.current);
      nextMatched.add(card.pairKey);
      matchedRef.current = nextMatched;
      setMatched(nextMatched);
      flippedRef.current = [];
      setFlipped([]);
      sfx.play('match');

      if (nextMatched.size === config.pairs) {
        finishWin(nextMoves);
      } else if (nextMoves >= config.maxMoves) {
        failRun('moves');
      }
      return;
    }

    // Fallo: mantén ambas cartas visibles un instante y vuelve a girarlas
    sfx.play('wrong');
    lockRef.current = true;
    setResolving(true);
    flipBackRef.current = window.setTimeout(() => {
      flipBackRef.current = null;
      if (finishedRef.current) return;
      flippedRef.current = [];
      setFlipped([]);
      lockRef.current = false;
      setResolving(false);
      if (nextMoves >= config.maxMoves) failRun('moves');
    }, 820);
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;
  const movesLeft = config.maxMoves - moves;

  return (
    <div className="play-area memory-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Parejas</span>
            <strong>
              {matched.size}
              <span className="hud-chip__muted">/{config.pairs}</span>
            </strong>
          </div>
          <div className={`hud-chip hud-chip--score ${movesLeft <= 3 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/{config.maxMoves}</span>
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

      <div
        className={`memory-board memory-board--cols-${config.columns} memory-board--pairs-${config.pairs}`}
        role="group"
        aria-label="Tablero de parejas"
      >
        {deck.map((card) => {
          const isMatched = matched.has(card.pairKey);
          const isFlipped = flipped.includes(card.id) || isMatched;
          return (
            <button
              key={card.id}
              type="button"
              className={`memory-card ${isFlipped ? 'is-flipped' : ''} ${isMatched ? 'is-matched' : ''}`}
              onClick={() => handleCard(card)}
              disabled={resolving || isMatched}
              aria-label={isFlipped ? `Carta ${card.symbol}` : 'Carta boca abajo'}
            >
              <span className="memory-card__inner">
                <span className="memory-card__face memory-card__back" aria-hidden="true">
                  <Sparkles size={22} />
                </span>
                <span className="memory-card__face memory-card__front" aria-hidden="true">
                  {card.symbol}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="memory-foot" aria-live="polite">
        {resolving ? (
          <span>Memoriza sus posiciones…</span>
        ) : (
          <span>
            {matched.size === 0
              ? `Encuentra las ${config.pairs} parejas. Te quedan ${movesLeft} movimientos.`
              : `¡Bien! Quedan ${config.pairs - matched.size} parejas y ${movesLeft} movimientos.`}
          </span>
        )}
      </div>
    </div>
  );
}

const memoriaGemela: GameDefinition<MemoriaConfig> = {
  id: 'memoria-gemela',
  title: 'Memoria Gemela',
  tagline: 'Voltea, recuerda y empareja antes de quedarte sin movimientos.',
  description:
    'Un tablero de cartas boca abajo y parejas escondidas. Encuentra todas las parejas con la menor cantidad de movimientos posible y el reloj corriendo en tu contra.',
  category: 'memoria',
  icon: LayoutGrid,
  accent: '#ff7f9f',
  howTo: [
    'Toca una carta para girarla y luego otra para buscar su pareja.',
    'Si coinciden, quedan descubiertas. Si no, se vuelven a tapar y gastas un movimiento.',
    'Completa todas las parejas antes de agotar los movimientos o el tiempo. Menos movimientos y más tiempo restante = más puntos.',
  ],
  controls: ['Toca las cartas'],
  tip: 'Al principio, descubre cartas nuevas sin repetir posiciones; cuando falles un par, recuerda dónde quedó cada símbolo para la siguiente ronda.',
  levels: LEVELS,
  Component: MemoriaGame,
};

export default memoriaGemela;
