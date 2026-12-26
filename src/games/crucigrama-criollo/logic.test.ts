import { describe, expect, it } from 'vitest';
import type { Difficulty } from '../../types/game';
import { CRUCI_LEVELS } from './levels';
import {
  ERROR_PENALTY,
  HINT_PENALTY,
  activeEntryFor,
  buildBoard,
  countEmptyCells,
  countFilledCells,
  createInitialLetters,
  firstEditableInEntry,
  firstEmptyInEntry,
  isEditableCell,
  isPuzzleFilled,
  isPuzzleSolved,
  moveInDirection,
  nextEmptyInEntry,
  nextEntryWithEmpty,
  normalizeLetter,
  pickHintCell,
  preferredCellInEntry,
  previousEditableInEntry,
  scoreCruci,
  wrongCells,
} from './logic';

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

const EXPECTED_DIFFICULTIES: Difficulty[] = [
  ...Array.from({ length: 60 }, () => 'Fácil' as const),
  ...Array.from({ length: 60 }, () => 'Medio' as const),
  ...Array.from({ length: 60 }, () => 'Difícil' as const),
  ...Array.from({ length: 60 }, () => 'Experto' as const),
  ...Array.from({ length: 60 }, () => 'Maestro' as const),
];

const GIVEN_RANGES: Record<Difficulty, [number, number]> = {
  Fácil: [0.35, 0.46],
  Medio: [0.26, 0.36],
  Difícil: [0.19, 0.27],
  Experto: [0.13, 0.2],
  Maestro: [0.1, 0.16],
};

