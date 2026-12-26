import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  Gamepad2,
  Info,
  Keyboard,
  Lightbulb,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import type {
  AnyGameDefinition,
  Difficulty,
  GameApi,
  GameResultInput,
  LevelDefinition,
  Stars,
} from '../types/game';
import { getGameById } from '../games/registry';
import {
  BASE_LEVEL_COUNT,
  SUBLEVELS_PER_LEVEL,
  baseLevelOf,
  levelLabel,
  sublevelOf,
} from '../games/levelHelpers';
import { getCategory } from '../data/categories';
import { useAppState, submitRun, getAppState } from '../store/store';
import { getGameStats, getLeaderboard, getRunRank } from '../store/selectors';
import type { RunSummary } from '../store/logic';
import { formatDuration, formatNumber, formatPercent } from '../lib/format';
import { playerLevelFromXp } from '../lib/scoring';
import { sfx } from '../lib/audio';
import { LeaderboardList } from '../components/LeaderboardList';
import { StarRating } from '../components/StarRating';

type Phase = 'idle' | 'playing' | 'finished';
type LeaderboardScope = 'level' | 'all';

interface Outcome {
  summary: RunSummary;
  rank: { rank: number; total: number } | null;
}

const DIFFICULTY_TONE: Record<Difficulty, string> = {
  Fácil: 'easy',
  Medio: 'medium',
  Difícil: 'hard',
  Experto: 'expert',
  Maestro: 'master',
};

function difficultyTone(difficulty: Difficulty): string {
  return DIFFICULTY_TONE[difficulty] ?? 'medium';
}

export function GamePageRoute() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const game = getGameById(slug);
  const nivelParam = searchParams.get('nivel') ?? '';
  const nivel = Number(nivelParam);
  const initialLevelId =
    game && Number.isInteger(nivel) && game.levels.some((level) => level.id === nivel) ? nivel : 1;

  if (!game) {
    return (
      <div className="page">
        <div className="container not-found">
          <span className="not-found__emoji" aria-hidden="true">
            🧩
          </span>
          <h1>Este juego no existe (todavía)</h1>
          <p>Puede que el enlace esté mal escrito o que el juego haya cambiado de nombre.</p>
          <Link to="/" className="btn btn--primary">
            <ArrowLeft size={18} /> Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <GamePage
      key={`${game.id}:${initialLevelId}`}
      game={game}
      initialLevelId={initialLevelId}
    />
  );
}

interface GamePageProps {
  game: AnyGameDefinition;
  initialLevelId: number;
}

