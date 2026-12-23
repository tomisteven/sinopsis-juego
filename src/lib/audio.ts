export type SoundName =
  | 'click'
  | 'select'
  | 'correct'
  | 'wrong'
  | 'win'
  | 'fail'
  | 'flip'
  | 'match'
  | 'tick'
  | 'go'
  | 'start';

type ToneSpec = {
  frequency: number;
  duration: number;
  type?: OscillatorType;
  delay?: number;
  volume?: number;
  sweepTo?: number;
};

const RECIPES: Record<Exclude<SoundName, 'pad'>, ToneSpec[]> = {
  click: [{ frequency: 520, duration: 0.045, type: 'triangle', volume: 0.045 }],
  select: [{ frequency: 660, duration: 0.05, type: 'triangle', volume: 0.05 }],
  correct: [
    { frequency: 659.25, duration: 0.09, type: 'triangle', volume: 0.07 },
    { frequency: 880, duration: 0.14, type: 'triangle', delay: 0.075, volume: 0.07 },
  ],
  wrong: [
    { frequency: 196, duration: 0.13, type: 'sawtooth', volume: 0.045 },
    { frequency: 155, duration: 0.18, type: 'sawtooth', delay: 0.09, volume: 0.04 },
  ],
  win: [
    { frequency: 523.25, duration: 0.11, type: 'triangle', volume: 0.07 },
    { frequency: 659.25, duration: 0.11, type: 'triangle', delay: 0.1, volume: 0.07 },
    { frequency: 783.99, duration: 0.11, type: 'triangle', delay: 0.2, volume: 0.07 },
    { frequency: 1046.5, duration: 0.28, type: 'triangle', delay: 0.3, volume: 0.075 },
  ],
  fail: [
    { frequency: 392, duration: 0.16, type: 'triangle', volume: 0.055 },
    { frequency: 311.13, duration: 0.18, type: 'triangle', delay: 0.14, volume: 0.05 },
    { frequency: 233.08, duration: 0.3, type: 'triangle', delay: 0.28, volume: 0.05 },
  ],
  flip: [{ frequency: 420, duration: 0.055, type: 'sine', volume: 0.05, sweepTo: 620 }],
  match: [
    { frequency: 783.99, duration: 0.08, type: 'sine', volume: 0.065 },
    { frequency: 1046.5, duration: 0.14, type: 'sine', delay: 0.07, volume: 0.065 },
  ],
  tick: [{ frequency: 880, duration: 0.03, type: 'square', volume: 0.018 }],
  go: [{ frequency: 880, duration: 0.22, type: 'triangle', volume: 0.08, sweepTo: 1320 }],
  start: [
    { frequency: 440, duration: 0.09, type: 'triangle', volume: 0.055 },
    { frequency: 660, duration: 0.14, type: 'triangle', delay: 0.08, volume: 0.06 },
  ],
};

const PAD_NOTES = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];

let enabled = true;
let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioContext) {
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
    return audioContext;
  }
  const Ctor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    audioContext = new Ctor();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.9;
    masterGain.connect(audioContext.destination);
  } catch {
    audioContext = null;
  }
  return audioContext;
}

function playTone(context: AudioContext, spec: ToneSpec): void {
  const start = context.currentTime + (spec.delay ?? 0);
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const volume = spec.volume ?? 0.06;
  oscillator.type = spec.type ?? 'sine';
  oscillator.frequency.setValueAtTime(spec.frequency, start);
  if (spec.sweepTo) {
    oscillator.frequency.exponentialRampToValueAtTime(spec.sweepTo, start + spec.duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration);
  oscillator.connect(gain);
  gain.connect(masterGain ?? context.destination);
  oscillator.start(start);
  oscillator.stop(start + spec.duration + 0.03);
}

export const sfx = {
  setEnabled(value: boolean) {
    enabled = value;
  },
  isEnabled() {
    return enabled;
  },
  /** Desbloquea el audio en iOS/iPadOS dentro del primer gesto del usuario. */
  unlock() {
    if (!enabled) return;
    const context = getContext();
    if (context && context.state === 'suspended') void context.resume().catch(() => {});
  },
  play(name: SoundName) {
    if (!enabled) return;
    const context = getContext();
    if (!context) return;
    try {
      for (const spec of RECIPES[name]) playTone(context, spec);
    } catch {
      /* El audio es opcional: nunca debe interrumpir el juego. */
    }
  },
  /** Tono musical para los paneles de Simón (0-5). */
  pad(index: number) {
    if (!enabled) return;
    const context = getContext();
    if (!context) return;
    try {
      const frequency = PAD_NOTES[index % PAD_NOTES.length];
      playTone(context, { frequency, duration: 0.28, type: 'triangle', volume: 0.085 });
    } catch {
      /* silencioso */
    }
  },
  error() {
    if (!enabled) return;
    const context = getContext();
    if (!context) return;
    try {
      playTone(context, { frequency: 130, duration: 0.35, type: 'sawtooth', volume: 0.045 });
    } catch {
      /* silencioso */
    }
  },
};
