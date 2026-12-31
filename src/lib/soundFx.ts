/**
 * Tiny retro Web Audio micro-SFX engine for NIHCAS.
 *
 * Pure Web Audio API — zero external audio files, 0 KB of assets.
 * Respects the global navbar 🔊/🔇 toggle. Audio is silent until the first
 * user gesture (browsers block AudioContext before then), at which point the
 * context is resumed and sounds play. Defaults to on.
 */

type SfxName = 'click' | 'pop' | 'chime' | 'shimmer';

let audioCtx: AudioContext | null = null;
let enabled = true; // default ON after first user gesture (context resumes on gesture)

function ensureCtx(): AudioContext {
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext ||
      AudioContext;
    audioCtx = new Ctor();
  }
  return audioCtx;
}

export function isSfxEnabled(): boolean {
  return enabled;
}

export function setSfxEnabled(value: boolean): void {
  enabled = value;
  if (enabled) {
    try {
      void ensureCtx().resume();
    } catch {
      // no-op
    }
  }
}

/** Enable audio on the first user gesture so the context isn't blocked. Safe to call many times. */
export function initSfxOnGesture(): void {
  const once = () => {
    enabled = true;
    try {
      void ensureCtx().resume();
    } catch {
      // no-op
    }
    window.removeEventListener('pointerdown', once, true);
    window.removeEventListener('keydown', once, true);
  };
  window.addEventListener('pointerdown', once, true);
  window.addEventListener('keydown', once, true);
}

function note(
  ctx: AudioContext,
  time: number,
  freq: number,
  duration: number,
  type: OscillatorType = 'square',
  volume = 0.08,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.5), time + duration);
  gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(time);
  osc.stop(time + duration);
}

export function playSfx(name: SfxName): void {
  if (!enabled) return;
  let ctx: AudioContext;
  try {
    ctx = ensureCtx();
  } catch {
    return;
  }
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  const now = ctx.currentTime;
  switch (name) {
    case 'click':
      // Crisp mechanical OS 9 click: a short square tick.
      note(ctx, now, 1200, 0.04, 'square', 0.07);
      break;
    case 'pop':
      // Soft wooden/plastic pop for WindowShade & Maximize.
      note(ctx, now, 700, 0.12, 'sine', 0.1);
      break;
    case 'chime':
      // Celebratory arpeggio for Surprise Me / Copy Image / Export complete.
      [523, 659, 784, 1047].forEach((freq, i) => note(ctx, now + i * 0.07, freq, 0.6, 'sine', 0.1));
      break;
    case 'shimmer':
      // Gentle shimmer for Snowglobe SHAKE / coin flip.
      [880, 1047, 1320].forEach((freq, i) => note(ctx, now + i * 0.05, freq, 0.35, 'sine', 0.07));
      break;
  }
}
