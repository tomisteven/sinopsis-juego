import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Crown,
  Info,
  Play,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { GAMES, getGameById } from '../games/registry';
import { getCategory } from '../data/categories';
import { useAppState } from '../store/store';
import {
  getGameStats,
  getGlobalLeaderboard,
  getGlobalStats,
  getLeaderboard,
} from '../store/selectors';
import type { LeaderboardEntry } from '../store/types';
import { formatNumber } from '../lib/format';
import { levelLabel } from '../games/levelHelpers';
import { playerLevelFromXp } from '../lib/scoring';
import { LeaderboardList } from '../components/LeaderboardList';
import { StarRating } from '../components/StarRating';

type LevelFilter = number | 'all';

export function RankingsPage() {
  const state = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGame = searchParams.get('juego');
  const [selectedGameId, setSelectedGameId] = useState<string>(() =>
    GAMES.some((game) => game.id === initialGame) ? (initialGame as string) : 'all',
  );
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const filtersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const gameId = searchParams.get('juego');
    if (gameId && GAMES.some((game) => game.id === gameId)) {
      setSelectedGameId(gameId);
      setLevelFilter('all');
    } else if (!gameId) {
      setSelectedGameId('all');
    }
  }, [searchParams]);

  // En móvil los filtros son una fila desplazable: acerca el juego activo a la vista.
  useEffect(() => {
    const activeChip = filtersRef.current?.querySelector<HTMLElement>('.game-filter.is-active');
    activeChip?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selectedGameId]);

  const selectedGame = selectedGameId === 'all' ? null : getGameById(selectedGameId) ?? null;
  const category = selectedGame ? getCategory(selectedGame.category) : null;
  const GameIcon = selectedGame?.icon;

  const entries: LeaderboardEntry[] = useMemo(() => {
    if (selectedGame) {
      return getLeaderboard(state, selectedGame, levelFilter, 10);
    }
    return getGlobalLeaderboard(state, GAMES, 10);
  }, [state, selectedGame, levelFilter]);

  const gameStats = selectedGame ? getGameStats(state, selectedGame) : null;
  const globalStats = getGlobalStats(state, GAMES);
  const levelInfo = playerLevelFromXp(state.profile.xp);
  const leader = entries[0];
  const activeLevel =
    selectedGame && levelFilter !== 'all'
      ? selectedGame.levels.find((level) => level.id === levelFilter) ?? null
      : null;

  const selectGame = (gameId: string) => {
    setSelectedGameId(gameId);
    setLevelFilter('all');
    if (gameId === 'all') setSearchParams({}, { replace: true });
    else setSearchParams({ juego: gameId }, { replace: true });
  };

  const selectLevelFromHistory = (levelId: number) => {
    setLevelFilter(levelId);
    if (typeof window !== 'undefined' && window.innerWidth < 1000) {
      window.setTimeout(() => {
        document.getElementById('rankings-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 30);
    }
  };

  return (
    <div className="page rankings-page">
      <div className="container">
        <header className="page-heading">
          <span className="eyebrow">
            <Trophy size={15} aria-hidden="true" /> Salón de la fama
          </span>
          <h1>
            Los mejores números de <span className="gradient-text">Sinapsis</span>
          </h1>
          <p>
            Cada juego tiene su propio ranking de mejores partidas, partida a partida y en conjunto.
            Consulta tu posición, estudia a tus rivales y vuelve a por el primer puesto.
          </p>
        </header>

        <div
          className="ranking-filters"
          ref={filtersRef}
          role="group"
          aria-label="Elegir juego para el ranking"
        >
          <button
            type="button"
            className={`game-filter ${selectedGameId === 'all' ? 'is-active' : ''}`}
            onClick={() => selectGame('all')}
            aria-pressed={selectedGameId === 'all'}
          >
            <span className="game-filter__icon game-filter__icon--all" aria-hidden="true">
              <Trophy size={16} />
            </span>
            Todos los juegos
          </button>
          {GAMES.map((game) => {
            const GameFilterIcon = game.icon;
            return (
              <button
                key={game.id}
                type="button"
                className={`game-filter ${selectedGameId === game.id ? 'is-active' : ''}`}
                style={{ '--accent': game.accent } as CSSProperties}
                onClick={() => selectGame(game.id)}
                aria-pressed={selectedGameId === game.id}
              >
                <span className="game-filter__icon" aria-hidden="true">
                  <GameFilterIcon size={16} />
                </span>
                {game.title}
              </button>
            );
          })}
        </div>

        <div className="rankings-layout">
          <section className="rankings-main panel" id="rankings-main">
            <header className="rankings-main__head">
              <div>
                <span className="eyebrow">
                  {selectedGame ? 'Ranking del juego' : 'Ranking global'}
                </span>
                <h2>{selectedGame ? selectedGame.title : 'Top 10 global'}</h2>
                <p>
                  {selectedGame
                    ? activeLevel
                      ? `Mejores marcas de la partida ${levelLabel(activeLevel.id)}: ${activeLevel.name}.`
                      : 'Mejores partidas de todo el juego.'
                    : 'Las diez mejores puntuaciones de todos los juegos y partidas.'}
                </p>
              </div>
              {leader && (
                <div className="leader-pill">
                  <span className="leader-pill__crown" aria-hidden="true">
                    <Crown size={15} />
                  </span>
                  <span className="leader-pill__avatar" aria-hidden="true">
                    {leader.avatar}
                  </span>
                  <div>
                    <span>Líder actual</span>
                    <strong>
                      {leader.name} · {formatNumber(leader.score)} pts
                    </strong>
                  </div>
                </div>
              )}
            </header>

            {selectedGame && (
              <div className="level-tabs" role="tablist" aria-label="Filtrar ranking por nivel">
                <button
                  type="button"
                  role="tab"
                  aria-selected={levelFilter === 'all'}
                  className={levelFilter === 'all' ? 'is-active' : ''}
                  onClick={() => setLevelFilter('all')}
                >
                  Todos
                </button>
                {selectedGame.levels.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    role="tab"
                    aria-selected={levelFilter === level.id}
                    className={levelFilter === level.id ? 'is-active' : ''}
                    onClick={() => setLevelFilter(level.id)}
                  >
                    Nv. {levelLabel(level.id)}
                  </button>
                ))}
              </div>
            )}

            {!selectedGame && (
              <p className="rankings-main__sub">
                <Sparkles size={15} aria-hidden="true" /> Top 10 entre los {GAMES.length} juegos ·{' '}
                {globalStats.totalGames}{' '}
                {globalStats.totalGames === 1
                  ? 'partida local registrada'
                  : 'partidas locales registradas'}
              </p>
            )}

            <LeaderboardList entries={entries} showGame={!selectedGame} />

            <p className="rankings-main__note">
              <Info size={14} aria-hidden="true" />
              Los rankings son locales: suman tus partidas en este dispositivo y las marcas de
              referencia CPU de cada partida. En caso de empate gana quien tenga más precisión y, después,
              quien haya tardado menos.
            </p>
          </section>

          <aside className="rankings-side">
            {selectedGame && gameStats && GameIcon && category ? (
              <section
                className="panel personal-card"
                style={{ '--accent': selectedGame.accent, '--cat': category.color } as CSSProperties}
              >
                <header className="personal-card__head">
                  <span className="personal-card__icon" aria-hidden="true">
                    <GameIcon size={25} />
                  </span>
                  <div>
                    <span className="eyebrow">Tu historial</span>
                    <h2>{selectedGame.title}</h2>
                  </div>
                </header>
                <p className="personal-card__tagline">{selectedGame.tagline}</p>

                <div className="personal-mini-stats">
                  <div>
                    <span>Récord</span>
                    <strong>
                      {gameStats.bestScore > 0 ? formatNumber(gameStats.bestScore) : '—'}
                    </strong>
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

                <div className="history-levels">
                  <span className="history-levels__title">Récord por partida</span>
                  {selectedGame.levels.map((level) => {
                    const progress = state.progress[selectedGame.id]?.[level.id];
                    const isActive = levelFilter === level.id;
                    return (
                      <button
                        key={level.id}
                        type="button"
                        className={`history-level ${isActive ? 'is-active' : ''}`}
                        onClick={() => selectLevelFromHistory(level.id)}
                      >
                        <span className="history-level__num">{levelLabel(level.id)}</span>
                        <span className="history-level__info">
                          <strong>{level.name}</strong>
                          <span>
                            {progress
                              ? `${formatNumber(progress.bestScore)} pts · ${progress.plays} ${
                                  progress.plays === 1 ? 'partida' : 'partidas'
                                }`
                              : 'Sin jugar todavía'}
                          </span>
                        </span>
                        <StarRating
                          stars={progress?.stars ?? 0}
                          size={13}
                          label={`${progress?.stars ?? 0} de 3 estrellas`}
                        />
                      </button>
                    );
                  })}
                </div>

                <Link
                  to={`/juego/${selectedGame.id}?nivel=${gameStats.bestLevelId ?? 1}`}
                  className="btn btn--primary btn--block"
                >
                  <Play size={17} fill="currentColor" aria-hidden="true" /> Jugar ahora
                </Link>
              </section>
            ) : (
              <section className="panel personal-card">
                <header className="personal-card__head">
                  <span className="profile-preview__avatar" aria-hidden="true">
                    {state.profile.avatar}
                  </span>
                  <div>
                    <span className="eyebrow">Tu resumen</span>
                    <h2>{state.profile.name}</h2>
                  </div>
                </header>
                <p className="personal-card__tagline">
                  Nivel {levelInfo.level} · {levelInfo.title}
                </p>
                <div className="personal-xp">
                  <div className="stat-card__xp">
                    <div className="xp-track" aria-hidden="true">
                      <div style={{ width: `${Math.round(levelInfo.progress * 100)}%` }} />
                    </div>
                    <span>
                      {levelInfo.currentXp}/{levelInfo.neededXp} XP para el nivel {levelInfo.level + 1}
                    </span>
                  </div>
                </div>
                <div className="personal-mini-stats">
                  <div>
                    <span>Estrellas</span>
                    <strong>
                      {globalStats.totalStars}
                      <small>/{globalStats.maxStars}</small>
                    </strong>
                  </div>
                  <div>
                    <span>Partidas 3★</span>
                    <strong>
                      {globalStats.threeStarLevels}
                      <small>/{globalStats.totalLevels}</small>
                    </strong>
                  </div>
                  <div>
                    <span>Récord</span>
                    <strong>
                      {globalStats.bestScore > 0 ? formatNumber(globalStats.bestScore) : '—'}
                    </strong>
                  </div>
                </div>
                <Link
                  to="/"
                  className="btn btn--primary btn--block"
                  onClick={() => {
                    window.setTimeout(() => {
                      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                    }, 100);
                  }}
                >
                  <Play size={17} fill="currentColor" aria-hidden="true" /> Explorar juegos
                </Link>
              </section>
            )}

            <section className="panel rules-card">
              <h3>
                <Star size={17} aria-hidden="true" /> Cómo se sube al ranking
              </h3>
              <ul>
                <li>
                  <strong>Más puntos, mejor puesto.</strong> Cada juego otorga hasta 1000 puntos según
                  aciertos, velocidad, precisión o movimientos.
                </li>
                <li>
                  <strong>Tus mejores partidas.</strong> Se guardan hasta 20 resultados por nivel en
                  este dispositivo; el top 10 es el que ves aquí.
                </li>
                <li>
                  <strong>Rivales CPU.</strong> Cada nivel incluye 5 marcas de referencia para que
                  siempre tengas un objetivo que cazar.
                </li>
              </ul>
            </section>

            <Link to="/guia" className="panel guide-link">
              <div>
                <strong>¿Primera vez por aquí?</strong>
                <span>Aprende a ganar estrellas y XP en la guía rápida.</span>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
