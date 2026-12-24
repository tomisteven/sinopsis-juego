import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Star } from 'lucide-react';
import type { AnyGameDefinition } from '../types/game';
import { getCategory } from '../data/categories';
import { getGameStats } from '../store/selectors';
import type { AppState } from '../store/types';
import { formatNumber } from '../lib/format';

export function GameCard({
  game,
  state,
  index = 0,
}: {
  game: AnyGameDefinition;
  state: AppState;
  index?: number;
}) {
  const category = getCategory(game.category);
  const stats = getGameStats(state, game);
  const progress = state.progress[game.id] ?? {};
  const Icon = game.icon;

  return (
    <Link
      to={`/juego/${game.id}`}
      className="game-card"
      style={{ '--accent': game.accent, '--i': index } as CSSProperties}
      aria-label={`${game.title}: ${game.tagline} (${stats.totalLevels} niveles)`}
    >
      <div className="game-card__glow" aria-hidden="true" />
      <div className="game-card__top">
        <span className="game-card__icon" aria-hidden="true">
          <Icon size={27} strokeWidth={2.1} />
        </span>
        <div className="game-card__tags">
          <span className="category-tag" style={{ '--cat': category.color } as CSSProperties}>
            {category.name}
          </span>
          <span className="game-card__levels-count">{stats.totalLevels} niveles</span>
        </div>
      </div>

      <div className="game-card__body">
        <h3>{game.title}</h3>
        <p>{game.description}</p>
      </div>

      <div className="game-card__meta">
        <span className="game-card__stars">
          <Star size={15} aria-hidden="true" />
          <strong>{stats.stars}</strong>
          <span>/ {stats.maxStars} estrellas</span>
        </span>
        <span className="game-card__best">
          {stats.bestScore > 0 ? `${formatNumber(stats.bestScore)} pts` : 'Sin estrenar'}
        </span>
      </div>

      <div className="game-card__footer">
        <div
          className="game-card__pips"
          aria-label={`${stats.levelsPlayed} de ${stats.totalLevels} niveles jugados`}
        >
          {game.levels.map((level) => {
            const levelProgress = progress[level.id];
            return (
              <span
                key={level.id}
                className={`level-pip ${levelProgress ? 'is-played' : ''} ${
                  levelProgress?.stars === 3 ? 'is-master' : ''
                }`}
                title={`Nivel ${level.id}: ${
                  levelProgress ? `${levelProgress.stars} de 3 estrellas` : 'sin jugar'
                }`}
              />
            );
          })}
        </div>
        <span className="game-card__cta">
          {stats.plays > 0 ? 'Continuar' : 'Jugar'}
          <span className="game-card__arrow" aria-hidden="true">
            <ArrowUpRight size={17} />
          </span>
        </span>
      </div>
    </Link>
  );
}
