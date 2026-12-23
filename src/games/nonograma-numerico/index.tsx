import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Check, Clock, Frame } from 'lucide-react';
import type { GameDefinition, GameProps, LevelDefinition } from '../../types/game';
import { formatClock } from '../../lib/format';
import { sfx } from '../../lib/audio';
import {
  checkBoard,
  displayClues,
  getNonogramData,
  scoreNonogram,
  type NonogramConfig,
} from './logic';

const LEVELS: LevelDefinition<NonogramConfig>[] = [
  {
    id: 1,
    name: 'La cruz',
    difficulty: 'Fácil',
    summary: 'Nonograma 5×5 con una cruz simétrica. Pistas cortas para aprender a leer filas y columnas.',
    config: {
      size: 5,
      pattern: ['00100', '01110', '11111', '01110', '00100'],
      parTimeMs: 45_000,
    },
    targets: [480, 650, 790],
  },
  {
    id: 2,
    name: 'Corazón pequeño',
    difficulty: 'Fácil',
    summary: 'Un corazón de 5×5 con pistas algo más largas. 40 segundos de referencia.',
    config: {
      size: 5,
      pattern: ['01010', '11111', '11111', '01110', '00100'],
      parTimeMs: 40_000,
    },
    targets: [480, 660, 800],
  },
  {
    id: 3,
    name: 'Casita',
    difficulty: 'Medio',
    summary: 'Nonograma 6×6 con tejado y paredes. Las pistas de dos números empiezan a encadenarse.',
    config: {
      size: 6,
      pattern: ['001100', '011110', '111111', '011110', '011110', '011110'],
      parTimeMs: 90_000,
    },
    targets: [480, 660, 800],
  },
  {
    id: 4,
    name: 'Árbol de invierno',
    difficulty: 'Medio',
    summary: 'Un árbol simétrico en 6×6. 75 segundos de referencia para conseguir las tres estrellas.',
    config: {
      size: 6,
      pattern: ['001100', '011110', '111111', '001100', '011110', '001100'],
      parTimeMs: 75_000,
    },
    targets: [480, 670, 810],
  },
  {
    id: 5,
    name: 'Marco cuadrado',
    difficulty: 'Medio',
    summary: 'Salta al 8×8 con un marco doble simétrico. 150 segundos de referencia.',
    config: {
      size: 8,
      pattern: [
        '01000010',
        '01000010',
        '10000001',
        '01111110',
        '01111110',
        '10000001',
        '01000010',
        '01000010',
      ],
      parTimeMs: 150_000,
    },
    targets: [490, 680, 820],
  },
  {
    id: 6,
    name: 'Mariposa geométrica',
    difficulty: 'Difícil',
    summary: '8×8 con simetría cuádruple y pistas más variadas. 130 segundos de referencia.',
    config: {
      size: 8,
      pattern: [
        '01000010',
        '10111101',
        '11000011',
        '01000010',
        '01000010',
        '11000011',
        '10111101',
        '01000010',
      ],
      parTimeMs: 130_000,
    },
    targets: [490, 690, 830],
  },
  {
    id: 7,
    name: 'Tótem 10×10',
    difficulty: 'Difícil',
    summary: 'El tablero crece a 10×10 con un tótem simétrico de 36 casillas. Cuatro minutos de referencia.',
    config: {
      size: 10,
      pattern: [
        '0001001000',
        '0101001010',
        '0001111000',
        '0001111000',
        '0101001010',
        '0101001010',
        '0001111000',
        '0001111000',
        '0101001010',
        '0001001000',
      ],
      parTimeMs: 240_000,
    },
    targets: [500, 700, 830],
  },
  {
    id: 8,
    name: 'Corona',
    difficulty: 'Experto',
    summary: '10×10 con 44 casillas rellenas y pistas largas. 3 minutos y medio de referencia.',
    config: {
      size: 10,
      pattern: [
        '0001001000',
        '0111001110',
        '0001111000',
        '0111111110',
        '0010000100',
        '0010000100',
        '0111111110',
        '0001111000',
        '0111001110',
        '0001001000',
      ],
      parTimeMs: 210_000,
    },
    targets: [500, 710, 840],
  },
  {
    id: 9,
    name: 'Simetría total',
    difficulty: 'Experto',
    summary: '10×10 muy denso y con pistas de hasta cuatro tramos. 190 segundos de referencia.',
    config: {
      size: 10,
      pattern: [
        '0111111110',
        '0010000100',
        '0010110100',
        '0100110010',
        '1101111011',
        '1101111011',
        '0100110010',
        '0010110100',
        '0010000100',
        '0111111110',
      ],
      parTimeMs: 190_000,
    },
    targets: [500, 720, 850],
  },
  {
    id: 10,
    name: 'Mosaico maestro',
    difficulty: 'Maestro',
    summary: 'El nonograma más exigente: 10×10 con 52 casillas y solo 170 segundos de referencia.',
    config: {
      size: 10,
      pattern: [
        '0110000110',
        '1111001111',
        '0000110000',
        '1110110111',
        '0010110100',
        '0010110100',
        '1110110111',
        '0000110000',
        '1111001111',
        '0110000110',
      ],
      parTimeMs: 170_000,
    },
    targets: [500, 720, 850],
  },
];

