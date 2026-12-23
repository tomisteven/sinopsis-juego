import { Trophy } from 'lucide-react';
import { getGameById } from '../games/registry';
import { formatDuration, formatNumber, formatPercent } from '../lib/format';
import type { LeaderboardEntry } from '../store/types';

interface LeaderboardListProps {
  entries: LeaderboardEntry[];
  showGame?: boolean;
  highlightRunId?: string | null;
  dense?: boolean;
  emptyText?: string;
}

export function LeaderboardList({
  entries,
  showGame = false,
  highlightRunId = null,
  dense = false,
  emptyText = 'Todavía no hay partidas registradas.',
}: LeaderboardListProps) {
  if (entries.length === 0) {
    return (
      <div className="lb-empty">
        <Trophy size={26} aria-hidden="true" />
        <p>{emptyText}</p>
      </div>
    );
  }

  return (
    <ol className={`lb-list ${dense ? 'lb-list--dense' : ''}`}>
      {entries.map((entry, index) => {
        const rank = index + 1;
        const game = showGame ? getGameById(entry.gameId) : undefined;
        const isHighlighted = highlightRunId === entry.id;
        const rankClass = rank <= 3 ? `lb-rank--${rank}` : 'lb-rank--other';

        return (
          <li
            key={entry.id}
            className={`lb-row ${rank <= 3 ? 'is-podium' : ''} ${
              entry.isBot ? 'is-bot' : 'is-player'
            } ${isHighlighted ? 'is-highlight' : ''}`}
          >
            <span className={`lb-rank ${rankClass}`}>{rank}</span>
            <span
              className={`lb-avatar ${entry.isBot ? 'lb-avatar--bot' : 'lb-avatar--player'}`}
              aria-hidden="true"
            >
              {entry.avatar}
            </span>
            <div className="lb-info">
              <div className="lb-name-row">
                <strong>{entry.name}</strong>
                {entry.isBot ? (
                  <span className="tag tag--bot" title="Marca de referencia del juego">
                    CPU
                  </span>
                ) : (
                  <span className="tag tag--you">TÚ</span>
                )}
                {isHighlighted && <span className="tag tag--new">NUEVA</span>}
              </div>
              <span className="lb-sub">
                {game ? `${game.title} · ` : ''}Nv. {entry.levelId} · {formatPercent(entry.accuracy)} ·{' '}
                {formatDuration(entry.durationMs)}
              </span>
            </div>
            <div className="lb-score">
              <strong>{formatNumber(entry.score)}</strong>
              <span>pts</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
