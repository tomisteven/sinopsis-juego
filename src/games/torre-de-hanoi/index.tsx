import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Clock, Layers, Star } from 'lucide-react';
import type { GameDefinition, GameProps } from '../../types/game';
import { formatSeconds } from '../../lib/format';
import { sfx } from '../../lib/audio';
import { LEVELS } from './levels';
import {
  createHanoiPegs,
  isHanoiSolved,
  minHanoiMoves,
  moveHanoi,
  partialHanoiScore,
  scoreHanoi,
  type HanoiConfig,
} from './logic';

const PEG_LABELS = ['Poste 1 (inicio)', 'Poste 2 (auxiliar)', 'Poste 3 (meta)'];

function HanoiGame({ level, api }: GameProps<HanoiConfig>) {
  const config = level.config;
  const minMoves = minHanoiMoves(config.disks);
  const [pegs, setPegs] = useState<number[][]>(() => createHanoiPegs(config.disks));
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(config.timeLimitMs);
  const [notice, setNotice] = useState<string | null>(null);
  const [flashPeg, setFlashPeg] = useState<{ peg: number; kind: 'ok' | 'bad' } | null>(null);

  const pegsRef = useRef(pegs);
  const movesRef = useRef(0);
  const finishedRef = useRef(false);
  const startedAtRef = useRef(performance.now());
  const deadlineRef = useRef(performance.now() + config.timeLimitMs);
  const intervalRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  const finishGame = useCallback(
    (won: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
      const now = performance.now();
      const elapsed = Math.min(config.timeLimitMs, Math.max(0, now - startedAtRef.current));
      const remainingMs = won ? Math.max(0, deadlineRef.current - now) : 0;
      const targetDisks = pegsRef.current[2].length;
      const score = won
        ? scoreHanoi({
            moves: movesRef.current,
            minMoves,
            maxMoves: config.maxMoves,
            remainingMs,
            timeLimitMs: config.timeLimitMs,
          })
        : partialHanoiScore(targetDisks, config.disks);
      apiRef.current.finish({
        score,
        accuracy: won ? 100 : Math.round((targetDisks / config.disks) * 100),
        correct: won ? 1 : 0,
        total: 1,
        durationMs: elapsed,
        details: [
          { label: 'Movimientos', value: `${movesRef.current}/${config.maxMoves}` },
          { label: 'Mínimo posible', value: `${minMoves}` },
          { label: 'Estado', value: won ? 'Torre completa' : 'Sin resolver' },
        ],
      });
    },
    [config.disks, config.maxMoves, config.timeLimitMs, minMoves],
  );
  const finishRef = useRef(finishGame);
  finishRef.current = finishGame;

  useEffect(() => {
    startedAtRef.current = performance.now();
    deadlineRef.current = startedAtRef.current + config.timeLimitMs;
    const tick = () => {
      if (finishedRef.current) return;
      const left = Math.max(0, deadlineRef.current - performance.now());
      setTimeLeftMs(left);
      if (left <= 0) finishRef.current(false);
    };
    tick();
    intervalRef.current = window.setInterval(tick, 100);
    return () => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, [config.timeLimitMs]);

  const showNotice = (text: string, peg: number, kind: 'ok' | 'bad') => {
    setNotice(text);
    setFlashPeg({ peg, kind });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setNotice(null);
    }, 2200);
    flashTimerRef.current = window.setTimeout(() => {
      flashTimerRef.current = null;
      setFlashPeg(null);
    }, 320);
  };

  const handlePeg = (peg: number) => {
    if (finishedRef.current) return;
    const currentPegs = pegsRef.current;
    if (selected === null) {
      if (currentPegs[peg].length === 0) {
        sfx.play('tick');
        showNotice('Ese poste está vacío: elegí uno que tenga discos.', peg, 'bad');
        return;
      }
      setSelected(peg);
      setNotice(null);
      sfx.play('click');
      return;
    }
    if (selected === peg) {
      setSelected(null);
      return;
    }
    const next = moveHanoi(currentPegs, selected, peg);
    if (!next) {
      sfx.play('wrong');
      showNotice('No podés poner un disco más grande sobre uno más chico.', peg, 'bad');
      return;
    }
    const nextMoves = movesRef.current + 1;
    pegsRef.current = next;
    movesRef.current = nextMoves;
    setPegs(next);
    setMoves(nextMoves);
    setSelected(null);
    setNotice(null);
    sfx.play('select');
    if (isHanoiSolved(next, config.disks)) {
      sfx.play('win');
      setFlashPeg({ peg, kind: 'ok' });
      finishRef.current(true);
      return;
    }
    if (nextMoves >= config.maxMoves) {
      showNotice('Se acabaron los movimientos disponibles.', peg, 'bad');
      finishRef.current(false);
    }
  };
  const handlePegRef = useRef(handlePeg);
  handlePegRef.current = handlePeg;

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        event.preventDefault();
        handlePegRef.current(Number(event.key) - 1);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const remainingMs = Math.max(0, deadlineRef.current - performance.now());
  const liveScore =
    remainingMs > 0
      ? scoreHanoi({
          moves,
          minMoves,
          maxMoves: config.maxMoves,
          remainingMs,
          timeLimitMs: config.timeLimitMs,
        })
      : 0;
  const timeRatio = Math.max(0, Math.min(1, timeLeftMs / config.timeLimitMs));
  const isLow = timeRatio <= 0.25;

  return (
    <div className="play-area hanoi-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip hud-chip--score">
            <span className="hud-chip__label">Puntos</span>
            <strong>{liveScore}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Movimientos</span>
            <strong>
              {moves}
              <span className="hud-chip__muted">/{config.maxMoves}</span>
            </strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Mínimo</span>
            <strong>{minMoves}</strong>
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
          aria-valuemax={config.timeLimitMs}
          aria-valuenow={Math.round(timeLeftMs)}
        >
          <div className="timer-bar__fill" style={{ width: `${timeRatio * 100}%` }} />
        </div>
      </div>

      <div className="hanoi-prompt-card">
        <span className="quiz-eyebrow">Torre de Hanoi</span>
        <p className="hanoi-prompt">
          <Layers size={20} aria-hidden="true" /> Llevá los {config.disks} discos al poste 3
        </p>
        <span className={`hanoi-notice ${notice ? 'is-bad' : ''}`} role="status" aria-live="polite">
          {notice ?? 'Tocá un poste para levantar su disco superior y otro poste para soltarlo. Un disco grande nunca va sobre uno más chico.'}
        </span>
      </div>

      <div className="hanoi-board" role="group" aria-label="Torre de Hanoi de tres postes">
        {pegs.map((peg, pegIndex) => {
          const isSelected = selected === pegIndex;
          const pegFlash = flashPeg && flashPeg.peg === pegIndex ? flashPeg : null;
          const topIndex = peg.length - 1;
          return (
            <button
              key={pegIndex}
              type="button"
              className={`hanoi-peg ${isSelected ? 'is-selected' : ''} ${
                pegFlash ? `flash-${pegFlash.kind}` : ''
              } ${pegIndex === 2 ? 'is-goal' : ''}`}
              onClick={() => handlePeg(pegIndex)}
              aria-pressed={isSelected}
              aria-label={`${PEG_LABELS[pegIndex]}: ${peg.length} ${
                peg.length === 1 ? 'disco' : 'discos'
              }${isSelected ? ', seleccionado' : ''}`}
            >
              <span className="hanoi-goal" aria-hidden="true">
                {pegIndex === 2 ? <Star size={15} fill="currentColor" /> : null}
              </span>
              <span className="hanoi-stack" aria-hidden="true">
                {peg.map((disk, diskIndex) => (
                  <span
                    key={disk}
                    className={`hanoi-disk hanoi-disk--${Math.min(disk, 8)} ${
                      isSelected && diskIndex === topIndex ? 'is-lifted' : ''
                    }`}
                    style={{ ['--w' as string]: `${Math.round(34 + (disk / config.disks) * 58)}%` } as CSSProperties}
                  >
                    {disk}
                  </span>
                ))}
              </span>
              <span className="hanoi-base" aria-hidden="true" />
              <span className="hanoi-peg-label" aria-hidden="true">
                {pegIndex === 2 ? 'Meta' : `Poste ${pegIndex + 1}`}
              </span>
            </button>
          );
        })}
      </div>
      <p className="hanoi-hint">
        <Layers size={14} aria-hidden="true" /> Tocá los postes o usá las teclas 1, 2 y 3. El disco
        levantado queda brillando arriba de su poste.
      </p>
    </div>
  );
}

const torreDeHanoi: GameDefinition<HanoiConfig> = {
  id: 'torre-de-hanoi',
  title: 'Torre de Hanoi',
  tagline: 'Mueve la torre de discos sin poner uno grande sobre uno chico.',
  description:
    'El clásico rompecabezas de tres postes: lleva todos los discos del primer poste al tercero moviendo uno por vez y sin apoyar un disco grande sobre uno más pequeño. Cada nivel suma discos, ajusta los movimientos y el tiempo.',
  category: 'logica',
  icon: Layers,
  accent: '#5eead4',
  howTo: [
    'Toca el poste que tiene el disco que querés mover: el disco de arriba queda seleccionado.',
    'Toca el poste de destino para soltarlo. Solo vale si el disco es más chico que el que está arriba.',
    'Lleva todos los discos al tercer poste antes de agotar los movimientos o el tiempo.',
  ],
  controls: ['Toca poste origen y destino', 'Teclas 1, 2 y 3'],
  tip: 'Para mover n discos al poste 3 primero llevá n−1 discos al poste 2, mové el disco más grande al 3 y después pasá los n−1 al 3.',
  levels: LEVELS,
  Component: HanoiGame,
};

export default torreDeHanoi;
