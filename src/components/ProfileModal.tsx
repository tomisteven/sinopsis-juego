import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X } from 'lucide-react';
import {
  getAppState,
  resetProgress,
  updateProfile,
  useAppState,
} from '../store/store';
import { playerLevelFromXp } from '../lib/scoring';
import { sfx } from '../lib/audio';

const AVATARS = [
  '🧠', '🦊', '🐼', '🚀', '🧙', '🐙',
  '🦉', '🤖', '🐯', '👾', '🐸', '🦄',
];

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function ProfileModal({ open, onClose }: ProfileModalProps) {
  const state = useAppState();
  const [name, setName] = useState(state.profile.name);
  const [avatar, setAvatar] = useState(state.profile.avatar);
  const [confirmReset, setConfirmReset] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const current = getAppState();
    setName(current.profile.name);
    setAvatar(current.profile.avatar);
    setConfirmReset(false);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 40);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      // Trampa de foco: Tab y Mayús+Tab recorren solo los controles del diálogo.
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const level = playerLevelFromXp(state.profile.xp);
  const trimmedName = name.trim() || 'Jugador';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    updateProfile({ name, avatar });
    sfx.play('start');
    onClose();
  };

  const handleReset = () => {
    resetProgress();
    onClose();
  };

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
      >
        <header className="modal-header">
          <div>
            <span className="eyebrow">Tu perfil</span>
            <h2 id="profile-modal-title">Personaliza tu jugador</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar perfil">
            <X size={20} />
          </button>
        </header>

        <div className="profile-preview">
          <span className="profile-preview__avatar" aria-hidden="true">
            {avatar}
          </span>
          <div>
            <strong>{trimmedName}</strong>
            <span>
              Nivel {level.level} · {level.title} · {state.profile.xp} XP
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="profile-form">
          <label className="field">
            <span className="field__label">Nombre de jugador</span>
            <div className="field__input-wrap">
              <input
                ref={inputRef}
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 18))}
                maxLength={18}
                placeholder="Jugador"
                autoComplete="nickname"
                aria-describedby="profile-name-hint"
              />
              <span className="field__counter" id="profile-name-hint">
                {name.length}/18
              </span>
            </div>
            <span className="field__hint">Así aparecerás en todos los rankings de este dispositivo.</span>
          </label>

          <fieldset className="avatar-picker">
            <legend>Avatar</legend>
            <div className="avatar-grid">
              {AVATARS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`avatar-option ${avatar === emoji ? 'is-selected' : ''}`}
                  onClick={() => {
                    setAvatar(emoji);
                    sfx.play('select');
                  }}
                  aria-pressed={avatar === emoji}
                  aria-label={`Avatar ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="modal-actions">
            <button type="button" className="btn btn--ghost" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary">
              Guardar cambios
            </button>
          </div>
        </form>

        <div className="profile-danger">
          <div className="profile-danger__text">
            <strong>Reiniciar progreso</strong>
            <span>Borra tus récords, estrellas y XP de este dispositivo. No se puede deshacer.</span>
          </div>
          {confirmReset ? (
            <div className="profile-danger__confirm">
              <button type="button" className="btn btn--danger btn--sm" onClick={handleReset}>
                Sí, borrar todo
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirmReset(false)}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn--danger-ghost btn--sm"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={15} aria-hidden="true" /> Reiniciar
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
