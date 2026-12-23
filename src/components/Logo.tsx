import { useId } from 'react';
import { Link } from 'react-router-dom';

export function LogoMark({ size = 38 }: { size?: number }) {
  const gradientId = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="Sinapsis"
      className="brand-mark"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d4ff6a" />
          <stop offset="0.55" stopColor="#7df0c4" />
          <stop offset="1" stopColor="#5cd6ff" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="28" fill={`url(#${gradientId})`} />
      <path
        d="M67 30c-7-8-20-7-25 1-4 7 0 13 8 16 10 4 16 8 12 15-5 9-19 8-27 1"
        fill="none"
        stroke="#080b12"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle cx="72" cy="72" r="5" fill="#080b12" />
    </svg>
  );
}

export function Logo({ withTagline = true }: { withTagline?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="Sinapsis, ir al inicio">
      <LogoMark />
      <span className="brand__text">
        <strong>Sinapsis</strong>
        {withTagline && <span>arcade mental</span>}
      </span>
    </Link>
  );
}