const HELP_TEXT =
  'Cada número indica cuántas casillas seguidas hay que rellenar en esa fila o columna, en ese orden y con al menos una casilla vacía entre grupos. Toca una casilla para alternar: vacío → relleno → X.';

interface Notice {
  text: string;
  tone: 'neutral' | 'bad' | 'good';
}

const DEFAULT_NOTICE: Notice = { text: HELP_TEXT, tone: 'neutral' };

function NonogramaGame({ level, api }: GameProps<NonogramConfig>) {
  const config = level.config;
  const data = useMemo(() => getNonogramData(config), [config]);
  const { size } = config;
  const total = size * size;

  const [cells, setCells] = useState<number[]>(() => new Array<number>(total).fill(0));
  const cellsRef = useRef(cells);
  cellsRef.current = cells;

  const [mistakes, setMistakes] = useState(0);
  const mistakesRef = useRef(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<Notice>(DEFAULT_NOTICE);

  const endedRef = useRef(false);
  const startedAtRef = useRef<number>(performance.now());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    startedAtRef.current = performance.now();
    const id = window.setInterval(() => {
      if (endedRef.current) return;
      setElapsedMs(performance.now() - startedAtRef.current);
    }, 100);
    timerRef.current = id;
    return () => {
      window.clearInterval(id);
      timerRef.current = null;
    };
  }, []);

  const check = useMemo(() => checkBoard(cells, size, data.clues), [cells, size, data.clues]);
  const decided = cells.reduce((count, value) => (value !== 0 ? count + 1 : count), 0);

  const finishWin = (finalCells: number[]) => {
    if (endedRef.current) return;
    endedRef.current = true;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = Math.max(1, performance.now() - startedAtRef.current);
    const mistakeCount = mistakesRef.current;
    const score = scoreNonogram({
      elapsedMs: elapsed,
      parTimeMs: config.parTimeMs,
      mistakes: mistakeCount,
    });
    const filled = finalCells.reduce((count, value) => (value === 1 ? count + 1 : count), 0);
    const correct = Math.max(1, filled);
    api.finish({
      score,
      accuracy: (correct / (correct + mistakeCount)) * 100,
      correct,
      total: correct + mistakeCount,
      durationMs: elapsed,
      details: [
        { label: 'Tiempo', value: formatClock(elapsed) },
        { label: 'Errores', value: `${mistakeCount}` },
        { label: 'Casillas rellenas', value: `${filled}` },
      ],
    });
  };

  const cycleCell = (index: number) => {
    if (endedRef.current) return;
    const previous = cellsRef.current;
    const next = [...previous];
    next[index] = (next[index] + 1) % 3;
    cellsRef.current = next;
    setCells(next);
    if (showErrors) setShowErrors(false);

    const result = checkBoard(next, size, data.clues);
    if (result.solved) {
      sfx.play('match');
      finishWin(next);
      return;
    }

    if (result.allDecided) {
      // No se penaliza al instante: pudo ser un paso intermedio del ciclo (relleno → X).
      setNotice({
        text: 'Todas las casillas están decididas. Pulsa «Comprobar» para revisar las pistas.',
        tone: 'neutral',
      });
    } else if (showErrors) {
      setNotice(DEFAULT_NOTICE);
    }
    sfx.play(next[index] === 1 ? 'select' : 'click');
  };

  const handleCheck = () => {
    if (endedRef.current) return;
    const current = cellsRef.current;
    const result = checkBoard(current, size, data.clues);
    if (!result.allDecided) {
      setNotice({ text: 'Aún quedan casillas sin decidir (vacías).', tone: 'neutral' });
      return;
    }
    if (result.solved) {
      sfx.play('match');
      finishWin(current);
      return;
    }
    mistakesRef.current += 1;
    setMistakes(mistakesRef.current);
    setShowErrors(true);
    setNotice({
      text: 'Algunas pistas no se cumplen. Revisa las filas y columnas marcadas en rojo y ajusta las casillas.',
      tone: 'bad',
    });
    sfx.play('wrong');
  };

  const selectedColorState = (state: number) =>
    state === 0 ? 'vacía' : state === 1 ? 'rellena' : 'marcada con X';

  return (
    <div className="play-area nono-game">
      <div className="quiz-hud">
        <div className="quiz-hud__stats">
          <div className="hud-chip">
            <Clock size={15} aria-hidden="true" />
            <span className="hud-chip__label">Tiempo</span>
            <strong>{formatClock(elapsedMs)}</strong>
          </div>
          <div className={`hud-chip ${mistakes > 0 ? 'is-low' : ''}`}>
            <span className="hud-chip__label">Errores</span>
            <strong>{mistakes}</strong>
          </div>
          <div className="hud-chip">
            <span className="hud-chip__label">Progreso</span>
            <strong>
              {decided}
              <span className="hud-chip__muted">/{total}</span>
            </strong>
          </div>
        </div>
        <div
          className="timer-bar"
          role="progressbar"
          aria-label="Casillas decididas"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={decided}
        >
          <div className="timer-bar__fill" style={{ width: `${(decided / total) * 100}%` }} />
        </div>
      </div>

      <div className="nono-center">
        <div
          className={`nono-board-wrap nono-board-wrap--size-${size}`}
          style={{ ['--n' as string]: size } as CSSProperties}
        >
          <div className="nono-corner" aria-hidden="true" />
          <div className="nono-col-clues" aria-hidden="true">
            {data.clues.cols.map((clue, col) => (
              <div
                key={col}
                className={`nono-clue nono-clue--col ${
                  showErrors && !check.colOk[col] ? 'is-bad' : ''
                }`}
              >
                {displayClues(clue).map((value, index) => (
                  <span key={index}>{value}</span>
                ))}
              </div>
            ))}
          </div>
          <div className="nono-row-clues" aria-hidden="true">
            {data.clues.rows.map((clue, row) => (
              <div
                key={row}
                className={`nono-clue nono-clue--row ${
                  showErrors && !check.rowOk[row] ? 'is-bad' : ''
                }`}
              >
                {displayClues(clue).map((value, index) => (
                  <span key={index}>{value}</span>
                ))}
              </div>
            ))}
          </div>
          <div
            className="nono-grid"
            role="group"
            aria-label={`Nonograma de ${size} por ${size}`}
          >
            {cells.map((state, index) => {
              const row = Math.floor(index / size);
              const col = index % size;
              const rowBad = showErrors && !check.rowOk[row];
              const colBad = showErrors && !check.colOk[col];
              return (
                <button
                  key={index}
                  type="button"
                  className={`nono-cell ${state === 1 ? 'is-filled' : ''} ${
                    state === 2 ? 'is-crossed' : ''
                  } ${rowBad || colBad ? 'is-bad' : ''}`}
                  onClick={() => cycleCell(index)}
                  aria-label={`Fila ${row + 1}, columna ${col + 1}: ${selectedColorState(state)}`}
                >
                  {state === 2 ? '×' : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="nono-actions">
        <button
          type="button"
          className={`btn nono-check ${
            check.allDecided && !showErrors ? 'btn--primary' : 'btn--ghost'
          }`}
          onClick={handleCheck}
          disabled={!check.allDecided || showErrors}
        >
          <Check size={17} aria-hidden="true" /> Comprobar
        </button>
      </div>

      <p className={`nono-help ${notice.tone === 'bad' ? 'is-bad' : ''}`} aria-live="polite">
        {notice.text}
      </p>
    </div>
  );
}

const nonogramaNumerico: GameDefinition<NonogramConfig> = {
  id: 'nonograma-numerico',
  title: 'Nonograma Numérico',
  tagline: 'Lee las pistas numéricas y descubre el dibujo oculto.',
  description:
    'Un puzzle de lógica con pistas numéricas: cada número indica cuántas casillas seguidas hay que rellenar en su fila o columna. Diez niveles únicos, de 5×5 a 10×10, con patrones simétricos y solución única garantizada.',
  category: 'numeros',
  icon: Frame,
  accent: '#c4a1ff',
  howTo: [
    'Cada número de una fila o columna indica un grupo de casillas rellenas consecutivas, en ese orden. Entre dos grupos debe haber al menos una casilla vacía o marcada con X.',
    'Toca una casilla para alternar entre vacío, relleno y X. Marca con X las casillas que sepas que están vacías para no confundirte.',
    'Cuando todas las casillas estén decididas, pulsa «Comprobar». Si alguna pista no se cumple, se marcan en rojo las filas y columnas afectadas y suma un error.',
  ],
  controls: ['Toca las casillas para alternar'],
  tip: 'Empieza por las filas o columnas con pistas más largas o con un único grupo: suelen dejar casillas vacías o rellenas obligatorias. Los ceros indican líneas completamente vacías.',
  levels: LEVELS,
  Component: NonogramaGame,
};

export default nonogramaNumerico;
