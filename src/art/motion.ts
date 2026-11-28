// motion.ts — everything that makes the characters feel alive.
//
// Nothing here is random-per-render: every value is a pure function of the frame,
// so Remotion can render any frame range in parallel and get identical pictures.
import { clamp, lerp, noise, rand, smooth } from './util';

// ───────────────────────────── visemes ─────────────────────────────
// The audio gives us two numbers per frame: `open` (loudness) and `wide`
// (spectral centroid → bright/close vowels vs. dark/round ones).
// We turn that into a small set of mouth shapes.
export type Viseme = 'rest' | 'aa' | 'ee' | 'oo' | 'oh' | 'mm' | 'fv' | 'smile' | 'wide';

export interface MouthShape {
  viseme: Viseme;
  /** jaw opening 0…1 (drives the chin, not just the lips) */
  jaw: number;
  /** lip spread 0…1 (corner-to-corner) */
  spread: number;
  /** lip rounding / pucker 0…1 */
  round: number;
  /** lower-lip drop 0…1 */
  lower: number;
  /** upper teeth visible 0…1 */
  teeth: number;
  /** tongue visible 0…1 */
  tongue: number;
}

const S = (v: Partial<MouthShape>): MouthShape => ({
  viseme: 'rest', jaw: 0, spread: 0.35, round: 0, lower: 0, teeth: 0, tongue: 0, ...v,
});

export const MOUTH_REST = S({ viseme: 'rest' });

/** open/wide are the audio-derived values (0…1). `energy` is the local phrase energy. */
export const mouthShape = (open: number, wide: number, energy = 0): MouthShape => {
  if (open < 0.055) return S({ viseme: open > 0.03 ? 'mm' : 'rest', spread: 0.32 + wide * 0.12, lower: open * 0.4 });
  // a low centroid = dark/round vowel (ও, উ), a high one = bright (ই, এ, আ)
  const bright = clamp((wide - 0.35) / 0.45);
  const o = clamp(open);
  if (o > 0.62) {
    return S({ viseme: 'aa', jaw: 0.55 + o * 0.45, spread: 0.55 + bright * 0.3, round: 0.05, lower: o * 0.9, teeth: bright > 0.5 ? 0.5 : 0.15, tongue: o > 0.78 ? 0.35 : 0 });
  }
  if (bright > 0.62) {
    // ই / এ — wide, shallow, teeth showing
    return S({ viseme: 'ee', jaw: 0.18 + o * 0.3, spread: 0.9, round: 0, lower: o * 0.35, teeth: 0.75 });
  }
  if (bright < 0.22) {
    // ও / উ — small round opening
    return S({ viseme: o > 0.4 ? 'oh' : 'oo', jaw: 0.2 + o * 0.35, spread: 0.3, round: 0.55 + o * 0.3, lower: o * 0.6, teeth: 0 });
  }
  return S({ viseme: 'aa', jaw: 0.3 + o * 0.5, spread: 0.55, round: 0.1, lower: o * 0.7, teeth: 0.2, tongue: energy > 0.5 ? 0.15 : 0 });
};

// ───────────────────────────── gesture beats ─────────────────────────────
// Hand gestures swing *between* poses keyed to phrase peaks, rather than floating
// on noise. Each beat has an attack, a hold and a settle — that is what reads as
// intent instead of drift.
export interface GesturePose {
  lx: number; ly: number; lg: string;
  rx: number; ry: number; rg: string;
}

export const gestureBeat = (frame: number, seed: number, energy: number) => {
  // a beat roughly every 1.1–1.9 s while speaking
  const period = 34 + (seed % 5) * 6;
  const ph = (frame / period + seed * 0.37) % 1;
  const attack = smooth(ph / 0.22);
  const settle = smooth((1 - ph) / 0.3);
  const k = attack * settle; // 0→1→0 across the beat
  const idx = Math.floor(frame / period + seed * 0.37);
  return {
    k,
    amp: (0.35 + energy * 1.15) * k,
    side: rand(idx, seed + 3) > 0.45 ? 1 : -1,
    lift: 0.5 + rand(idx, seed + 7) * 0.6,
  };
};

/** small idle life for hands that are not being used (finger taps, thumb rubs) */
export const idleHandJitter = (frame: number, seed: number, scale = 1) => ({
  x: noise(frame / 47 + seed, seed) * 3.2 * scale,
  y: noise(frame / 61 + seed + 3, seed + 1) * 2.6 * scale,
  rot: noise(frame / 53 + seed, seed + 2) * 2.4 * scale,
});

// ───────────────────────────── blinking ─────────────────────────────
// Deterministic, but not metronomic: mostly single blinks, sometimes a double,
// and quicker when the character is scared / angry.
export const blinkAt = (frame: number, seed: number, stress = 0) => {
  const base = 96 + ((seed * 41) % 53);
  const period = base - stress * 34;
  const idx = Math.floor(frame / period);
  const t = frame - idx * period;
  const at = ((rand(idx, seed) * 0.72 + 0.1) * period) | 0;
  const dbl = rand(idx, seed + 21) > 0.82;
  const w = 4 + stress * 1.5;
  const one = t >= at && t < at + w ? Math.sin(((t - at) / w) * Math.PI) : 0;
  const two = dbl && t >= at + w + 3 && t < at + 2 * w + 3 ? Math.sin(((t - at - w - 3) / w) * Math.PI) : 0;
  return Math.max(one, two, (rand(idx, seed + 33) > 0.97 ? 0.5 : 0));
};

// ───────────────────────────── body dynamics ─────────────────────────────
// A tiny spring so the head follows the body one or two frames late (secondary motion).
export const lag = (frame: number, fn: (f: number) => number, frames = 3) => (fn(frame) * 0.55 + fn(frame - frames) * 0.3 + fn(frame - frames * 2) * 0.15);

/** speaking cadence: accented syllables from the envelope's own derivative */
export const accents = (f: number, op: (i: number) => number) => {
  const a = op(f) - op(f - 2);
  const b = op(f + 2) - op(f);
  return clamp((a + b) * 2.4, -1, 1);
};

/** a listener's micro-life: weight shifts, small nods, gaze saccades */
export const listenerLife = (frame: number, seed: number, attentive = 1) => {
  const t = frame / 30;
  return {
    nod: Math.pow(Math.max(0, Math.sin(t * (0.7 + (seed % 3) * 0.16) + seed * 2.7)), 8) * 4.2 * attentive,
    shift: Math.sin(t * 0.31 + seed * 1.7) * 5.5 * attentive,
    gaze: {
      x: noise(frame / 90 + seed * 3, seed + 11) * 0.5 + (rand(Math.floor(t * 0.55), seed + 5) - 0.5) * 0.7,
      y: noise(frame / 110 + seed * 5, seed + 13) * 0.4,
    },
    shoulder: Math.sin(t * 0.23 + seed) * 1.6,
  };
};

export const lerpPose = (a: GesturePose, b: GesturePose, k: number): GesturePose => ({
  lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k), lg: k > 0.5 ? b.lg : a.lg,
  rx: lerp(a.rx, b.rx, k), ry: lerp(a.ry, b.ry, k), rg: k > 0.5 ? b.rg : a.rg,
});
