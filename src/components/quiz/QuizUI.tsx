import { Check, Clock, X } from 'lucide-react';
import { formatSeconds, formatNumber } from '../../lib/format';

interface QuizHudProps {
  index: number;
  total: number;
  score: number;
  timeLeftMs: number;
  timeLimitMs: number;
}

export function QuizHud({ index, total, score, timeLeftMs, timeLimitMs }: QuizHudProps) {
  const ratio = timeLimitMs > 0 ? Math.max(0, Math.min(1, timeLeftMs / timeLimitMs)) : 0;
  const isLow = ratio <= 0.25;

  return (
    <div className="quiz-hud">
      <div className="quiz-hud__stats">
        <div className="hud-chip">
          <span className="hud-chip__label">Pregunta</span>
          <strong>
            {index + 1}
            <span className="hud-chip__muted">/{total}</span>
          </strong>
        </div>
        <div className="hud-chip hud-chip--score">
          <span className="hud-chip__label">Puntos</span>
          <strong>{formatNumber(score)}</strong>
        </div>
        <div className={`hud-chip hud-chip--time ${isLow ? 'is-low' : ''}`}>
          <Clock size={15} aria-hidden="true" />
          <strong>{formatSeconds(timeLeftMs)}</strong>
        </div>
      </div>
      <div
        className={`timer-bar ${isLow ? 'is-low' : ''}`}
        role="progressbar"
        aria-label="Tiempo restante"
        aria-valuemin={0}
        aria-valuemax={Math.round(timeLimitMs)}
        aria-valuenow={Math.round(timeLeftMs)}
      >
        <div className="timer-bar__fill" style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  );
}

interface QuizOptionsProps {
  options: string[];
  selected: number | null;
  answer: number;
  onSelect: (index: number) => void;
  columns?: 2 | 3 | 4;
  size?: 'md' | 'lg';
  label?: string;
  variant?: 'default' | 'duel';
}

export function QuizOptions({
  options,
  selected,
  answer,
  onSelect,
  columns = 2,
  size = 'md',
  label = 'Opciones de respuesta',
  variant = 'default',
}: QuizOptionsProps) {
  const locked = selected !== null;

  return (
    <div
      className={`option-grid option-grid--cols-${columns} option-grid--${size} ${
        variant === 'duel' ? 'option-grid--duel' : ''
      }`}
      role="group"
      aria-label={label}
    >
      {options.map((option, index) => {
        const isAnswer = index === answer;
        const isSelected = index === selected;
        const stateClass = locked
          ? isAnswer
            ? 'is-correct'
            : isSelected
              ? 'is-wrong'
              : 'is-dimmed'
          : '';

        return (
          <button
            key={`${index}-${option}`}
            type="button"
            className={`option-btn ${stateClass}`}
            disabled={locked}
            onClick={() => onSelect(index)}
            aria-label={`Opción ${index + 1}: ${option}`}
          >
            <kbd className="option-btn__key" aria-hidden="true">
              {index + 1}
            </kbd>
            <span className="option-btn__value">{option}</span>
            {locked && isAnswer && (
              <span className="option-btn__mark" aria-hidden="true">
                <Check size={18} strokeWidth={3} />
              </span>
            )}
            {locked && isSelected && !isAnswer && (
              <span className="option-btn__mark" aria-hidden="true">
                <X size={18} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface QuizFeedbackProps {
  selected: number | null;
  isCorrect: boolean | null;
  lastGain: number;
  correctText: string;
  idleText?: string;
}

export function QuizFeedback({
  selected,
  isCorrect,
  lastGain,
  correctText,
  idleText = 'Elige una respuesta · teclas 1–4',
}: QuizFeedbackProps) {
  return (
    <div className="quiz-feedback" aria-live="polite">
      {selected === null ? (
        <span className="quiz-feedback__idle">{idleText}</span>
      ) : isCorrect ? (
        <span className="quiz-feedback__ok">¡Correcto! +{lastGain} pts</span>
      ) : (
        <span className="quiz-feedback__bad">Casi… la respuesta era {correctText}</span>
      )}
    </div>
  );
}
