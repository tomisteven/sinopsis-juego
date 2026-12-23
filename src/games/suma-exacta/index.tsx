import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Eraser, Target } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { clamp } from '../../lib/random';
import { formatNumber, formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { generateSumaBoard, type SumaExactaConfig } from './logic';

const LEVELS: LevelDefinition<SumaExactaConfig>[] = [
  {
    id: 1,
    name: 'Primer blanco',
    difficulty: 'Fácil',
    summary: 'Cuadrícula 3×3 y objetivos que se forman con dos fichas. Cuatro rondas.',
    config: { rounds: 4, timeLimitMs: 60_000, gridSize: 3, maxValue: 9, solutionTiles: 2 },
    targets: [220, 350, 450],
  },
  {
    id: 2,
    name: 'Tres en cuenta',
    difficulty: 'Fácil',
    summary: 'Los objetivos ahora necesitan tres fichas. Cinco rondas en 70 segundos.',
    config: { rounds: 5, timeLimitMs: 70_000, gridSize: 3, maxValue: 15, solutionTiles: 3 },
    targets: [260, 420, 560],
  },
  {
    id: 3,
    name: 'Cuadrado perfecto',
    difficulty: 'Medio',
    summary: 'Cuadrícula 4×4 con números hasta 20. Seis objetivos por delante.',
    config: { rounds: 6, timeLimitMs: 80_000, gridSize: 4, maxValue: 20, solutionTiles: 3 },
    targets: [300, 480, 650],
  },
  {
    id: 4,
    name: 'Suma fina',
    difficulty: 'Difícil',
    summary: 'Siete rondas, 4×4 y fichas hasta 30. Cada segundo cuenta.',
    config: { rounds: 7, timeLimitMs: 85_000, gridSize: 4, maxValue: 30, solutionTiles: 3 },
    targets: [340, 550, 730],
  },
  {
    id: 5,
    name: 'Constelación',
    difficulty: 'Maestro',
    summary: 'Tablero 5×5, fichas hasta 40 y objetivos de cuatro números. Ocho rondas.',
    config: { rounds: 8, timeLimitMs: 100_000, gridSize: 5, maxValue: 40, solutionTiles: 4 },
    targets: [380, 620, 820],
  },
];

function SumaExactaGame({ level, api }: GameProps<SumaExactaConfig>) {
  const config = level.config;
  const [board, setBoard] = useState(() => generateSumaBoard(config));
  const [selected, setSelected] = useState<number[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [phase, setPhase] = useState<'playing' | 'solved'>('playing');
  const [lastGain, setLastGain] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);

  const selectedRef = useRef<number[]>([]);
  const roundIndexRef = useRef(0);
  const scoreRef = useRef(0);
  const solvedRef = useRef(0);
  const phaseRef = useRef<'playing' | 'solved'>('playing');
  const finishedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const roundStartedAtRef = useRef<number>(startedAtRef.current);
  const intervalRef = useRef<number | null>(null);
  const transitionRef = useRef<number | null>(null);

  const finishNow = useCallback(
    (timedOut: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (transitionRef.current !== null) {
        window.clearTimeout(transitionRef.current);
        transitionRef.current = null;
      }
      const elapsed = Math.min(
        config.timeLimitMs,
        Math.max(0, performance.now() - startedAtRef.current),
      );
      api.finish({
        score: scoreRef.current,
        accuracy: (solvedRef.current / config.rounds) * 100,
        correct: solvedRef.current,
        total: config.rounds,
        durationMs: elapsed,
        details: [
          { label: 'Objetivos', value: `${solvedRef.current}/${config.rounds}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
          ...(timedOut ? [{ label: 'Estado', value: 'Tiempo agotado' }] : []),
        ],
      });
    },
    [api, config.rounds, config.timeLimitMs],
  );

  useEffect(() => {
    startedAtRef.current = performance.now();
    roundStartedAtRef.current = startedAtRef.current;
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, config.timeLimitMs - (performance.now() - startedAtRef.current));
      setTimeLeftMs(left);
      if (left <= 0) finishNow(true);
    };
    tick();
    intervalRef.current = window.setInterval(tick, 50);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (transitionRef.current !== null) window.clearTimeout(transitionRef.current);
    };
  }, [config.timeLimitMs, finishNow]);

  const currentSum = selected.reduce((sum, index) => sum + board.tiles[index], 0);
  const isOver = phase === 'playing' && currentSum > board.target;
  const remaining = board.target - currentSum;

  const handleTile = (index: number) => {
    if (phaseRef.current !== 'playing' || finishedRef.current) return;
    const isSelected = selectedRef.current.includes(index);

    if (isSelected) {
      const next = selectedRef.current.filter((item) => item !== index);
      selectedRef.current = next;
      setSelected(next);
      sfx.play('click');
      return;
    }

    const sumBefore = selectedRef.current.reduce((sum, item) => sum + board.tiles[item], 0);
    if (sumBefore >= board.target) {
      sfx.play('wrong');
      return;
    }

    const next = [...selectedRef.current, index];
    const nextSum = sumBefore + board.tiles[index];

    if (nextSum > board.target) {
      selectedRef.current = next;
      setSelected(next);
      sfx.play('wrong');
      return;
    }

    if (nextSum < board.target) {
      selectedRef.current = next;
      setSelected(next);
      sfx.play('select');
      return;
    }

    // ¡Objetivo exacto!
    phaseRef.current = 'solved';
    selectedRef.current = next;
    setSelected(next);
    setPhase('solved');
    const now = performance.now();
    const speed = clamp(1 - (now - roundStartedAtRef.current) / 6000, 0, 1);
    const gain = 100 + Math.round(25 * speed);
    scoreRef.current += gain;
    solvedRef.current += 1;
    setScore(scoreRef.current);
    setLastGain(gain);
    sfx.play('match');

    const nextRound = roundIndexRef.current + 1;
    transitionRef.current = window.setTimeout(() => {
      transitionRef.current = null;
      if (finishedRef.current) return;
      if (nextRound >= config.rounds) {
        finishNow(false);
        return;
      }
      const nextBoard = generateSumaBoard(config);
      roundIndexRef.current = nextRound;
      setRoundIndex(nextRound);
      setBoard(nextBoard);
      selectedRef.current = [];
      setSelected([]);
      phaseRef.current = 'playing';
      setPhase('playing');
      setLastGain(0);
      roundStartedAtRef.current = performance.now();
    }, 680);
  };

  const clearSelection = () => {
    if (phaseRef.current !== 'playing' || finishedRef.current) return;
    selectedRef.current = [];
    setSelected([]);
    sfx.play('click');
  };

  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  let statusMessage: string;
  let statusTone = '';
  if (phase === 'solved') {
    statusMessage = `¡Objetivo conseguido! +${lastGain} pts`;
    statusTone = 'is-ok';
  } else if (isOver) {
    statusMessage = `Te pasaste por ${Math.abs(remaining)}. Quita una ficha para ajustar.`;
    statusTone = 'is-bad';
  } else if (remaining === 0) {
    statusMessage = '¡Exacto!';
    statusTone = 'is-ok';
  } else {
    statusMessage = `Faltan ${remaining} para dar en el blanco.`;
  }

  return (
    <div className="play-area suma-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <span className="hud-chip__label">Objetivo</span>
            <strong>
              {roundIndex + 1}
              <span className="hud-chip__muted">/{config.rounds}</span>
            </strong>
          </div>
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{formatNumber(score)}</strong>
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

      <div className="suma-layout">
        <div className="suma-panel">
          <div className="suma-target-card">
            <span className="suma-target__label">
              <Target size={16} aria-hidden="true" /> Suma exacta
            </span>
            <strong className="suma-target__value">{board.target}</strong>
            <span className="suma-target__hint">Toca las fichas cuya suma dé este número</span>
          </div>

          <div className={`suma-meter ${isOver ? 'is-over' : ''} ${phase === 'solved' ? 'is-solved' : ''}`}>
            <div className="suma-meter__numbers">
              <span>Selección</span>
              <strong>
                {currentSum} <span>/ {board.target}</span>
              </strong>
            </div>
            <div className="suma-meter__track">
              <div
                className="suma-meter__fill"
                style={{ width: `${Math.min(100, (currentSum / board.target) * 100)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            className="btn btn--ghost suma-clear"
            onClick={clearSelection}
            disabled={selected.length === 0 || phase === 'solved'}
          >
            <Eraser size={17} aria-hidden="true" /> Limpiar selección
          </button>

          <div className={`suma-message ${statusTone}`} aria-live="polite">
            {statusMessage}
          </div>
        </div>

        <div
          className={`suma-board ${phase === 'solved' ? 'is-solved' : ''}`}
          style={{ ['--n' as string]: config.gridSize }}
          role="group"
          aria-label={`Tablero de ${config.gridSize} por ${config.gridSize} fichas`}
        >
          {board.tiles.map((value, index) => {
            const isSelected = selected.includes(index);
            return (
              <button
                key={`${roundIndex}-${index}-${value}`}
                type="button"
                className={`suma-tile ${isSelected ? 'is-selected' : ''} ${
                  isSelected && isOver ? 'is-over' : ''
                } ${isSelected && remaining === 0 ? 'is-exact' : ''}`}
                onClick={() => handleTile(index)}
                aria-pressed={isSelected}
                aria-label={`Ficha ${value}`}
                disabled={phase === 'solved'}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const sumaExacta: GameDefinition<SumaExactaConfig> = {
  id: 'suma-exacta',
  title: 'Suma Exacta',
  tagline: 'Encuentra la combinación que da en el blanco.',
  description:
    'Cada tablero esconde varias fichas que suman exactamente el número objetivo. Tócalas, ajusta y da en el blanco antes de que se acabe el tiempo.',
  category: 'matematicas',
  icon: Target,
  accent: '#62a8ff',
  howTo: [
    'Mira el número objetivo y busca fichas del tablero que, sumadas, den exactamente ese valor.',
    'Toca una ficha para añadirla y vuelve a tocarla para quitarla. Si te pasas, ajusta tu selección.',
    'Cuando la suma coincida con el objetivo, pasarás automáticamente al siguiente tablero.',
  ],
  controls: ['Toca las fichas', 'Botón Limpiar selección'],
  tip: 'Empieza por las fichas grandes: acercarte rápido al objetivo deja menos margen de error.',
  levels: LEVELS,
  Component: SumaExactaGame,
};

export default sumaExacta;
