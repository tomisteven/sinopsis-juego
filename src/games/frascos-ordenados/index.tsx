import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { TestTubes, Undo2 } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  canMoveTop,
  cloneJars,
  countReadyJars,
  createFrascosPuzzle,
  isJarReady,
  isSolved,
  pourTop,
  scoreFrascos,
  type FrascosConfig,
} from './logic';

const FRUITS = [
  { emoji: '🍒', name: 'Cereza', color: '#ff5d8f' },
  { emoji: '🍊', name: 'Mandarina', color: '#ff9a52' },
  { emoji: '🍋', name: 'Limón', color: '#ffd84d' },
  { emoji: '🍏', name: 'Manzana', color: '#7be38a' },
  { emoji: '🫐', name: 'Arándano', color: '#5cb8ff' },
  { emoji: '🍇', name: 'Uva', color: '#b388ff' },
  { emoji: '🍑', name: 'Durazno', color: '#ff8fa3' },
  { emoji: '🥝', name: 'Kiwi', color: '#a3e635' },
];

function FrascosGame({ level, api }: GameProps<FrascosConfig>) {
  const config = level.config;
  const [jars, setJars] = useState<number[][]>(() => createFrascosPuzzle(config).jars);
  const [selected, setSelected] = useState<number | null>(null);
  const [history, setHistory] = useState<number[][][]>([]);
  const [moves, setMoves] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const jarsRef = useRef(jars);
  const movesRef = useRef(0);
  const historyRef = useRef<number[][][]>([]);
  const endedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const finishTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flashNotice = (text: string) => {
    setNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 1600);
  };

  const finishRun = (won: boolean, snapshot: { jars: number[][]; moves: number }, delay = 0) => {
    if (endedRef.current) return;
    endedRef.current = true;
    const finalize = () => {
      finishTimerRef.current = null;
      const elapsed = Math.max(0, performance.now() - startedAtRef.current);
      const ready = countReadyJars(snapshot.jars, config.capacity);
      const score = scoreFrascos({
        won,
        moves: snapshot.moves,
        parMoves: config.scrambleMoves,
        maxMoves: config.maxMoves,
        solvedJars: ready,
        colors: config.colors,
      });
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: Math.min(100, Math.round((ready / config.colors) * 100)),
        correct: ready,
        total: config.colors,
        durationMs: elapsed,
        details: [
          { label: 'Frascos listos', value: `${ready} / ${config.colors}` },
          { label: 'Movimientos', value: `${snapshot.moves} (par ${config.scrambleMoves})` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };

  const handleJar = (index: number) => {
    if (endedRef.current) return;
    const current = jarsRef.current;
    if (selected === null) {
      if (current[index].length === 0) {
        flashNotice('Ese frasco está vacío: elegí uno con fichas.');
        sfx.play('tick');
        return;
      }
      setSelected(index);
      sfx.play('select');
      return;
    }
    if (selected === index) {
      setSelected(null);
      sfx.play('tick');
      return;
    }
    if (!canMoveTop(current, selected, index, config.capacity)) {
      if (current[index].length > 0) {
        setSelected(index);
        flashNotice('Ese frasco está lleno: elegí otro destino.');
        sfx.play('tick');
      } else {
        flashNotice('No se puede mover esa ficha.');
        sfx.play('tick');
      }
      return;
    }

    const previous = cloneJars(current);
    const next = pourTop(current, selected, index, config.capacity);
    const nextMoves = movesRef.current + 1;
    const nextHistory = [...historyRef.current, previous];
    jarsRef.current = next;
    movesRef.current = nextMoves;
    historyRef.current = nextHistory;
    setJars(next);
    setMoves(nextMoves);
    setHistory(nextHistory);
    setSelected(null);
    setNotice(null);
    sfx.play('select');

    if (isSolved(next, config.capacity)) {
      finishRun(true, { jars: next, moves: nextMoves }, 340);
    } else if (nextMoves >= config.maxMoves) {
      flashNotice('Se acabaron los movimientos.');
      finishRun(false, { jars: next, moves: nextMoves }, 300);
    } else if (isJarReady(next[index], config.capacity)) {
      flashNotice('¡Un frasco más listo!');
    }
  };

  const handleUndo = () => {
    if (endedRef.current || historyRef.current.length === 0) return;
    const nextHistory = historyRef.current.slice(0, -1);
    const previous = historyRef.current[historyRef.current.length - 1];
    const nextMoves = Math.max(0, movesRef.current - 1);
    const restored = cloneJars(previous);
    jarsRef.current = restored;
    movesRef.current = nextMoves;
    historyRef.current = nextHistory;
    setJars(restored);
    setMoves(nextMoves);
    setHistory(nextHistory);
    setSelected(null);
    setNotice(null);
    sfx.play('flip');
  };

  const ready = countReadyJars(jars, config.capacity);
  const progress = Math.min(1, ready / config.colors);
  const movesLeft = Math.max(0, config.maxMoves - moves);

  return (
    <div className="play-area frascos-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Frascos listos</span>
            <strong>
              {ready}
              <span className="hud-chip__muted">/ {config.colors}</span>
            </strong>
          </div>
          <div className={`hud-chip ${movesLeft <= 3 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/ {config.maxMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Par</span>
            <strong>{config.scrambleMoves}</strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Progreso de frascos ordenados"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="frascos-prompt-card">
        <span className="quiz-eyebrow">
          <TestTubes size={14} aria-hidden="true" /> Frascos Ordenados
        </span>
        <p className="frascos-prompt">
          {selected === null ? 'Elegí un frasco y mové su ficha de arriba' : 'Ahora elegí el frasco destino'}
        </p>
        <span className={`frascos-notice ${notice ? 'is-flash' : ''}`} role="status" aria-live="polite">
          {notice ??
            (selected === null
              ? 'Cada frasco debe quedar lleno de un solo color. Podés mover fichas a cualquier frasco con lugar.'
              : 'El frasco destino tiene que tener al menos un lugar libre.')}
        </span>
      </div>

      <div
        className="frascos-board"
        style={{ ['--cap' as string]: config.capacity } as CSSProperties}
        role="group"
        aria-label={`Frascos ordenados: ${config.colors} colores y ${config.colors + config.emptyJars} frascos`}
      >
        {jars.map((jar, jarIndex) => {
          const topColor = jar.length > 0 ? jar[jar.length - 1] : null;
          const topMeta = topColor !== null ? FRUITS[topColor % FRUITS.length] : null;
          return (
            <button
              key={jarIndex}
              type="button"
              className={`frasco ${selected === jarIndex ? 'is-selected' : ''} ${
                isJarReady(jar, config.capacity) ? 'is-ready' : ''
              }`}
              onClick={() => handleJar(jarIndex)}
              disabled={endedRef.current}
              aria-label={`Frasco ${jarIndex + 1}: ${jar.length} de ${config.capacity} fichas${
                topMeta ? `, arriba ${topMeta.name}` : ', vacío'
              }${selected === jarIndex ? ', seleccionado' : ''}`}
              aria-pressed={selected === jarIndex}
            >
              <span className="frasco-glass">
                {jar.map((color, layerIndex) => {
                  const meta = FRUITS[color % FRUITS.length];
                  const isTop = layerIndex === jar.length - 1;
                  return (
                    <span
                      key={layerIndex}
                      className={`frasco-layer ${isTop ? 'is-top' : ''} ${
                        selected === jarIndex && isTop ? 'is-lifted' : ''
                      }`}
                      style={{ ['--fruit' as string]: meta.color } as CSSProperties}
                    >
                      <span aria-hidden="true">{meta.emoji}</span>
                    </span>
                  );
                })}
              </span>
              <span className="frasco-foot">Frasco {jarIndex + 1}</span>
            </button>
          );
        })}
      </div>

      <div className="frascos-actions">
        <button
          type="button"
          className="btn btn--secondary"
          onClick={handleUndo}
          disabled={history.length === 0 || endedRef.current}
        >
          <Undo2 size={16} aria-hidden="true" /> Deshacer
        </button>
        <span className="frascos-hint">
          Tocá el frasco de origen y después el destino. Cada movimiento mueve solo la ficha de
          arriba. Si te equivocás, tocá Deshacer.
        </span>
      </div>
    </div>
  );
}

const frascosOrdenados: GameDefinition<FrascosConfig> = {
  id: 'frascos-ordenados',
  title: 'Frascos Ordenados',
  tagline: 'Pasá fichas de frasco en frasco hasta que cada color quede solo.',
  description:
    'Un puzzle de ordenar y clasificar: cada frasco mezcla frutas de colores y solo podés mover la ficha de arriba a otro frasco con lugar. Reacomodá las pilas, usá los frascos vacíos como espacio extra y dejá cada frasco lleno de un único color antes de agotar los movimientos.',
  category: 'estrategia',
  icon: TestTubes,
  accent: '#7ef0c1',
  howTo: [
    'Tocá un frasco con fichas para elegir la ficha de arriba.',
    'Tocá otro frasco con al menos un lugar libre: la ficha se muda ahí. No importa el color, podés mezclar para después separar.',
    'Dejá todos los frascos llenos de un solo color (los vacíos no cuentan) antes de quedarte sin movimientos.',
  ],
  controls: ['Tocar frasco origen y destino', 'Deshacer y reiniciar', 'Ratón o pantalla táctil'],
  tip: 'Usá los frascos vacíos para destapar colores y completá primero los frascos que ya tienen varias fichas iguales: cada frasco listo libera espacio mental y visual.',
  levels: LEVELS,
  Component: FrascosGame,
};

export default frascosOrdenados;
