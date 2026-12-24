import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Clock, Hammer } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import { nextSpawnDelay, scoreTopo, type TopoConfig } from './logic';

const HOLES = 9;
const HOLE_INDEXES = Array.from({ length: HOLES }, (_, index) => index);

interface TopoItem {
  id: number;
  hole: number;
  kind: 'mole' | 'bomb';
  bornAt: number;
}

interface Flash {
  hole: number;
  kind: 'mole' | 'bomb';
}

function TopoGame({ level, api }: GameProps<TopoConfig>) {
  const config = level.config;
  const [items, setItems] = useState<TopoItem[]>([]);
  const [hits, setHits] = useState(0);
  const [bombs, setBombs] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [flash, setFlash] = useState<Flash | null>(null);

  const itemsRef = useRef<TopoItem[]>([]);
  const hitsRef = useRef(0);
  const bombsRef = useRef(0);
  const nextIdRef = useRef(1);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const nextSpawnAtRef = useRef(0);
  const intervalRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    const elapsed = Math.min(config.timeLimitMs, Math.max(0, performance.now() - startedAtRef.current));
    const totalTaps = hitsRef.current + bombsRef.current;
    apiRef.current.finish({
      score: scoreTopo({ hits: hitsRef.current, bombs: bombsRef.current, parHits: config.parHits }),
      accuracy: totalTaps > 0 ? (hitsRef.current / totalTaps) * 100 : 0,
      correct: hitsRef.current,
      total: totalTaps,
      durationMs: elapsed,
      details: [
        { label: 'Topos cazados', value: `${hitsRef.current}` },
        { label: 'Bombas tocadas', value: `${bombsRef.current}` },
        { label: 'Meta de topos', value: `${config.parHits}` },
      ],
    });
  }, [config.parHits, config.timeLimitMs]);
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;
    nextSpawnAtRef.current = startedAtRef.current + 380;
    const tick = () => {
      if (finishedRef.current) return;
      const now = performance.now();
      const left = Math.max(0, deadlineRef.current - now);
      setTimeLeftMs(left);
      if (left <= 0) {
        finishRef.current();
        return;
      }
      const alive = itemsRef.current.filter((item) => now - item.bornAt < config.lifetimeMs);
      let changed = alive.length !== itemsRef.current.length;
      const next = [...alive];
      while (next.length < config.maxActive && now >= nextSpawnAtRef.current) {
        const used = new Set(next.map((item) => item.hole));
        const free = HOLE_INDEXES.filter((hole) => !used.has(hole));
        if (free.length === 0) {
          nextSpawnAtRef.current = now + 80;
          break;
        }
        const hole = free[Math.floor(Math.random() * free.length)];
        const kind = Math.random() < config.bombChance ? 'bomb' : 'mole';
        next.push({ id: nextIdRef.current++, hole, kind, bornAt: now });
        nextSpawnAtRef.current = now + nextSpawnDelay(config);
        changed = true;
      }
      if (changed) {
        itemsRef.current = next;
        setItems(next);
      }
    };
    intervalRef.current = window.setInterval(tick, 50);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [config]);

  const showFlash = (nextFlash: Flash) => {
    setFlash(nextFlash);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      flashTimerRef.current = null;
      setFlash(null);
    }, 240);
  };

  const handleHole = (hole: number) => {
    if (finishedRef.current) return;
    const now = performance.now();
    const index = itemsRef.current.findIndex(
      (item) => item.hole === hole && now - item.bornAt < config.lifetimeMs,
    );
    if (index < 0) return;
    const item = itemsRef.current[index];
    const next = itemsRef.current.filter((_, itemIndex) => itemIndex !== index);
    itemsRef.current = next;
    setItems(next);
    if (item.kind === 'mole') {
      hitsRef.current += 1;
      setHits(hitsRef.current);
      sfx.play('correct');
      showFlash({ hole, kind: 'mole' });
    } else {
      bombsRef.current += 1;
      setBombs(bombsRef.current);
      sfx.play('wrong');
      showFlash({ hole, kind: 'bomb' });
    }
  };

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore = scoreTopo({ hits, bombs, parHits: config.parHits });
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area topo-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Topos</span>
            <strong>
              {hits}
              <span className="hud-chip__muted">/{config.parHits}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Bombas</span>
            <strong>{bombs}</strong>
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

      <div className="topo-prompt-card">
        <span className="quiz-eyebrow">Topo loco</span>
        <p className="topo-prompt">
          <Hammer size={20} aria-hidden="true" /> ¡Aplastá los topos y esquivá las bombas!
        </p>
        <span className="topo-found">
          {remainingMs > 0 ? 'Los topos aparecen y desaparecen solos.' : 'Tiempo agotado'}
        </span>
      </div>

      <div className="topo-grid" role="group" aria-label="Tablero de nueve agujeros">
        {HOLE_INDEXES.map((hole) => {
          const item = items.find((candidate) => candidate.hole === hole);
          const holeFlash = flash && flash.hole === hole ? flash : null;
          const label = item
            ? item.kind === 'mole'
              ? 'Topo'
              : 'Bomba'
            : holeFlash
              ? holeFlash.kind === 'mole'
                ? 'Topo cazado'
                : 'Bomba tocada'
              : 'Agujero vacío';
          return (
            <button
              key={hole}
              type="button"
              className={`topo-hole ${item ? `has-${item.kind}` : ''} ${
                holeFlash ? `flash-${holeFlash.kind}` : ''
              }`}
              onClick={() => handleHole(hole)}
              aria-label={`Agujero ${hole + 1}: ${label}`}
            >
              <span className="topo-hole__rim" aria-hidden="true" />
              {item && (
                <span className={`topo-item topo-item--${item.kind}`} aria-hidden="true">
                  {item.kind === 'mole' ? '🐹' : '💣'}
                </span>
              )}
              {!item && holeFlash && (
                <span className={`topo-flash topo-flash--${holeFlash.kind}`} aria-hidden="true">
                  {holeFlash.kind === 'mole' ? '+1' : '−'}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p className="topo-hint">
        <Bomb size={14} aria-hidden="true" /> Toca solo los topos. Cada bomba tocada resta 40
        puntos.
      </p>
    </div>
  );
}

const topoLoco: GameDefinition<TopoConfig> = {
  id: 'topo-loco',
  title: 'Topo Loco',
  tagline: 'Atrapa topos a toda velocidad y esquiva las bombas.',
  description:
    'Los topos salen de los agujeros durante unos segundos: tócalos antes de que se escondan. Con el tiempo aparecen más rápido, pueden salir varios a la vez y se mezclan bombas que restan puntos.',
  category: 'destreza',
  icon: Hammer,
  accent: '#ff9f6e',
  howTo: [
    'Toca los topos 🐹 apenas asomen de los agujeros.',
    'No toques las bombas 💣: cada una te resta 40 puntos.',
    'Caza la mayor cantidad de topos antes de que termine el tiempo.',
  ],
  controls: ['Toca los topos', 'Tablero de 3×3 agujeros'],
  tip: 'No persigas todos a la vez: mira los agujeros que ya tienen un topo y ten el dedo listo cerca del centro.',
  levels: LEVELS,
  Component: TopoGame,
};

export default topoLoco;
