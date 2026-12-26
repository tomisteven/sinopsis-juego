import type { CSSProperties } from 'react';
import {
  Brain,
  CaseSensitive,
  Gauge,
  Grid2x2,
  Grid3x3,
  Hand,
  Hash,
  Hourglass,
  ListChecks,
  Search,
  Shuffle,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  DUEL_DIFFICULTIES,
  DUEL_DIFFICULTY_META,
  DUEL_MODES,
  DUEL_MODE_META,
  SOPA_TIMINGS,
  SOPA_TIMING_META,
  describeDuelSetup,
  duelRoundCount,
  type DuelDifficulty,
  type DuelMode,
  type SopaTiming,
} from './logic';

const MODE_ICONS: Record<DuelMode, LucideIcon> = {
  mixto: Shuffle,
  rapido: Zap,
  preguntados: Brain,
  sopa: Search,
  crucigrama: Grid3x3,
  rps: Hand,
  reflejo: Gauge,
  simon: Grid2x2,
  anagrama: CaseSensitive,
  tabla: Hash,
};

const SOPA_TIMING_ICONS: Record<SopaTiming, LucideIcon> = {
  palabra: ListChecks,
  completa: Hourglass,
};

interface DuelSetupPickerProps {
  mode: DuelMode;
  difficulty: DuelDifficulty;
  sopaTiming: SopaTiming;
  onChange: (mode: DuelMode, difficulty: DuelDifficulty, sopaTiming: SopaTiming) => void;
}

/**
 * Selector de juego, dificultad y modalidad de sopa del Duelo. El anfitrión lo usa en el menú y
 * en la sala de espera; el invitado solo ve la selección que llega desde el anfitrión.
 */
export function DuelSetupPicker({
  mode,
  difficulty,
  sopaTiming,
  onChange,
}: DuelSetupPickerProps) {
  const diffMeta = DUEL_DIFFICULTY_META[difficulty];
  const modeMeta = DUEL_MODE_META[mode];
  const rounds = duelRoundCount(mode, difficulty, sopaTiming);

  return (
    <div className="duel-setup">
      <div className="duel-setup__block">
        <div className="duel-setup__head">
          <span className="duel-setup__label" id="duel-game-label">
            Elegí el juego
          </span>
          <span className="duel-setup__meta">
            {rounds} {rounds === 1 ? 'ronda' : 'rondas'} · {diffMeta.label}
          </span>
        </div>
        <div className="duel-game-grid" role="radiogroup" aria-labelledby="duel-game-label">
          {DUEL_MODES.map((id) => {
            const meta = DUEL_MODE_META[id];
            const Icon = MODE_ICONS[id];
            const active = id === mode;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`duel-game-option ${active ? 'is-active' : ''}`}
                style={{ '--option-accent': meta.accent } as CSSProperties}
                onClick={() => onChange(id, difficulty, sopaTiming)}
              >
                <span className="duel-game-option__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="duel-game-option__text">
                  <strong>{meta.name}</strong>
                  <small>{meta.tagline}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {mode === 'sopa' && (
        <div className="duel-setup__block duel-setup__block--timing">
          <div className="duel-setup__head">
            <span className="duel-setup__label" id="duel-sopa-timing-label">
              Tiempo de resolución
            </span>
            <span className="duel-setup__meta">{SOPA_TIMING_META[sopaTiming].description}</span>
          </div>
          <div
            className="duel-sopa-timing-grid"
            role="radiogroup"
            aria-labelledby="duel-sopa-timing-label"
          >
            {SOPA_TIMINGS.map((id) => {
              const meta = SOPA_TIMING_META[id];
              const Icon = SOPA_TIMING_ICONS[id];
              const active = id === sopaTiming;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`duel-sopa-timing ${active ? 'is-active' : ''}`}
                  style={{ '--option-accent': id === 'palabra' ? '#5cd6ff' : '#ffb23f' } as CSSProperties}
                  onClick={() => onChange(mode, difficulty, id)}
                >
                  <span className="duel-sopa-timing__icon" aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="duel-sopa-timing__text">
                    <strong>{meta.label}</strong>
                    <small>{meta.tagline}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="duel-setup__block">
        <div className="duel-setup__head">
          <span className="duel-setup__label" id="duel-difficulty-label">
            Dificultad
          </span>
          <span className="duel-setup__meta">{diffMeta.description}</span>
        </div>
        <div
          className="duel-difficulty-grid"
          role="radiogroup"
          aria-labelledby="duel-difficulty-label"
        >
          {DUEL_DIFFICULTIES.map((id) => {
            const meta = DUEL_DIFFICULTY_META[id];
            const active = id === difficulty;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`duel-difficulty ${active ? 'is-active' : ''}`}
                style={{ '--option-accent': meta.accent } as CSSProperties}
                onClick={() => onChange(mode, id, sopaTiming)}
              >
                <span className="duel-difficulty__bars" aria-hidden="true">
                  {[1, 2, 3, 4].map((step) => (
                    <i key={step} className={step <= meta.level ? 'is-on' : ''} />
                  ))}
                </span>
                <span className="duel-difficulty__text">
                  <strong>{meta.label}</strong>
                  <small>{meta.tagline}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="duel-setup__summary">
        <strong>
          {modeMeta.name} · {diffMeta.label}
          {mode === 'sopa' ? ` · ${SOPA_TIMING_META[sopaTiming].label}` : ''}:
        </strong>{' '}
        {describeDuelSetup(mode, difficulty, sopaTiming)}
      </p>
    </div>
  );
}
