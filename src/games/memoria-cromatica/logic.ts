import type { Rng } from '../../lib/random';
import { clamp, randInt } from '../../lib/random';

export interface CromaticaConfig {
  rounds: number;
  gridSize: 2 | 3 | 4;
  showMs: number;
  timeLimitMs: number;
  /** Diferencia de tono (grados) entre el color base y la casilla cambiada. Menos grados = más difícil. */
  hueShift: number;
}

export interface CromaticaRound {
  tiles: string[];
  changedIndex: number;
  baseColor: string;
  changedColor: string;
}

/** Genera una ronda: todas las casillas comparten color salvo una que cambia ligeramente. */
export function generateCromaticaRound(
  config: Pick<CromaticaConfig, 'gridSize' | 'hueShift'>,
  rng: Rng = Math.random,
): CromaticaRound {
  const count = config.gridSize * config.gridSize;
  const baseHue = randInt(rng, 0, 359);
  const saturation = randInt(rng, 62, 82);
  const lightness = randInt(rng, 52, 62);
  const baseColor = `hsl(${baseHue} ${saturation}% ${lightness}%)`;
  const direction = rng() < 0.5 ? 1 : -1;
  const changedHue = (baseHue + direction * config.hueShift + 360) % 360;
  const lightnessShift = config.hueShift > 90 ? 0 : rng() < 0.5 ? 5 : -5;
  const changedLightness = clamp(lightness + lightnessShift, 42, 72);
  const changedColor = `hsl(${changedHue} ${saturation}% ${changedLightness}%)`;
  const changedIndex = randInt(rng, 0, count - 1);
  const tiles = Array.from({ length: count }, (_, index) =>
    index === changedIndex ? changedColor : baseColor,
  );
  return { tiles, changedIndex, baseColor, changedColor };
}

/** Puntúa por aciertos y tiempo restante. */
export function scoreCromatica(params: {
  correctRounds: number;
  totalRounds: number;
  remainingMs: number;
  timeLimitMs: number;
}): number {
  const { correctRounds, totalRounds, remainingMs, timeLimitMs } = params;
  if (totalRounds <= 0) return 0;
  const accuracy = 650 * clamp(correctRounds / totalRounds, 0, 1);
  const speed = 350 * clamp(remainingMs / Math.max(1, timeLimitMs), 0, 1);
  return clamp(Math.round(accuracy + speed), 0, 1000);
}
