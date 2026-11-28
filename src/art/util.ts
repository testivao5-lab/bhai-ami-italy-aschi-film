// Deterministic helpers — everything is a pure function of the frame number.
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const range = (f: number, a: number, b: number) => clamp((f - a) / (b - a));

const hash = (n: number, seed: number) => {
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** smooth 1-D value noise in [-1, 1], deterministic */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x);
  const f = x - i;
  return lerp(hash(i, seed), hash(i + 1, seed), smooth(f)) * 2 - 1;
};
export const rand = (n: number, seed = 0) => hash(n, seed);

export const mix = (c1: string, c2: string, t: number) => {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const a = p(c1);
  const b = p(c2);
  const o = a.map((v, i) => Math.round(lerp(v, b[i], t)));
  return '#' + o.map((v) => v.toString(16).padStart(2, '0')).join('');
};
export const shade = (c: string, amt: number) => (amt >= 0 ? mix(c, '#ffffff', amt) : mix(c, '#000000', -amt));

export type Vec = { x: number; y: number };
