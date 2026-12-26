import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  Brain,
  BookOpenText,
  CalendarDays,
  Check,
  CircleCheck,
  Flame,
  Gamepad2,
  Sparkles,
  Star,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { GAMES, getAllLevelCount } from '../games/registry';
import { CATEGORIES, getCategory } from '../data/categories';
import type { CategoryId } from '../types/game';
import { useAppState } from '../store/store';
import { getGlobalStats } from '../store/selectors';
import { playerLevelFromXp } from '../lib/scoring';
import { formatNumber, localDayKey } from '../lib/format';
import { levelLabel } from '../games/levelHelpers';
import { getDailyChallenge } from '../lib/daily';
import { GameCard } from '../components/GameCard';

type Filter = CategoryId | 'all';

export function HomePage() {
  const state = useAppState();
  const [filter, setFilter] = useState<Filter>('all');
  const stats = getGlobalStats(state, GAMES);
  const levelInfo = playerLevelFromXp(state.profile.xp);
  const daily = useMemo(() => getDailyChallenge(new Date()), []);
  const dailyCategory = getCategory(daily.game.category);
  const DailyIcon = daily.game.icon;
  const totalLevels = getAllLevelCount();

  const todayLabel = new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
    .format(new Date())
    .replace(/\./g, '');

  const playedToday = state.runs.some(
    (run) =>
      run.gameId === daily.game.id &&
      run.levelId === daily.level.id &&
      localDayKey(new Date(run.date)) === daily.dayKey,
  );

  const counts = CATEGORIES.reduce<Record<CategoryId, number>>(
    (accumulator, category) => {
      accumulator[category.id] = GAMES.filter((game) => game.category === category.id).length;
      return accumulator;
    },
    { especial: 0, palabras: 0, matematicas: 0, numeros: 0, logica: 0, memoria: 0, destreza: 0, estrategia: 0 },
  );

  const visibleGames = filter === 'all' ? GAMES : GAMES.filter((game) => game.category === filter);

  const scrollToCatalog = () => {
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="page home-page">
      <section className="hero">
        <div className="hero__bg" aria-hidden="true">
          <span className="orb orb--one" />
          <span className="orb orb--two" />
          <span className="orb orb--three" />
          <span className="hero__grid" />
          <Sparkles className="hero__spark hero__spark--one" />
          <Star className="hero__spark hero__spark--two" />
          <Sparkles className="hero__spark hero__spark--three" />
        </div>

        <div className="container hero__inner">
          <div className="hero__copy">
            <span className="hero__pill">
              <Sparkles size={15} aria-hidden="true" />
              {GAMES.length} minijuegos · {totalLevels} niveles · sin registro
            </span>
            <h1>
              Entrena tu mente,
              <br />
              <span className="gradient-text">un nivel a la vez.</span>
            </h1>
            <p className="hero__lead">
              Matemáticas, números, lógica, memoria y reflejos en una sola arcade, más los juegos de
              estrategia para armar caramelos, ordenar frascos, conectar tuberías o defender un
              portal, el Maratón de supervivencia, el Crucigrama Criollo de cultura general y el
              Duelo 2 jugadores en vivo. Cada partida suma XP, cada nivel guarda sus estrellas y cada
              juego tiene su propio ranking de mejores marcas.
            </p>
            <div className="hero__actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={scrollToCatalog}>
                Explorar los {GAMES.length} juegos
                <ArrowDown size={18} aria-hidden="true" />
              </button>
              <Link
                to="/juego/crucigrama-criollo"
                className="btn btn--secondary btn--lg hero__feature-link"
              >
                <BookOpenText size={18} aria-hidden="true" /> Crucigrama Criollo
              </Link>
              <Link to="/rankings" className="btn btn--ghost btn--lg">
                <Trophy size={18} aria-hidden="true" /> Ver rankings
              </Link>
            </div>
            <ul className="hero__proof">
              <li>
                <Check size={15} aria-hidden="true" /> 100% gratis
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Rankings por juego
              </li>
              <li>
                <Check size={15} aria-hidden="true" /> Funciona sin conexión
              </li>
            </ul>
          </div>

          <aside
            className="daily-card"
            style={
              {
                '--accent': daily.game.accent,
                '--cat': dailyCategory.color,
              } as CSSProperties
            }
            aria-label="Reto del día"
          >
            <div className="daily-card__decor" aria-hidden="true">
              <span className="daily-card__symbol daily-card__symbol--one">+</span>
              <span className="daily-card__symbol daily-card__symbol--two">×</span>
              <span className="daily-card__symbol daily-card__symbol--three">7</span>
              <span className="daily-card__symbol daily-card__symbol--four">π</span>
              <span className="daily-card__halo" />
            </div>

            <header className="daily-card__header">
              <span className="daily-card__eyebrow">
                <CalendarDays size={15} aria-hidden="true" /> Reto del día
              </span>
              <span className="daily-card__date">{todayLabel}</span>
            </header>

            <div className="daily-card__icon" aria-hidden="true">
              <DailyIcon size={38} strokeWidth={2} />
            </div>

            <span className="category-tag" style={{ '--cat': dailyCategory.color } as CSSProperties}>
              {dailyCategory.name}
            </span>
            <h2>{daily.game.title}</h2>
            <p className="daily-card__tagline">{daily.game.tagline}</p>

            <div className="daily-card__level">
              <span className="daily-card__nv">Nv. {levelLabel(daily.level.id)}</span>
              <div>
                <strong>{daily.level.name}</strong>
                <span>
                  {daily.level.difficulty} · Meta 3★ {formatNumber(daily.level.targets[2])} pts
                </span>
              </div>
            </div>

            <Link
              to={`/juego/${daily.game.id}?nivel=${daily.level.id}`}
              className="btn btn--primary daily-card__cta"
            >
              {playedToday ? 'Repetir el reto' : 'Aceptar el reto'}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>

            <footer className="daily-card__footer">
              {playedToday ? (
                <span className="daily-card__done">
                  <CircleCheck size={15} aria-hidden="true" /> Completado hoy
                </span>
              ) : (
                <span>Un reto distinto cada día</span>
              )}
              <span className="daily-card__xp">Suma XP y estrellas</span>
            </footer>
          </aside>
        </div>
      </section>

      <section className="container stats-strip" aria-label="Tu progreso">
        <article className="stat-card stat-card--level">
          <div className="stat-card__icon" aria-hidden="true">
            <Brain size={20} />
          </div>
          <div className="stat-card__body">
            <span className="stat-card__label">Tu nivel</span>
            <strong>
              {levelInfo.level} · {levelInfo.title}
            </strong>
            <div className="stat-card__xp">
              <div className="xp-track" aria-hidden="true">
                <div style={{ width: `${Math.round(levelInfo.progress * 100)}%` }} />
              </div>
              <span>
                {levelInfo.currentXp}/{levelInfo.neededXp} XP
              </span>
            </div>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-card__icon" aria-hidden="true">
            <Gamepad2 size={20} />
          </div>
          <div className="stat-card__body">
            <span className="stat-card__label">Partidas jugadas</span>
            <strong>{formatNumber(stats.totalGames)}</strong>
            <span className="stat-card__sub">
              {stats.totalGames > 0
                ? `Precisión media ${stats.accuracy}%`
                : 'Tu primera partida te espera'}
            </span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-card__icon" aria-hidden="true">
            <Star size={20} />
          </div>
          <div className="stat-card__body">
            <span className="stat-card__label">Niveles dominados</span>
            <strong>
              {stats.threeStarLevels}
              <small>/{stats.totalLevels}</small>
            </strong>
            <span className="stat-card__sub">
              {stats.totalStars} de {stats.maxStars} estrellas conseguidas
            </span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-card__icon" aria-hidden="true">
            <TrendingUp size={20} />
          </div>
          <div className="stat-card__body">
            <span className="stat-card__label">Mejor puntuación</span>
            <strong>{stats.bestScore > 0 ? formatNumber(stats.bestScore) : '—'}</strong>
            <span className="stat-card__sub">
              {stats.playedLevels > 0
                ? `${stats.playedLevels} de ${stats.totalLevels} niveles probados`
                : 'Aún no hay marcas registradas'}
            </span>
          </div>
        </article>
      </section>

      <section className="container duel-banner" aria-labelledby="duelo-title">
        <div className="duel-banner__copy">
          <span className="eyebrow">
            <Swords size={14} aria-hidden="true" /> Nuevo · Duelo 2 jugadores
          </span>
          <h2 id="duelo-title">
            Duelo Sinapsis: <span>dos pantallas, una rivalidad</span>
          </h2>
          <p>
            Cada uno juega desde su celular, iPad o computadora. Creá una sala, pasá el código de 4
            letras y conectá los dos dispositivos: elegí entre 10 juegos (Mixto, Mente rápida,
            Preguntados, Sopa de letras, Crucigrama, Piedra, Papel o Tijera, Reflejo Verde, Simón
            Duelo, Palabras Revueltas y Tabla Veloz), con 4 niveles de dificultad y puntos extra por
            rapidez.
          </p>
          <div className="duel-banner__tags">
            <span>2 dispositivos en vivo</span>
            <span>10 juegos · 4 dificultades</span>
            <span>Misma Wi-Fi o a distancia</span>
          </div>
        </div>
        <div className="duel-banner__actions">
          <Link to="/duelo" className="btn btn--primary btn--lg">
            <Swords size={18} aria-hidden="true" /> Crear duelo
          </Link>
          <Link to="/duelo?unirse=1" className="btn btn--ghost">
            Unirme con código
          </Link>
        </div>
      </section>

      <section className="container marathon-banner" aria-labelledby="maraton-title">
        <div className="marathon-banner__glow" aria-hidden="true" />
        <div className="marathon-banner__copy">
          <span className="eyebrow">
            <Flame size={14} aria-hidden="true" /> Supervivencia · 30 niveles × 10 partidas
          </span>
          <h2 id="maraton-title">
            Maratón Sinapsis: <span>hasta que te confundas</span>
          </h2>
          <p>
            Los 17 juegos en una sola racha. Cada acierto suma puntos según la dificultad y la
            velocidad, la dificultad sube cada 4 retos y el primer fallo termina la partida.
            Treinta niveles con 10 partidas cada uno (300 en total), revelaciones, tableros y
            reflejos con ranking propio.
          </p>
          <div className="marathon-banner__tags">
            <span>17 juegos en rotación</span>
            <span>Un fallo y se acaba</span>
            <span>300 partidas · ranking propio</span>
          </div>
        </div>
        <div className="marathon-banner__actions">
          <Link to="/juego/maraton-sinapsis" className="btn btn--primary btn--lg">
            <Flame size={18} aria-hidden="true" /> Empezar maratón
          </Link>
          <Link to="/juego/maraton-sinapsis?nivel=30" className="btn btn--ghost">
            Nivel Maestro
          </Link>
        </div>
      </section>

      <section className="container catalog" id="catalogo">
        <header className="section-head">
          <div>
            <span className="eyebrow">Catálogo</span>
            <h2>Elige tu próximo reto</h2>
          </div>
          <p>
            {GAMES.length} juegos, {CATEGORIES.length} habilidades y {totalLevels} niveles. Todos
            guardan tus estrellas y su propio top 10 de mejores partidas, incluido el Maratón.
          </p>
        </header>

        <div className="catalog__filters" role="group" aria-label="Filtrar juegos por categoría">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'is-active' : ''}`}
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
          >
            Todos <span>{GAMES.length}</span>
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`filter-pill filter-pill--cat ${filter === category.id ? 'is-active' : ''}`}
              style={{ '--cat': category.color } as CSSProperties}
              onClick={() => setFilter(category.id)}
              aria-pressed={filter === category.id}
            >
              <i className="filter-pill__dot" aria-hidden="true" />
              {category.name} <span>{counts[category.id]}</span>
            </button>
          ))}
        </div>

        <p className="catalog__result" aria-live="polite">
          {filter === 'all' ? (
            <>
              Mostrando <strong>{visibleGames.length}</strong> juegos con {totalLevels} niveles en
              total.
            </>
          ) : (
            <>
              <strong>
                {visibleGames.length} {visibleGames.length === 1 ? 'juego' : 'juegos'}
              </strong>{' '}
              de {getCategory(filter).name.toLowerCase()}: {getCategory(filter).description}
            </>
          )}
        </p>

        <div className="game-grid">
          {visibleGames.map((game, index) => (
            <GameCard key={game.id} game={game} state={state} index={index} />
          ))}
        </div>
      </section>

      <section className="container home-banner">
        <div className="home-banner__inner">
          <span className="home-banner__icon" aria-hidden="true">
            <Trophy size={30} />
          </span>
          <div className="home-banner__copy">
            <span className="eyebrow">Salón de la fama</span>
            <h2>¿Puedes con lo más alto?</h2>
            <p>
              Cada juego guarda sus diez mejores partidas. Mira quién manda, cuánto falta para el
              siguiente puesto y vuelve a por tu marca.
            </p>
          </div>
          <Link to="/rankings" className="btn btn--secondary btn--lg">
            Ver todos los rankings <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