describe('crucigrama criollo · datos de los 30 niveles y 300 partidas', () => {
  it('tiene 300 partidas consecutivas (30 niveles × 10) con dificultad creciente y metas válidas', () => {
    expect(CRUCI_LEVELS).toHaveLength(300);
    CRUCI_LEVELS.forEach((level, index) => {
      expect(level.id).toBe(index + 1);
      expect(level.name.length).toBeGreaterThan(3);
      expect(level.summary.length).toBeGreaterThan(20);
      expect(level.difficulty).toBe(EXPECTED_DIFFICULTIES[index]);
      const [one, two, three] = level.targets;
      expect(one).toBeGreaterThan(0);
      expect(two).toBeGreaterThan(one);
      expect(three).toBeGreaterThan(two);
      expect(three).toBeLessThanOrEqual(1000);
      expect(level.config.parTimeMs).toBeGreaterThanOrEqual(180_000);
    });
    const byDifficulty = (['Fácil', 'Medio', 'Difícil', 'Experto', 'Maestro'] as Difficulty[]).map(
      (difficulty) => CRUCI_LEVELS.filter((level) => level.difficulty === difficulty).length,
    );
    expect(byDifficulty).toEqual([60, 60, 60, 60, 60]);
  });

  it('todos los crucigramas son consistentes, conexos, con pistas propias y sin repetir palabras', () => {
    const usedAnswers = new Map<string, number>();
    // Muestra profunda: primera, sexta y última partida de cada nivel (60 crucigramas de 300).
    const deepSample = CRUCI_LEVELS.filter(
      (_, index) => index % 10 === 0 || index % 10 === 5 || index % 10 === 9,
    );

    for (const level of deepSample) {
      // La primera partida de cada nivel es el crucigrama base; las otras 9 son variantes con menos pistas.
      const isBaseGame = (level.id - 1) % 10 === 0;
      const { rows, entries, givens } = level.config;
      const cols = rows[0].length;
      expect(rows.length, `filas ${level.name}`).toBeGreaterThanOrEqual(6);
      expect(cols, `columnas ${level.name}`).toBeGreaterThanOrEqual(6);
      expect(Math.max(rows.length, cols), `tamaño ${level.name}`).toBeLessThanOrEqual(12);
      for (const row of rows) {
        expect(row, `fila regular ${level.name}`).toHaveLength(cols);
        expect(row, `caracteres ${level.name}`).toMatch(/^[A-ZÑ#]+$/);
      }

      const local = new Set<string>();
      for (const entry of entries) {
        expect(entry.answer, `${level.name}: respuesta`).toMatch(/^[A-ZÑ]{4,12}$/);
        expect(local.has(entry.answer), `${level.name}: ${entry.answer} repetida`).toBe(false);
        local.add(entry.answer);
        if (isBaseGame) {
          expect(
            usedAnswers.has(entry.answer),
            `${entry.answer} ya apareció en el nivel ${usedAnswers.get(entry.answer)}`,
          ).toBe(false);
          usedAnswers.set(entry.answer, level.id);
        }

        expect(entry.clue.length, `${level.name}: pista de ${entry.answer}`).toBeGreaterThan(15);
        const clueText = normalizeText(entry.clue);
        const answerText = normalizeText(entry.answer);
        expect(
          clueText.includes(answerText),
          `la pista de ${entry.answer} contiene la respuesta («${entry.clue}»)`,
        ).toBe(false);

        for (let i = 0; i < entry.answer.length; i += 1) {
          const row = entry.row + (entry.dir === 'down' ? i : 0);
          const col = entry.col + (entry.dir === 'across' ? i : 0);
          expect(row, `${entry.answer} dentro del tablero`).toBeGreaterThanOrEqual(0);
          expect(row, `${entry.answer} dentro del tablero`).toBeLessThan(rows.length);
          expect(col, `${entry.answer} dentro del tablero`).toBeGreaterThanOrEqual(0);
          expect(col, `${entry.answer} dentro del tablero`).toBeLessThan(cols);
          expect(rows[row][col], `${entry.answer} letra ${i}`).toBe(entry.answer[i]);
        }
      }

      expect(entries.some((entry) => entry.dir === 'across'), `${level.name}: horizontales`).toBe(true);
      expect(entries.some((entry) => entry.dir === 'down'), `${level.name}: verticales`).toBe(true);

      // Numeración clásica: las casillas de inicio en orden de lectura reciben 1..N.
      const starts = [...new Set(entries.map((entry) => `${entry.row},${entry.col}`))]
        .map((value) => value.split(',').map(Number))
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      starts.forEach(([row, col], index) => {
        for (const entry of entries.filter((item) => item.row === row && item.col === col)) {
          expect(entry.number, `${level.name}: número en ${row},${col}`).toBe(index + 1);
        }
      });

      const board = buildBoard(level.config);
      const nonBlock = board.cells.filter((cell) => !cell.block);
      const covered = new Set<number>();

      board.entryCells.forEach((cellIndices, entryIndex) => {
        const entry = board.entries[entryIndex];
        expect(cellIndices).toHaveLength(entry.answer.length);
        cellIndices.forEach((cellIndex, i) => {
          covered.add(cellIndex);
          expect(board.cells[cellIndex].letter).toBe(entry.answer[i]);
        });
        // Cada palabra cruza al menos otra.
        expect(
          cellIndices.some(
            (cellIndex) =>
              board.cells[cellIndex].acrossEntry !== null &&
              board.cells[cellIndex].downEntry !== null,
          ),
          `${level.name}: ${entry.answer} no cruza ninguna palabra`,
        ).toBe(true);
        // Cada palabra tiene al menos una letra revelada y al menos una letra por completar.
        expect(
          cellIndices.some((cellIndex) => board.cells[cellIndex].given),
          `${level.name}: ${entry.answer} sin letras reveladas`,
        ).toBe(true);
        expect(
          cellIndices.some((cellIndex) => !board.cells[cellIndex].given),
          `${level.name}: ${entry.answer} ya está completa`,
        ).toBe(true);
      });

      expect(covered.size, `${level.name}: casillas cubiertas`).toBe(nonBlock.length);
      expect(new Set(givens).size, `${level.name}: pistas duplicadas`).toBe(givens.length);
      for (const index of givens) {
        expect(board.cells[index].block, `${level.name}: pista en bloque`).toBe(false);
      }

      const ratio = givens.length / nonBlock.length;
      const [minRatio, maxRatio] = GIVEN_RANGES[level.difficulty];
      expect(ratio, `${level.name}: proporción de letras reveladas`).toBeLessThanOrEqual(maxRatio);
      if (isBaseGame) {
        expect(ratio, `${level.name}: proporción de letras reveladas`).toBeGreaterThanOrEqual(
          minRatio,
        );
      } else {
        // Las variantes van quitando pistas: siempre queda al menos una por palabra.
        expect(ratio, `${level.name}: al menos una pista por palabra`).toBeGreaterThan(0);
      }

      const initial = createInitialLetters(board);
      let preloaded = 0;
      board.cells.forEach((cell, index) => {
        if (cell.block) {
          expect(initial.letters[index]).toBe('');
        } else if (cell.given) {
          preloaded += 1;
          expect(initial.letters[index]).toBe(cell.letter);
          expect(initial.revealed[index]).toBe(true);
        } else {
          expect(initial.letters[index]).toBe('');
          expect(initial.revealed[index]).toBe(false);
        }
      });
      expect(preloaded).toBe(givens.length);
    }

    expect(usedAnswers.size).toBe(231);
  });

  it('los niveles más difíciles dan menos letras reveladas que los fáciles', () => {
    const averageRatio = (difficulty: Difficulty) => {
      const levels = CRUCI_LEVELS.filter((level) => level.difficulty === difficulty);
      const ratios = levels.map((level) => {
        const board = buildBoard(level.config);
        const nonBlock = board.cells.filter((cell) => !cell.block).length;
        return level.config.givens.length / nonBlock;
      });
      return ratios.reduce((sum, value) => sum + value, 0) / ratios.length;
    };
    const easy = averageRatio('Fácil');
    const medium = averageRatio('Medio');
    const hard = averageRatio('Difícil');
    const expert = averageRatio('Experto');
    const master = averageRatio('Maestro');
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(expert);
    expect(expert).toBeGreaterThan(master);
    expect(master).toBeGreaterThanOrEqual(0.1);
  });
});

describe('crucigrama criollo · letras y estado', () => {
  const board = buildBoard(CRUCI_LEVELS[0].config);
  const solution = board.cells.map((cell) => (cell.block ? '' : cell.letter));

  it('normaliza letras con tilde, diéresis y Ñ', () => {
    expect(normalizeLetter('a')).toBe('A');
    expect(normalizeLetter('Á')).toBe('A');
    expect(normalizeLetter('é')).toBe('E');
    expect(normalizeLetter('ü')).toBe('U');
    expect(normalizeLetter('ç')).toBe('C');
    expect(normalizeLetter('ñ')).toBe('Ñ');
    expect(normalizeLetter('Ñ')).toBe('Ñ');
    expect(normalizeLetter('n')).toBe('N');
    expect(normalizeLetter('5')).toBeNull();
    expect(normalizeLetter(' ')).toBeNull();
    expect(normalizeLetter('')).toBeNull();
    expect(normalizeLetter('?')).toBeNull();
  });

  it('inicializa solo las letras reveladas y deja vacías las demás', () => {
    const initial = createInitialLetters(board);
    const givenCount = board.cells.filter((cell) => cell.given).length;
    expect(givenCount).toBe(CRUCI_LEVELS[0].config.givens.length);
    expect(board.editableCells).toHaveLength(
      board.cells.filter((cell) => !cell.block).length - givenCount,
    );
    for (const index of board.editableCells) {
      expect(isEditableCell(board, initial.revealed, index)).toBe(true);
      expect(initial.letters[index]).toBe('');
    }
    for (const index of CRUCI_LEVELS[0].config.givens) {
      expect(isEditableCell(board, initial.revealed, index)).toBe(false);
      expect(initial.letters[index]).toBe(board.cells[index].letter);
    }
  });

  it('detecta tablero completo, solución y letras incorrectas', () => {
    const initial = createInitialLetters(board);
    expect(isPuzzleFilled(board, initial.letters, initial.revealed)).toBe(false);
    expect(isPuzzleSolved(board, initial.letters)).toBe(false);
    expect(wrongCells(board, initial.letters, initial.revealed)).toEqual([]);
    expect(countEmptyCells(board, initial.letters, initial.revealed)).toBe(board.editableCells.length);
    expect(countFilledCells(board, initial.letters, initial.revealed)).toBe(0);

    const first = board.editableCells[0];
    const wrongLetter = board.cells[first].letter === 'A' ? 'B' : 'A';
    const withWrong = [...solution];
    withWrong[first] = wrongLetter;
    // Las casillas reveladas se mantienen como en la solución.
    expect(isPuzzleFilled(board, withWrong, initial.revealed)).toBe(true);
    expect(isPuzzleSolved(board, withWrong)).toBe(false);
    expect(wrongCells(board, withWrong, initial.revealed)).toEqual([first]);
    expect(countFilledCells(board, withWrong, initial.revealed)).toBe(board.editableCells.length);

    const withEmpty = [...solution];
    withEmpty[first] = '';
    expect(isPuzzleFilled(board, withEmpty, initial.revealed)).toBe(false);
    expect(countEmptyCells(board, withEmpty, initial.revealed)).toBe(1);
    expect(wrongCells(board, withEmpty, initial.revealed)).toEqual([]);

    expect(isPuzzleSolved(board, solution)).toBe(true);
    expect(wrongCells(board, solution, initial.revealed)).toEqual([]);
  });
});

describe('crucigrama criollo · navegación, palabra activa y pistas', () => {
  const board = buildBoard(CRUCI_LEVELS[0].config);
  const initial = createInitialLetters(board);

  it('elige la palabra activa en la dirección pedida y cambia de eje si hace falta', () => {
    const both = board.cells.find(
      (cell) => cell.acrossEntry !== null && cell.downEntry !== null,
    );
    expect(both).toBeDefined();
    expect(activeEntryFor(board, both!.index, 'across')).toBe(both!.acrossEntry);
    expect(activeEntryFor(board, both!.index, 'down')).toBe(both!.downEntry);

    const onlyAcross = board.cells.find(
      (cell) => cell.acrossEntry !== null && cell.downEntry === null,
    );
    const onlyDown = board.cells.find(
      (cell) => cell.downEntry !== null && cell.acrossEntry === null,
    );
    expect(onlyAcross ?? onlyDown).toBeDefined();
    if (onlyAcross) {
      expect(activeEntryFor(board, onlyAcross.index, 'across')).toBe(onlyAcross.acrossEntry);
      expect(activeEntryFor(board, onlyAcross.index, 'down')).toBe(onlyAcross.acrossEntry);
    }
    if (onlyDown) {
      expect(activeEntryFor(board, onlyDown.index, 'down')).toBe(onlyDown.downEntry);
      expect(activeEntryFor(board, onlyDown.index, 'across')).toBe(onlyDown.downEntry);
    }
    const block = board.cells.find((cell) => cell.block);
    if (block) expect(activeEntryFor(board, block.index, 'across')).toBe(-1);
  });

  it('las flechas saltan casillas reveladas y se detienen en bloques o bordes', () => {
    for (const level of CRUCI_LEVELS.slice(0, 8)) {
      const currentBoard = buildBoard(level.config);
      const state = createInitialLetters(currentBoard);
      for (const cell of currentBoard.cells) {
        if (cell.block) continue;
        for (const [rowStep, colStep] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ] as const) {
          let row = cell.row + rowStep;
          let col = cell.col + colStep;
          let expected = cell.index;
          while (row >= 0 && row < currentBoard.rows && col >= 0 && col < currentBoard.cols) {
            const index = row * currentBoard.cols + col;
            if (currentBoard.cells[index].block) break;
            if (isEditableCell(currentBoard, state.revealed, index)) {
              expected = index;
              break;
            }
            row += rowStep;
            col += colStep;
          }
          expect(
            moveInDirection(currentBoard, state.revealed, cell.index, rowStep, colStep),
            `${level.name}: mover desde ${cell.row},${cell.col} hacia ${rowStep},${colStep}`,
          ).toBe(expected);
        }
      }
    }
  });

  it('avanza por las casillas vacías de una palabra y da la vuelta', () => {
    for (const level of CRUCI_LEVELS.slice(0, 4)) {
      for (const config of [level.config]) {
        const currentBoard = buildBoard(config);
        const state = createInitialLetters(currentBoard);
        const letters = [...state.letters];
        currentBoard.entryCells.forEach((cells, entryIndex) => {
          const editable = cells.filter((index) => isEditableCell(currentBoard, state.revealed, index));
          expect(editable.length).toBeGreaterThanOrEqual(1);
          expect(firstEmptyInEntry(currentBoard, letters, state.revealed, entryIndex)).toBe(editable[0]);
          expect(firstEditableInEntry(currentBoard, state.revealed, entryIndex)).toBe(editable[0]);
          expect(preferredCellInEntry(currentBoard, letters, state.revealed, entryIndex)).toBe(editable[0]);

          // Rellena la primera casilla y comprueba que pasa a la siguiente vacía.
          letters[editable[0]] = currentBoard.cells[editable[0]].letter;
          if (editable.length > 1) {
            expect(firstEmptyInEntry(currentBoard, letters, state.revealed, entryIndex)).toBe(editable[1]);
            expect(
              nextEmptyInEntry(currentBoard, letters, state.revealed, entryIndex, editable[0]),
            ).toBe(editable[1]);
          } else {
            expect(firstEmptyInEntry(currentBoard, letters, state.revealed, entryIndex)).toBe(-1);
            expect(nextEmptyInEntry(currentBoard, letters, state.revealed, entryIndex, editable[0])).toBe(-1);
          }

          // Al llenar la última, la búsqueda da la vuelta hasta la primera que siga vacía.
          const last = editable[editable.length - 1];
          if (editable.length > 2) {
            expect(
              nextEmptyInEntry(currentBoard, letters, state.revealed, entryIndex, last),
            ).toBe(editable[1]);
          }

          // Retroceso: casilla editable anterior dentro de la misma palabra.
          expect(
            previousEditableInEntry(currentBoard, state.revealed, entryIndex, editable[0]),
          ).toBe(-1);
          if (editable.length > 1) {
            expect(
              previousEditableInEntry(currentBoard, state.revealed, entryIndex, editable[1]),
            ).toBe(editable[0]);
          }
          // Deja el estado como estaba para la siguiente palabra.
          letters[editable[0]] = '';
        });
      }
    }
  });

  it('busca la siguiente palabra con casillas vacías', () => {
    const solution = board.cells.map((cell) => (cell.block ? '' : cell.letter));
    const allFilled = [...solution];
    expect(nextEntryWithEmpty(board, allFilled, initial.revealed, 0, 1)).toBe(-1);

    const targetEntry = 2;
    const keepEmpty = new Set(board.entryCells[targetEntry]);
    const letters = board.cells.map((cell, index) =>
      cell.block || !isEditableCell(board, initial.revealed, index) || keepEmpty.has(index)
        ? cell.block
          ? ''
          : initial.letters[index]
        : cell.letter,
    );
    expect(nextEntryWithEmpty(board, letters, initial.revealed, 0, 1)).toBe(targetEntry);
    expect(nextEntryWithEmpty(board, letters, initial.revealed, 0, -1)).toBe(targetEntry);
    expect(nextEntryWithEmpty(board, letters, initial.revealed, 1, 1)).toBe(targetEntry);
    expect(nextEntryWithEmpty(board, letters, initial.revealed, 3, -1)).toBe(targetEntry);
    // Si la única palabra con huecos es la actual, la búsqueda circular vuelve a ella.
    expect(nextEntryWithEmpty(board, letters, initial.revealed, targetEntry, 1)).toBe(targetEntry);
    // Al completarla tampoco quedan palabras pendientes.
    for (const index of keepEmpty) letters[index] = board.cells[index].letter;
    expect(nextEntryWithEmpty(board, letters, initial.revealed, targetEntry, 1)).toBe(-1);
    expect(nextEntryWithEmpty(board, allFilled, initial.revealed, 0, -1)).toBe(-1);
  });

  it('la pista revela la casilla activa o la siguiente pendiente y nunca falla si ya está resuelto', () => {
    const first = board.editableCells[0];
    const letters = [...initial.letters];
    const revealed = [...initial.revealed];
    const entryOfFirst = activeEntryFor(board, first, 'across');
    expect(entryOfFirst).toBeGreaterThanOrEqual(0);

    expect(pickHintCell(board, letters, revealed, first, entryOfFirst)).toBe(first);

    // Si la casilla activa ya tiene la letra correcta, la pista pasa a otra pendiente.
    letters[first] = board.cells[first].letter;
    const nextHint = pickHintCell(board, letters, revealed, first, entryOfFirst);
    expect(nextHint).not.toBe(first);
    expect(nextHint).toBeGreaterThanOrEqual(0);
    expect(isEditableCell(board, revealed, nextHint)).toBe(true);

    // Si la casilla activa tiene una letra incorrecta, la pista la corrige.
    letters[first] = board.cells[first].letter === 'A' ? 'B' : 'A';
    expect(pickHintCell(board, letters, revealed, first, entryOfFirst)).toBe(first);
    letters[first] = '';

    // Sobre una casilla revelada, elige una casilla vacía de la misma palabra.
    const givenInEntry = (board.entryCells[entryOfFirst >= 0 ? entryOfFirst : 0] ?? []).find((index) =>
      board.cells[index].given,
    );
    if (givenInEntry !== undefined) {
      const hint = pickHintCell(board, letters, revealed, givenInEntry, entryOfFirst);
      expect(hint).toBeGreaterThanOrEqual(0);
      expect(isEditableCell(board, revealed, hint)).toBe(true);
      expect(letters[hint]).toBe('');
    }

    // Con el tablero resuelto no queda nada que revelar.
    const solvedLetters = board.cells.map((cell) => (cell.block ? '' : cell.letter));
    expect(pickHintCell(board, solvedLetters, revealed, first, entryOfFirst)).toBe(-1);
  });
});

describe('crucigrama criollo · puntuación', () => {
  it('otorga hasta 1000 puntos y premia la velocidad', () => {
    const base = { parTimeMs: 180_000, hintsUsed: 0, errors: 0 };
    expect(scoreCruci({ ...base, elapsedMs: 0 })).toBe(1000);
    expect(scoreCruci({ ...base, elapsedMs: 90_000 })).toBe(850);
    expect(scoreCruci({ ...base, elapsedMs: 180_000 })).toBe(700);
    expect(scoreCruci({ ...base, elapsedMs: 999_000 })).toBe(700);
    expect(scoreCruci({ ...base, elapsedMs: 300_000, parTimeMs: 300_000 })).toBe(700);
    expect(scoreCruci({ ...base, elapsedMs: 0, parTimeMs: 360_000 })).toBe(1000);
  });

  it('descuenta pistas y errores sin bajar del mínimo de 100', () => {
    const base = { elapsedMs: 0, parTimeMs: 180_000 };
    expect(scoreCruci({ ...base, hintsUsed: 1, errors: 0 })).toBe(1000 - HINT_PENALTY);
    expect(scoreCruci({ ...base, hintsUsed: 2, errors: 1 })).toBe(
      1000 - HINT_PENALTY * 2 - ERROR_PENALTY,
    );
    expect(scoreCruci({ ...base, hintsUsed: 1, errors: 1, elapsedMs: 180_000 })).toBe(
      700 - HINT_PENALTY - ERROR_PENALTY,
    );
    expect(scoreCruci({ ...base, hintsUsed: 99, errors: 99 })).toBe(100);
    expect(scoreCruci({ ...base, hintsUsed: -3, errors: -1 })).toBe(1000);
  });

  it('las metas de estrellas son alcanzables con juego limpio', () => {
    for (const level of CRUCI_LEVELS) {
      const [one, two, three] = level.targets;
      const slowClean = scoreCruci({
        elapsedMs: level.config.parTimeMs,
        parTimeMs: level.config.parTimeMs,
        hintsUsed: 0,
        errors: 0,
      });
      const fastClean = scoreCruci({
        elapsedMs: 0,
        parTimeMs: level.config.parTimeMs,
        hintsUsed: 0,
        errors: 0,
      });
      expect(fastClean, `${level.name}: 3 estrellas`).toBeGreaterThanOrEqual(three);
      expect(slowClean, `${level.name}: 2 estrellas al par`).toBeGreaterThanOrEqual(two);
      expect(two).toBeGreaterThan(one);
    }
  });
});
