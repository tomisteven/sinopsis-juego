import { Star } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Stars } from '../types/game';

interface StarRatingProps {
  stars: Stars;
  size?: number;
  animate?: boolean;
  className?: string;
  label?: string;
}

export function StarRating({
  stars,
  size = 18,
  animate = false,
  className = '',
  label,
}: StarRatingProps) {
  return (
    <span
      className={`stars ${className}`}
      role="img"
      aria-label={label ?? `${stars} de 3 estrellas`}
    >
      {[1, 2, 3].map((position) => {
        const filled = position <= stars;
        return (
          <Star
            key={position}
            size={size}
            strokeWidth={filled ? 1.6 : 1.9}
            fill={filled ? 'currentColor' : 'none'}
            className={`star ${filled ? 'is-filled' : ''} ${animate && filled ? 'is-pop' : ''}`}
            style={
              animate && filled
                ? ({ animationDelay: `${200 + position * 110}ms` } as CSSProperties)
                : undefined
            }
            aria-hidden="true"
          />
        );
      })}
    </span>
  );
}