function GamePage({ game, initialLevelId }: GamePageProps) {
  const state = useAppState();
  const category = getCategory(game.category);
  const Icon = game.icon;

  const [selectedLevelId, setSelectedLevelId] = useState<number>(() => {
    return game.levels.some((level) => level.id === initialLevelId)
      ? initialLevelId
      : game.levels[0].id;
  });
  const selectedLevel: LevelDefinition<unknown> =
    game.levels.find((level) => level.id === selectedLevelId) ?? game.levels[0];

  const [phase, setPhase] = useState<Phase>('idle');
  const [runId, setRunId] = useState<string>('run-inicial');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [scope, setScope] = useState<LeaderboardScope>('level');
  const [highlightRunId, setHighlightRunId] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const stageRef = useRef<HTMLElement | null>(null);
  const fullscreenRef = useRef(false);
  fullscreenRef.current = fullscreen;
  const finishedGuardRef = useRef(true);
  const finishHandlerRef = useRef<(result: GameResultInput) => void>(() => {});

  // Pantalla completa para todos los juegos: Fullscreen API cuando está disponible y,
  // como respaldo (iOS/iPadOS o navegadores que la bloquean), una capa fija a viewport completo.
  const exitFullscreen = useCallback(async () => {
    setFullscreen(false);
    const stage = stageRef.current;
    try {
      if (stage && document.fullscreenElement === stage && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      /* el respaldo CSS ya se desactivó */
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const stage = stageRef.current;
    if (!stage) return;
    if (fullscreen) {
      await exitFullscreen();
      return;
    }
    setFullscreen(true);
    sfx.play('click');
    try {
      if (typeof stage.requestFullscreen === 'function' && !document.fullscreenElement) {
        await stage.requestFullscreen();
      }
    } catch {
      /* queda la pantalla completa por CSS */
    }
  }, [exitFullscreen, fullscreen]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const stage = stageRef.current;
      if (document.fullscreenElement && stage && document.fullscreenElement === stage) {
        setFullscreen(true);
      } else if (!document.fullscreenElement) {
        setFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Al salir de pantalla completa, si el stage quedó fuera de la vista (p. ej. en móvil
  // tras el respaldo CSS o la restauración del navegador), lo devolvemos a la vista.
  const ensureStageInView = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || stage.classList.contains('is-fullscreen')) return;
    const rect = stage.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }, []);
  const wasFullscreenRef = useRef(false);
  useEffect(() => {
    const wasFullscreen = wasFullscreenRef.current;
    wasFullscreenRef.current = fullscreen;
    if (!wasFullscreen || fullscreen) return;
    const frame = window.requestAnimationFrame(ensureStageInView);
    // Segundo intento tras la restauración asíncrona del scroll al salir de fullscreen nativo.
    const timer = window.setTimeout(ensureStageInView, 160);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [fullscreen, ensureStageInView]);

  useEffect(() => {
    if (!fullscreen) return;
    document.body.classList.add('no-scroll');
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && document.fullscreenElement === null) {
        setFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('no-scroll');
      window.removeEventListener('keydown', handleKey);
    };
  }, [fullscreen]);

  useEffect(() => {
    const stage = stageRef.current;
    return () => {
      document.body.classList.remove('no-scroll');
      try {
        if (stage && document.fullscreenElement === stage && document.exitFullscreen) {
          void document.exitFullscreen();
        }
      } catch {
        /* ignorar */
      }
    };
  }, []);

  // `api` mantiene identidad estable durante toda la partida: los juegos pueden
  // usarla en efectos sin reiniciar temporizadores cuando cambia el resto de la página.
  const api = useMemo<GameApi>(
    () => ({
      finish: (result) => finishHandlerRef.current(result),
    }),
    [],
  );

  finishHandlerRef.current = (result) => {
    if (finishedGuardRef.current) return;
    finishedGuardRef.current = true;
    const summary = submitRun(game.id, selectedLevel, result);
    const rank = getRunRank(getAppState(), game, selectedLevel.id, summary.run.id);
    setOutcome({ summary, rank });
    setHighlightRunId(summary.run.id);
    setPhase('finished');
  };

  const beginRun = useCallback(
    (levelId: number) => {
      setSelectedLevelId(levelId);
      finishedGuardRef.current = false;
      setOutcome(null);
      setHighlightRunId(null);
      setRunId(`run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      setPhase('playing');
      sfx.play('start');
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          // En pantalla completa el stage ya ocupa todo el viewport: no hay que desplazar la página.
          if (fullscreenRef.current) return;
          const stage = document.getElementById('game-stage');
          if (!stage) return;
          // En móvil siempre; en escritorio/tablet horizontal solo si el briefing dejó la
          // cabecera del juego por encima de la pantalla.
          if (window.innerWidth < 960 || stage.getBoundingClientRect().top < 0) {
            stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 40);
      }
    },
    [],
  );

  const handleSelectLevel = (levelId: number) => {
    if (phase === 'playing' || levelId === selectedLevel.id) return;
    setSelectedLevelId(levelId);
    setPhase('idle');
    setOutcome(null);
    setHighlightRunId(null);
    finishedGuardRef.current = true;
    sfx.play('click');
  };

  const handleRestart = () => {
    if (phase === 'playing') beginRun(selectedLevel.id);
  };

  const handleExit = () => {
    finishedGuardRef.current = true;
    setPhase('idle');
    setOutcome(null);
    setHighlightRunId(null);
    if (fullscreen) void exitFullscreen();
  };

  const nextLevel = game.levels.find((level) => level.id === selectedLevel.id + 1) ?? null;
  const currentLevelProgress = state.progress[game.id]?.[selectedLevel.id] ?? null;
  const gameStats = getGameStats(state, game);
  const entries = getLeaderboard(
    state,
    game,
    scope === 'level' ? selectedLevel.id : 'all',
    10,
  );

  const GameComponent = game.Component;

  return (
    <div className="page game-page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Migas de pan">
          <Link to="/" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" /> Todos los juegos
          </Link>
          <span aria-hidden="true">/</span>
          <span>{category.name}</span>
          <span aria-hidden="true">/</span>
          <span className="breadcrumb__current">{game.title}</span>
        </nav>

        <header
          className="game-hero"
          style={{ '--accent': game.accent, '--cat': category.color } as CSSProperties}
        >
          <div className="game-hero__glow" aria-hidden="true" />
          <div className="game-hero__main">
            <span className="game-hero__icon" aria-hidden="true">
              <Icon size={36} strokeWidth={2} />
            </span>
            <div>
              <div className="game-hero__kicker">
                <span className="category-tag" style={{ '--cat': category.color } as CSSProperties}>
                  {category.name}
                </span>
                <span className="game-hero__count">
                  {BASE_LEVEL_COUNT} niveles · {game.levels.length} partidas ·{' '}
                  {game.levels.length * 3} estrellas
                </span>
              </div>
              <h1>{game.title}</h1>
              <p>{game.tagline}</p>
            </div>
          </div>
          <div className="game-hero__stats">
            <div>
              <span>Mejor marca</span>
              <strong>{gameStats.bestScore > 0 ? formatNumber(gameStats.bestScore) : '—'}</strong>
            </div>
            <div>
              <span>Estrellas</span>
              <strong>
                {gameStats.stars}
                <small>/{gameStats.maxStars}</small>
              </strong>
            </div>
            <div>
              <span>Partidas</span>
              <strong>{gameStats.plays}</strong>
            </div>
          </div>
        </header>

        <div
          className="game-layout"
          style={{ '--accent': game.accent, '--cat': category.color } as CSSProperties}
        >
          <main
            ref={stageRef}
            className={`game-stage ${fullscreen ? 'is-fullscreen' : ''}`}
            id="game-stage"
            style={{ '--accent': game.accent, '--cat': category.color } as CSSProperties}
          >
            {phase === 'playing' ? (
              <>
                <div className="stage-toolbar">
                  <div className="stage-toolbar__level">
                    <span className="stage-toolbar__badge">Nv. {levelLabel(selectedLevel.id)}</span>
                    <span>{selectedLevel.name}</span>
                  </div>
                  <div className="stage-toolbar__actions">
                    <button
                      type="button"
                      className="toolbar-btn"
                      onClick={() => void toggleFullscreen()}
                      aria-pressed={fullscreen}
                      aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                    >
                      {fullscreen ? (
                        <Minimize2 size={14} aria-hidden="true" />
                      ) : (
                        <Maximize2 size={14} aria-hidden="true" />
                      )}
                      <span className="toolbar-btn__label">
                        {fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                      </span>
                    </button>
                    <button type="button" className="toolbar-btn" onClick={handleRestart}>
                      <RotateCcw size={14} aria-hidden="true" /> Reiniciar
                    </button>
                    <button type="button" className="toolbar-btn" onClick={handleExit}>
                      <X size={15} aria-hidden="true" /> Salir
                    </button>
                  </div>
                </div>
                <GameComponent key={runId} level={selectedLevel} api={api} />
              </>
            ) : phase === 'finished' && outcome ? (
              <ResultsPanel
                game={game}
                level={selectedLevel}
                outcome={outcome}
                nextLevel={nextLevel}
                fullscreen={fullscreen}
                onToggleFullscreen={() => void toggleFullscreen()}
                onRetry={() => beginRun(selectedLevel.id)}
                onNext={() => nextLevel && beginRun(nextLevel.id)}
              />
            ) : (
              <BriefingPanel
                game={game}
                level={selectedLevel}
                levelBest={currentLevelProgress}
                fullscreen={fullscreen}
                onToggleFullscreen={() => void toggleFullscreen()}
                onStart={() => beginRun(selectedLevel.id)}
              />
            )}
          </main>

          <aside className="game-sidebar">
            <section className="side-card">
              <header className="side-card__header">
                <div>
                  <span className="eyebrow">Niveles</span>
                  <h2>Elige tu reto</h2>
                </div>
                <span className="side-card__count">
                  {gameStats.levelsPlayed}/{game.levels.length}
                </span>
              </header>

              <div className="level-list">
                {Array.from({ length: BASE_LEVEL_COUNT }, (_, groupIndex) => {
                  const groupLevels = game.levels.slice(
                    groupIndex * SUBLEVELS_PER_LEVEL,
                    (groupIndex + 1) * SUBLEVELS_PER_LEVEL,
                  );
                  if (groupLevels.length === 0) return null;
                  const baseNumber = groupIndex + 1;
                  return (
                    <div key={baseNumber} className="level-group">
                      <div className="level-group__head">
                        <span>Nivel {baseNumber}</span>
                        <small>
                          {groupLevels.length} partidas · {groupLevels[0].difficulty}
                        </small>
                      </div>
                      {groupLevels.map((level) => {
                        const progress = state.progress[game.id]?.[level.id];
                        const active = level.id === selectedLevel.id;
                        const stars: Stars = progress?.stars ?? 0;
                        return (
                          <button
                            key={level.id}
                            type="button"
                            className={`level-item ${active ? 'is-active' : ''}`}
                            onClick={() => handleSelectLevel(level.id)}
                            disabled={phase === 'playing'}
                            aria-current={active ? 'true' : undefined}
                            title={`Nivel ${baseNumber} · Partida ${sublevelOf(level.id)} de ${SUBLEVELS_PER_LEVEL}`}
                          >
                            <span className="level-item__num">{levelLabel(level.id)}</span>
                            <span className="level-item__info">
                              <span className="level-item__name">{level.name}</span>
                              <span className="level-item__meta">
                                <span className={`difficulty difficulty--${difficultyTone(level.difficulty)}`}>
                                  {level.difficulty}
                                </span>
                                <span className="level-item__best">
                                  {progress ? `${formatNumber(progress.bestScore)} pts` : 'Sin jugar'}
                                </span>
                              </span>
                            </span>
                            <StarRating
                              stars={stars}
                              size={14}
                              label={`Nivel ${levelLabel(level.id)}: ${stars} de 3 estrellas`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
              {phase === 'playing' && (
                <p className="side-note side-note--center">
                  Termina o sal de la partida para cambiar de nivel.
                </p>
              )}
            </section>

            <section className="side-card">
              <header className="side-card__header">
                <div>
                  <span className="eyebrow">Ranking</span>
                  <h2>Mejores partidas</h2>
                </div>
                <Trophy size={20} className="side-card__trophy" aria-hidden="true" />
              </header>

              <div className="segmented" role="tablist" aria-label="Filtrar ranking por nivel">
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === 'level'}
                  className={scope === 'level' ? 'is-active' : ''}
                  onClick={() => setScope('level')}
                >
                  Nivel {levelLabel(selectedLevel.id)}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === 'all'}
                  className={scope === 'all' ? 'is-active' : ''}
                  onClick={() => setScope('all')}
                >
                  Todos
                </button>
              </div>

              <LeaderboardList entries={entries} highlightRunId={highlightRunId} dense />
              <p className="side-note">
                Top 10 por nivel. Compites contra tus marcas locales y 5 rivales CPU de referencia.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

interface BriefingPanelProps {
  game: AnyGameDefinition;
  level: LevelDefinition<unknown>;
  levelBest: { bestScore: number; stars: Stars } | null;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onStart: () => void;
}

function BriefingPanel({
  game,
  level,
  levelBest,
  fullscreen,
  onToggleFullscreen,
  onStart,
}: BriefingPanelProps) {
  return (
    <div className="briefing">
      <div className="briefing__head">
        <div>
          <span className="eyebrow">
            Nivel {baseLevelOf(level.id)} · Partida {sublevelOf(level.id)} de {SUBLEVELS_PER_LEVEL} ·{' '}
            {level.difficulty}
          </span>
          <h2>{level.name}</h2>
          <p>{level.summary}</p>
        </div>
        <div className="briefing__badge">
          <span>Meta 3★</span>
          <strong>{formatNumber(level.targets[2])} pts</strong>
        </div>
      </div>

      <div className="briefing__targets" aria-label="Umbrales de estrellas">
        {level.targets.map((target, index) => (
          <div key={index} className={`target-pill target-pill--${index + 1}`}>
            <span className="target-pill__stars">
              {Array.from({ length: index + 1 }, (_, starIndex) => (
                <Star key={starIndex} size={13} fill="currentColor" strokeWidth={1.5} aria-hidden="true" />
              ))}
            </span>
            <span>{index + 1} {index === 0 ? 'estrella' : 'estrellas'}</span>
            <strong>{formatNumber(target)}+</strong>
          </div>
        ))}
      </div>

      <div className="briefing__grid">
        <section className="briefing__block">
          <h3>
            <Info size={17} aria-hidden="true" /> Cómo se juega
          </h3>
          <ol className="briefing__steps">
            {game.howTo.map((step, index) => (
              <li key={index}>
                <span>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="briefing__side">
          <section className="briefing__block">
            <h3>
              <Gamepad2 size={17} aria-hidden="true" /> Controles
            </h3>
            <div className="control-chips">
              {(game.controls ?? ['Ratón o pantalla táctil']).map((control) => (
                <span className="chip" key={control}>
                  <Keyboard size={14} aria-hidden="true" /> {control}
                </span>
              ))}
            </div>
          </section>
          {game.tip && (
            <section className="briefing__block briefing__tip">
              <h3>
                <Lightbulb size={17} aria-hidden="true" /> Consejo de experto
              </h3>
              <p>{game.tip}</p>
            </section>
          )}
        </div>
      </div>

      {levelBest && (
        <div className="briefing__best">
          <span>Tu mejor marca en este nivel</span>
          <strong>{formatNumber(levelBest.bestScore)} pts</strong>
          <StarRating stars={levelBest.stars} size={15} label={`${levelBest.stars} de 3 estrellas`} />
        </div>
      )}

      <div className="briefing__actions">
        <button type="button" className="btn btn--primary btn--lg" onClick={onStart}>
          <Play size={19} fill="currentColor" aria-hidden="true" />
          Comenzar nivel {level.id}
        </button>
        <button type="button" className="btn btn--ghost btn--lg" onClick={onToggleFullscreen}>
          {fullscreen ? (
            <Minimize2 size={18} aria-hidden="true" />
          ) : (
            <Maximize2 size={18} aria-hidden="true" />
          )}
          {fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
        </button>
        <span className="briefing__hint">
          Nivel {levelLabel(level.id)} · {game.levels.length * 3} estrellas en juego
        </span>
      </div>
    </div>
  );
}

interface ResultsPanelProps {
  game: AnyGameDefinition;
  level: LevelDefinition<unknown>;
  outcome: Outcome;
  nextLevel: LevelDefinition<unknown> | null;
  fullscreen: boolean;
  onToggleFullscreen: () => void;
  onRetry: () => void;
  onNext: () => void;
}

function ResultsPanel({
  game,
  level,
  outcome,
  nextLevel,
  fullscreen,
  onToggleFullscreen,
  onRetry,
  onNext,
}: ResultsPanelProps) {
  const { summary, rank } = outcome;
  const run = summary.run;

  // En móvil el panel de resultados puede quedar por debajo del pliegue: llévalo a la vista.
  useEffect(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 960) return;
    const timer = window.setTimeout(() => {
      document.getElementById('game-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, []);
  const levelInfo = playerLevelFromXp(getAppState().profile.xp);
  const metrics =
    run.details && run.details.length > 0
      ? run.details
      : [
          { label: 'Aciertos', value: `${run.correct}/${run.total}` },
          { label: 'Precisión', value: formatPercent(run.accuracy) },
          { label: 'Tiempo', value: formatDuration(run.durationMs) },
        ];

  const heading =
    summary.stars > 0 ? '¡Nivel superado!' : run.score > 0 ? 'Buen intento' : 'A por la revancha';
  const subtitle =
    summary.stars === 3
      ? 'Puntuación de diez. ¿Te atreves a superar tu propia marca?'
      : summary.isNewBestLevel && run.score > 0
        ? 'Has batido tu mejor marca en este nivel.'
        : summary.stars > 0
          ? 'Sigue afinando la estrategia para alcanzar las tres estrellas.'
          : 'Repasa el consejo del nivel y vuelve a intentarlo: la próxima sale mejor.';

  return (
    <div className={`results ${summary.stars > 0 ? 'results--win' : ''}`}>
      <div className="results__head">
        <span className="eyebrow">
          Nivel {levelLabel(level.id)} · {level.name}
        </span>
        <h2>{heading}</h2>
        <p>{subtitle}</p>
      </div>

      <div className="results__score-row">
        <div className="results__score">
          <span>Puntuación</span>
          <div>
            <strong>{formatNumber(run.score)}</strong>
            <small>pts</small>
          </div>
        </div>
        <div className="results__stars">
          <StarRating stars={summary.stars} size={42} animate />
          <span>
            {summary.stars === 3
              ? '¡Tres estrellas!'
              : `${summary.stars} de 3 estrellas`}
          </span>
        </div>
      </div>

      {summary.isNewBestLevel && run.score > 0 && (
        <div className="new-record">
          <Sparkles size={16} aria-hidden="true" /> ¡Nuevo récord personal en este nivel!
        </div>
      )}

      <div className="results__metrics">
        {metrics.map((metric, index) => (
          <div key={`${metric.label}-${index}`} className="metric">
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
          </div>
        ))}
      </div>

      <div className="results__xp-row">
        <div className="results__xp">
          <span className="xp-pill">+{summary.xpGained} XP</span>
          {summary.leveledUp ? (
            <span className="levelup">
              ¡Subiste al nivel {summary.levelAfter}! Ahora eres {levelInfo.title}.
            </span>
          ) : (
            <span className="results__xp-note">
              Nivel {levelInfo.level} · {levelInfo.title} · {Math.round(levelInfo.progress * 100)}% para el siguiente
            </span>
          )}
        </div>
        {rank && (
          <div className="results__rank">
            <Trophy size={16} aria-hidden="true" /> Puesto <strong>#{rank.rank}</strong> de {rank.total} en el nivel {levelLabel(level.id)}
          </div>
        )}
      </div>

      <div className="results__actions">
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          <RotateCcw size={17} aria-hidden="true" /> Reintentar
        </button>
        {nextLevel ? (
          <button type="button" className="btn btn--secondary" onClick={onNext}>
            Siguiente nivel <ChevronRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <Link to="/" className="btn btn--secondary">
            Elegir otro juego <ChevronRight size={18} aria-hidden="true" />
          </Link>
        )}
        <Link to={`/rankings?juego=${game.id}`} className="btn btn--ghost">
          <Trophy size={17} aria-hidden="true" /> Ver ranking
        </Link>
        <button type="button" className="btn btn--ghost" onClick={onToggleFullscreen}>
          {fullscreen ? (
            <Minimize2 size={17} aria-hidden="true" />
          ) : (
            <Maximize2 size={17} aria-hidden="true" />
          )}
          {fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
        </button>
      </div>
    </div>
  );
}
