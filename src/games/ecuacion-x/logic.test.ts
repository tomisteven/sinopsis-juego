import { describe, expect, it } from 'vitest';
import { GAMES } from '../registry';
import { mulberry32 } from '../../lib/random';
import { generateEcuacionQuestion, type EcuacionConfig } from './logic';

const configs = GAMES.find((game) => game.id === 'ecuacion-x')!.levels.map(
  (level) => level.config as EcuacionConfig,
);

// Muestra representativa de las 300 partidas (una por nivel + la última) para mantener los tests rápidos.
const sampleConfigs = [...configs.filter((_, index) => index % 20 === 0), configs[configs.length - 1]];

/** Evalúa la ecuación generada sustituyendo x por un valor (sin usar eval). */
function equationHolds(prompt: string, x: number): boolean {
  const [rawLeft, rawRight] = prompt.split(' = ');
  const evaluateSide = (side: string): number => {
    const expression = side
      .replace(/\s+/g, '')
      .replace(/−/g, '-')
      .replace(/(\d)x/g, '$1*x')
      .replace(/x/g, `(${x})`)
      .replace(/(\d)\(/g, '$1*(');
    // Evaluador aritmético mínimo: solo números, x ya sustituida, + - * ( ).
    let index = 0;
    const peek = () => expression[index];
    const parseNumber = (): number => {
      const start = index;
      while (index < expression.length && /[0-9]/.test(expression[index])) index += 1;
      return Number(expression.slice(start, index));
    };
    const parseFactor = (): number => {
      if (peek() === '-') {
        index += 1;
        return -parseFactor();
      }
      if (peek() === '+') {
        index += 1;
        return parseFactor();
      }
      if (peek() === '(') {
        index += 1;
        const value = parseExpression();
        expect(peek()).toBe(')');
        index += 1;
        return value;
      }
      return parseNumber();
    };
    const parseTerm = (): number => {
      let value = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = expression[index];
        index += 1;
        const rhs = parseFactor();
        value = op === '*' ? value * rhs : value / rhs;
      }
      return value;
    };
    const parseExpression = (): number => {
      let value = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = expression[index];
        index += 1;
        const rhs = parseTerm();
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    };
    const result = parseExpression();
    expect(index).toBe(expression.length);
    return result;
  };
  return evaluateSide(rawLeft) === evaluateSide(rawRight);
}

describe('Ecuación X', () => {
  it('la solución propuesta satisface siempre la ecuación generada', () => {
    let seed = 0;
    for (const config of sampleConfigs) {
      for (let iteration = 0; iteration < 150; iteration += 1) {
        seed += 1;
        const question = generateEcuacionQuestion(config, mulberry32(seed));
        expect(question.prompt).toContain('=');
        expect(question.prompt).toContain('x');
        expect(question.prompt).not.toContain('NaN');
        expect(equationHolds(question.prompt, question.answer)).toBe(true);
        expect(question.options).toHaveLength(4);
        expect(new Set(question.options).size).toBe(4);
        expect(question.options[question.answerIndex]).toBe(String(question.answer));
        if (!config.allowNegative) {
          expect(question.answer).toBeGreaterThan(0);
        } else {
          expect(Number.isInteger(question.answer)).toBe(true);
        }
      }
    }
  });

  it('una solución incorrecta no satisface la ecuación (respuesta única)', () => {
    const config = configs[1];
    for (let seed = 1; seed < 60; seed += 1) {
      const question = generateEcuacionQuestion(config, mulberry32(seed));
      expect(equationHolds(question.prompt, question.answer + 1)).toBe(false);
      expect(equationHolds(question.prompt, question.answer - 1)).toBe(false);
    }
  });
});
