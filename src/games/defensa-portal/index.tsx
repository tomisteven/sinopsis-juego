import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Play, Shield } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { sfx } from '../../lib/audio';
import { formatSeconds } from '../../lib/format';
import { LEVELS } from './levels';
import {
  DEFENSA_COLS,
  DEFENSA_ROWS,
  DEFENSA_TICK_MS,
  TORRE_KINDS,
  TORRE_TYPES,
  createDefensa,
  padsForMap,
  pathForMap,
  pathPointAt,
  pathSetForMap,
  placeTower,
  scoreDefensa,
  startWave,
  tickDefensa,
  type DefensaConfig,
  type DefensaState,
  type TorreKind,
} from './logic';

function DefensaGame({ level, api }: GameProps<DefensaConfig>) {
  const config = level.config;
  const [game, setGame] = useState<DefensaState>(() => createDefensa(config));
  const [selectedTower, setSelectedTower] = useState<TorreKind>('arquero');
  const [notice, setNotice] = useState<string | null>(null);

  const gameRef = useRef(game);
  const endedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const tickIntervalRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const path = useMemo(() => pathForMap(config.map), [config.map]);
  const pathSet = useMemo(() => pathSetForMap(config.map), [config.map]);
  const pads = useMemo(() => padsForMap(config.map), [config.map]);
  const padSet = useMemo(() => new Set(pads), [pads]);

  const finishRun = (won: boolean, finalState: DefensaState, delay: number) => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (tickIntervalRef.current !== null) {
      window.clearInterval(tickIntervalRef.current);
      tickIntervalRef.current = null;
    }
    const elapsed = Math.max(0, performance.now() - startedAtRef.current);
    const score = scoreDefensa({
      won,
      lives: finalState.lives,
      maxLives: config.lives,
      kills: finalState.kills,
      totalEnemies: finalState.totalEnemies,
    });
    const clearWaves = won ? config.waves : Math.max(0, finalState.wave - 1);
    const finalize = () => {
      finishTimerRef.current = null;
      sfx.play(won ? 'win' : 'fail');
      apiRef.current.finish({
        score,
        accuracy: Math.round((finalState.kills / Math.max(1, finalState.totalEnemies)) * 100),
        correct: finalState.kills,
        total: finalState.totalEnemies,
        durationMs: elapsed,
        details: [
          { label: 'Oleadas superadas', value: `${clearWaves} / ${config.waves}` },
          { label: 'Vidas del portal', value: `${finalState.lives} / ${config.lives}` },
          { label: 'Enemigos derrotados', value: `${finalState.kills} / ${finalState.totalEnemies}` },
          { label: 'Tiempo', value: formatSeconds(elapsed) },
        ],
      });
    };
    if (delay > 0) finishTimerRef.current = window.setTimeout(finalize, delay);
    else finalize();
  };
  const finishRef = useRef(finishRun);
  finishRef.current = finishRun;

  useEffect(() => {
    startedAtRef.current = performance.now();
    tickIntervalRef.current = window.setInterval(() => {
      if (endedRef.current) return;
      const current = gameRef.current;
      if (current.phase !== 'wave') return;
      const next = tickDefensa(current, config);
      gameRef.current = next;
      setGame(next);
      if (next.phase === 'won') {
        setNotice('¡Portal defendido! Resististe todas las oleadas.');
        finishRef.current(true, next, 750);
      } else if (next.phase === 'lost') {
        setNotice('El portal cayó: los enemigos superaron tus defensas.');
        finishRef.current(false, next, 750);
      } else if (next.phase === 'prep') {
        const completedWave = next.wave - 1;
        setNotice(`¡Oleada ${completedWave} superada! Recibiste ${16 + completedWave * 4} de oro. Prepará la siguiente.`);
        sfx.play('correct');
      }
    }, DEFENSA_TICK_MS);

    return () => {
      if (tickIntervalRef.current !== null) window.clearInterval(tickIntervalRef.current);
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
    // El intervalo se mantiene estable durante toda la partida; el estado se lee por referencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePad = (padIndex: number) => {
    if (endedRef.current) return;
    const current = gameRef.current;
    if (current.phase === 'won' || current.phase === 'lost') return;
    if (current.towers.some((tower) => tower.padIndex === padIndex)) {
      setNotice('Esa casilla ya tiene una torre. Elegí otra para construir.');
      sfx.play('tick');
      return;
    }
    const meta = TORRE_TYPES[selectedTower];
    const result = placeTower(current, padIndex, selectedTower, config);
    if (!result.placed) {
      setNotice(`No te alcanza el oro: ${meta.name} cuesta ${meta.cost} y tenés ${current.gold}.`);
      sfx.play('tick');
      return;
    }
    gameRef.current = result.state;
    setGame(result.state);
    setNotice(`Colocaste ${meta.name}. ${meta.description}`);
    sfx.play('select');
  };

  const handleStartWave = () => {
    if (endedRef.current) return;
    const current = gameRef.current;
    const next = startWave(current, config);
    if (next === current) return;
    gameRef.current = next;
    setGame(next);
    setNotice(`¡Oleada ${next.wave} en camino! Tus torres disparan solas.`);
    sfx.play('go');
  };

  const towerByPad = useMemo(() => {
    const map = new Map<number, TorreKind>();
    for (const tower of game.towers) map.set(tower.padIndex, tower.kind);
    return map;
  }, [game.towers]);

  const totalCells = DEFENSA_COLS * DEFENSA_ROWS;
  const pathStart = path[0][0] * DEFENSA_COLS + path[0][1];
  const pathEnd = path[path.length - 1][0] * DEFENSA_COLS + path[path.length - 1][1];
  const progress = game.kills / Math.max(1, game.totalEnemies);
  const isOver = game.phase === 'won' || game.phase === 'lost';
  const promptText =
    game.phase === 'won'
      ? '¡Portal defendido!'
      : game.phase === 'lost'
        ? 'El portal cayó…'
        : game.phase === 'wave'
          ? `¡Oleada ${game.wave} en curso!`
          : `Prepará tus torres y lanzá la oleada ${game.wave}`;

  return (
    <div className="play-area defensa-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Oro</span>
            <strong>{game.gold}</strong>
          </div>
          <div className={`hud-chip ${game.lives <= 2 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Vidas</span>
            <strong>
              {game.lives}
              <span className="hud-chip__muted">/ {config.lives}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Oleada</span>
            <strong>
              {Math.min(game.wave, config.waves)}
              <span className="hud-chip__muted">/ {config.waves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Bajas</span>
            <strong>
              {game.kills}
              <span className="hud-chip__muted">/ {game.totalEnemies}</span>
            </strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Enemigos derrotados"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className="timer-bar__fill" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="defensa-prompt-card">
        <span className="quiz-eyebrow">
          <Shield size={14} aria-hidden="true" /> Defensa del Portal · {config.map + 1}/3
        </span>
        <p className="defensa-prompt">{promptText}</p>
        <span className={`defensa-notice ${game.phase === 'lost' ? 'is-bad' : game.phase === 'won' ? 'is-ok' : ''}`} role="status" aria-live="polite">
          {notice ??
            (game.phase === 'prep'
              ? 'Elegí una torre, tocá un círculo punteado para construirla y después lanzá la oleada.'
              : 'Tus torres atacan solas al enemigo más avanzado que esté dentro de su alcance.')}
        </span>
      </div>

      <div className="defensa-board" aria-label={`Mapa de defensa: ${config.waves} oleadas`}>
        <div
          className="defensa-grid"
          style={{ ['--cols' as string]: DEFENSA_COLS, ['--rows' as string]: DEFENSA_ROWS } as CSSProperties}
          role="group"
        >
          {Array.from({ length: totalCells }, (_, index) => {
            const row = Math.floor(index / DEFENSA_COLS) + 1;
            const col = (index % DEFENSA_COLS) + 1;
            if (pathSet.has(index)) {
              return (
                <div key={index} className="defensa-cell is-path" aria-hidden="true">
                  {index === pathStart && <span className="defensa-marker">🚪</span>}
                  {index === pathEnd && <span className="defensa-marker is-portal">🌀</span>}
                </div>
              );
            }
            if (padSet.has(index)) {
              const towerKind = towerByPad.get(index);
              if (towerKind) {
                const meta = TORRE_TYPES[towerKind];
                return (
                  <button
                    key={index}
                    type="button"
                    className="defensa-cell is-pad is-tower"
                    onClick={() => handlePad(index)}
                    disabled={endedRef.current}
                    aria-label={`Torre ${meta.name} en fila ${row}, columna ${col}`}
                    title={`${meta.name}: ${meta.description}`}
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                  </button>
                );
              }
              return (
                <button
                  key={index}
                  type="button"
                  className="defensa-cell is-pad"
                  onClick={() => handlePad(index)}
                  disabled={endedRef.current}
                  aria-label={`Casilla para construir torre en fila ${row}, columna ${col}`}
                >
                  <span aria-hidden="true">+</span>
                </button>
              );
            }
            return <div key={index} className="defensa-cell is-grass" aria-hidden="true" />;
          })}
        </div>
        <div className="defensa-enemies" aria-hidden="true">
          {game.enemies.map((enemy) => {
            const [enemyRow, enemyCol] = pathPointAt(path, enemy.progress);
            const slowed = game.tick < enemy.slowUntilTick;
            return (
              <div
                key={enemy.id}
                className={`defensa-enemy ${enemy.boss ? 'is-boss' : ''} ${slowed ? 'is-slowed' : ''}`}
                style={
                  {
                    left: `${((enemyCol + 0.5) / DEFENSA_COLS) * 100}%`,
                    top: `${((enemyRow + 0.5) / DEFENSA_ROWS) * 100}%`,
                    ['--hp' as string]: `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`,
                  } as CSSProperties
                }
              >
                <span className="defensa-enemy__face">{enemy.boss ? '👹' : '👾'}</span>
                <span className="defensa-enemy__hp">
                  <span />
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="defensa-towers" role="group" aria-label="Elegir torre para construir">
        {TORRE_KINDS.map((kind) => {
          const meta = TORRE_TYPES[kind];
          const affordable = game.gold >= meta.cost;
          return (
            <button
              key={kind}
              type="button"
              className={`defensa-tower-option ${selectedTower === kind ? 'is-selected' : ''} ${
                !affordable ? 'is-expensive' : ''
              }`}
              onClick={() => {
                setSelectedTower(kind);
                setNotice(`${meta.name}: ${meta.description}`);
                sfx.play('select');
              }}
              aria-pressed={selectedTower === kind}
            >
              <span className="defensa-tower-option__emoji" aria-hidden="true">
                {meta.emoji}
              </span>
              <span className="defensa-tower-option__text">
                <strong>{meta.name}</strong>
                <small>{meta.cost} de oro</small>
              </span>
            </button>
          );
        })}
      </div>

      <div className="defensa-actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleStartWave}
          disabled={game.phase !== 'prep' || endedRef.current}
        >
          <Play size={17} fill="currentColor" aria-hidden="true" />
          {game.phase === 'prep'
            ? `Iniciar oleada ${game.wave}`
            : game.phase === 'wave'
              ? `Oleada ${game.wave} en curso…`
              : isOver
                ? game.phase === 'won'
                  ? '¡Portal defendido!'
                  : 'Portal caído'
                : 'Iniciar oleada'}
        </button>
        <span className="defensa-hint">
          {TORRE_TYPES[selectedTower].name}: {TORRE_TYPES[selectedTower].description} · Daño{' '}
          {TORRE_TYPES[selectedTower].damage} · Alcance {TORRE_TYPES[selectedTower].range}. Para
          reiniciar la partida, usá Reiniciar en la barra superior.
        </span>
      </div>
    </div>
  );
}

const defensaPortal: GameDefinition<DefensaConfig> = {
  id: 'defensa-portal',
  title: 'Defensa del Portal',
  tagline: 'Construí torres, frená oleadas de monstruos y defendé el portal.',
  description:
    'Un juego de estrategia en tiempo real: los monstruos avanzan por un sendero hacia tu portal y vos construís arqueros, cañones y torres de hielo en las casillas alrededor. Administrá el oro, cubrí bien los recodos del camino y sobreviví a oleadas cada vez más duras.',
  category: 'estrategia',
  icon: Shield,
  accent: '#f59e0b',
  howTo: [
    'Elegí una torre (Arquero 🏹, Cañón 💥 o Hielo ❄️) y tocá una casilla con “+” para construirla. Cada torre cuesta oro y ataca sola.',
    'Cuando estés listo, tocá “Iniciar oleada”: los monstruos salen por la puerta 🚪 y caminan hasta el portal 🌀. Cada torre dispara al enemigo más avanzado dentro de su alcance.',
    'Si un monstruo llega al portal perdés una vida. Si te quedás sin vidas, el portal cae. Cada baja y cada oleada superada te dan oro para construir más torres.',
  ],
  controls: ['Tocar torre y casilla', 'Botón Iniciar oleada', 'Ratón o pantalla táctil'],
  tip: 'Los codos del camino son los mejores lugares: una torre ahí cubre dos tramos. Combiná Hielo con Cañones o Arqueros cerca de los recodos, y guardá oro para reforzar antes de las oleadas con jefe.',
  levels: LEVELS,
  Component: DefensaGame,
};

export default defensaPortal;
