import { useEffect, useRef } from 'react';
import { QuizOptions } from '../../components/quiz/QuizUI';
import { QuizDisplay, RevealStage } from '../maraton-sinapsis/views';
import type { DuelRound } from './logic';

export type DuelRoundPhase = 'reveal' | 'answering' | 'waiting' | 'result';

interface DuelQuestionProps {
  round: DuelRound;
  phase: DuelRoundPhase;
  /** Opción elegida por este jugador (null si todavía no respondió o se agotó el tiempo). */
  selected: number | null;
  onSelect: (index: number) => void;
  onRevealDone: () => void;
}

/**
 * Pregunta del duelo: reutiliza los tableros y pantallas del Maratón, pero las opciones
 * se responden en simultáneo. La corrección recién se muestra cuando ambos respondieron.
 */
export function DuelQuestion({
  round,
  phase,
  selected,
  onSelect,
  onRevealDone,
}: DuelQuestionProps) {
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (phase !== 'answering') return;
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const numeric = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
      const letter =
        event.key.length === 1 ? 'abcd'.indexOf(event.key.toLowerCase()) : -1;
      const index = numeric >= 0 ? numeric : letter;
      if (index >= 0 && index < round.options.length) {
        event.preventDefault();
        onSelectRef.current(index);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, round.options.length]);

  if (round.reveal && phase === 'reveal') {
    return (
      <div className="duel-question duel-question--reveal">
        <RevealStage reveal={round.reveal} onDone={onRevealDone} />
      </div>
    );
  }

  const correct = phase === 'result';
  const picked = phase === 'answering' || phase === 'waiting';

  return (
    <div className={`duel-question ${correct ? 'is-result' : ''}`}>
      {round.display.type !== 'none' && <QuizDisplay display={round.display} />}

      {correct ? (
        <QuizOptions
          options={round.options}
          selected={selected ?? -1}
          answer={round.answer}
          onSelect={() => {}}
          columns={round.optionColumns}
          size={round.optionSize}
          variant={round.optionVariant === 'duel' ? 'duel' : 'default'}
          label={`Respuestas de la ronda ${round.id}`}
        />
      ) : (
        <div
          className={`option-grid option-grid--cols-${round.optionColumns} option-grid--${round.optionSize} ${
            round.optionVariant === 'duel' ? 'option-grid--duel' : ''
          }`}
          role="group"
          aria-label="Opciones de respuesta"
        >
          {round.options.map((option, index) => {
            const isPicked = selected === index;
            const dimmed = picked && selected !== null && !isPicked;
            return (
              <button
                key={`${index}-${option}`}
                type="button"
                className={`option-btn duel-option ${isPicked ? 'is-picked' : ''} ${
                  dimmed ? 'is-dimmed' : ''
                }`}
                disabled={phase !== 'answering'}
                onClick={() => onSelect(index)}
                aria-label={`Opción ${index + 1}: ${option}`}
                aria-pressed={isPicked}
              >
                <kbd className="option-btn__key" aria-hidden="true">
                  {index + 1}
                </kbd>
                <span className="option-btn__value">{option}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
