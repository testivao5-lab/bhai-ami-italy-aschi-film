import React from 'react';
import { Character, EMO, EmoKey, HandSpec, Who, mixEmo, Emo } from './Character';
import { clamp, easeInOut, noise, smooth, Vec } from './util';
import envelope from '../data/envelope.json';
import speech from '../data/speech.json';

export const W = 1920;
export const H = 1080;

export type EmoKF = EmoKey | Array<[number, EmoKey]>;
export interface Ctx {
  f: number; // global frame (continuous across cuts)
  lf: number; // frame inside the current segment
  dur: number; // segment length in frames
  p: number; // 0…1 progress inside the segment
  speaker: Who | null;
}
type HandFn = HandSpec | ((c: Ctx) => HandSpec);

export interface ActorSpec {
  who: Who;
  x: number;
  y?: number;
  s?: number;
  turn?: number | ((c: Ctx) => number);
  look?: Vec | 'cam' | ((c: Ctx) => Vec);
  emo?: EmoKF;
  speak?: boolean;
  hands?: { l?: HandFn; r?: HandFn };
  outfit?: 'default' | 'clean' | 'home';
  child?: boolean;
  glow?: string;
  z?: number;
  blur?: number;
  opacity?: number;
  seed?: number;
  sway?: number;
  noArms?: boolean;
  dx?: (c: Ctx) => number;
  dy?: (c: Ctx) => number;
  clip?: string; // optional clipPath id (e.g. cut off below counter)
}

export interface Cam {
  x: number;
  y: number;
  z: number;
  x1?: number;
  y1?: number;
  z1?: number;
  ease?: 'io' | 'lin' | 'out';
  shake?: number;
}

export interface Grade {
  tint?: string; // multiply colour
  tintOp?: number;
  glow?: string; // soft-light warm overlay
  glowOp?: number;
  vig?: number;
  sat?: number;
  bright?: number;
  contrast?: number;
  sepia?: number;
}

export interface SetDef {
  Back: React.FC<{ f: number; opt?: any }>;
  Front?: React.FC<{ f: number; opt?: any }>;
  grade: Grade;
}

export interface Seg {
  set?: SetDef;
  opt?: any;
  cam: Cam;
  actors?: ActorSpec[];
  under?: (c: Ctx) => React.ReactNode; // between set-back and actors
  over?: (c: Ctx) => React.ReactNode; // between actors and set-front
  top?: (c: Ctx) => React.ReactNode; // after set front (still in world space)
  screen?: (c: Ctx) => React.ReactNode; // screen space overlay (not affected by camera)
  grade?: Grade;
  until?: number; // fraction of the shot where this segment ends
  bg?: string;
  blurBg?: number;
}

const resolveEmo = (e: EmoKF | undefined, lf: number, dur: number): Emo => {
  if (!e) return EMO.neutral;
  if (typeof e === 'string') return EMO[e];
  let cur: Emo = EMO[e[0][1]];
  for (let i = 1; i < e.length; i++) {
    const t0 = e[i][0] * dur;
    const k = smooth((lf - t0) / 16);
    if (lf >= t0 - 0.5) cur = mixEmo(EMO[e[i - 1][1]], EMO[e[i][1]], k);
  }
  return cur;
};

/** who is actually talking on the audio track at global frame f (null = narrator / nobody) */
export const speakerAtFrame = (f: number): Who | null => {
  for (const l of speech as Array<{ a: number; b: number; who: string }>) {
    if (f >= l.a - 1 && f <= l.b + 2) return (l.who || null) as Who | null;
  }
  return null;
};

export const envAt = (f: number) => {
  const e = (envelope as number[][])[Math.max(0, Math.min(envelope.length - 1, f))] ?? [0, 50];
  return { open: e[0] / 100, wide: e[1] / 100 };
};

const OPEN = (f: number) => ((envelope as number[][])[Math.max(0, Math.min(envelope.length - 1, f))]?.[0] ?? 0) / 100;
/** speech energy descriptors derived from the real audio envelope (drive nods, brows, gestures) */
export const speechFx = (f: number) => {
  let e = 0;
  for (let k = -5; k <= 5; k++) e += OPEN(f + k);
  e /= 11;
  let ph = 0;
  for (let k = -24; k <= 24; k += 3) ph += OPEN(f + k);
  ph /= 17;
  let pr = 0;
  for (let k = 1; k <= 9; k++) pr += OPEN(f - k);
  pr /= 9;
  return { energy: e, phrase: ph, beat: clamp((OPEN(f + 1) - pr) / 0.5) };
};

export const camTransform = (cam: Cam, p: number, f: number) => {
  const k = cam.ease === 'lin' ? p : cam.ease === 'out' ? 1 - Math.pow(1 - p, 2.2) : easeInOut(p);
  const x = cam.x + ((cam.x1 ?? cam.x) - cam.x) * k;
  const y = cam.y + ((cam.y1 ?? cam.y) - cam.y) * k;
  const z = cam.z + ((cam.z1 ?? cam.z) - cam.z) * k;
  const sh = cam.shake ?? 1;
  const dx = noise(f / 30, 11) * 5 * sh + noise(f / 9, 4) * 0.9 * sh;
  const dy = noise(f / 36, 5) * 4 * sh + noise(f / 8, 6) * 0.8 * sh;
  const rot = noise(f / 60, 2) * 0.18 * sh;
  const br = 1 + Math.sin(f / 47) * 0.004 * sh; // slow camera 'breathing'
  return `translate(${W / 2 + dx} ${H / 2 + dy}) rotate(${rot}) scale(${z * br}) translate(${-x} ${-y})`;
};

const GradeLayer: React.FC<{ g: Grade; uid: string }> = ({ g, uid }) => {
  return (
    <>
      {g.tint && <rect x={0} y={0} width={W} height={H} fill={g.tint} opacity={g.tintOp ?? 0.2} style={{ mixBlendMode: 'multiply' }} />}
      {g.glow && <rect x={0} y={0} width={W} height={H} fill={g.glow} opacity={g.glowOp ?? 0.2} style={{ mixBlendMode: 'soft-light' }} />}
      <defs>
        <radialGradient id={`${uid}-vig`} cx="0.5" cy="0.48" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={g.vig ?? 0.45} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill={`url(#${uid}-vig)`} />
    </>
  );
};

export const StageView: React.FC<{ seg: Seg; ctx: Ctx; uid: string; pip?: boolean }> = ({ seg, ctx, uid, pip }) => {
  const set = seg.set;
  const grade = { ...(set?.grade ?? {}), ...(seg.grade ?? {}) };
  const actors = [...(seg.actors ?? [])].sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
  const filt = `saturate(${grade.sat ?? 1}) brightness(${grade.bright ?? 1}) contrast(${grade.contrast ?? 1}) sepia(${grade.sepia ?? 0})`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', left: 0, top: 0, filter: filt }}>
      <rect width={W} height={H} fill={seg.bg ?? '#0c0b10'} />
      <g transform={camTransform(seg.cam, ctx.p, ctx.f)}>
        <g style={seg.blurBg ? { filter: `blur(${seg.blurBg}px)` } : undefined}>{set && <set.Back f={ctx.f} opt={seg.opt} />}</g>
        {seg.under?.(ctx)}
        {actors.map((a, i) => {
          const turn = typeof a.turn === 'function' ? a.turn(ctx) : a.turn ?? 0;
          const lookRaw = a.look;
          const look = lookRaw === 'cam' || !lookRaw ? { x: 0, y: 0 } : typeof lookRaw === 'function' ? lookRaw(ctx) : lookRaw;
          const spkNow = speakerAtFrame(ctx.f);
          const speaking = a.speak === false ? false : a.speak === true || (spkNow !== null && a.who === spkNow);
          let mouth: { open: number; wide: number; energy?: number; phrase?: number; beat?: number; op?: (i: number) => number } = { open: 0, wide: 0.4, op: OPEN };
          if (speaking) {
            // lips lead the sound by ~1 frame (anticipation), tiny values gated to a closed mouth
            const n = envAt(ctx.f + 1);
            const c = envAt(ctx.f);
            const o = n.open * 0.55 + c.open * 0.45;
            mouth = { open: o < 0.05 ? 0 : o, wide: n.wide * 0.6 + c.wide * 0.4, ...speechFx(ctx.f), op: OPEN };
          }
          const res = (h?: HandFn): HandSpec | undefined => (h ? (typeof h === 'function' ? h(ctx) : h) : undefined);
          const hands = a.hands ? { l: res(a.hands.l), r: res(a.hands.r) } : undefined;
          const s = a.s ?? 1;
          // ── whole-body life: weight shifts, lean-in while talking, emphasis bounce, micro facial drift ──
          const sw = a.sway ?? 1;
          const tt = ctx.f / 30;
          const sd = a.seed ?? i + 1 + a.who.length;
          const fx = speechFx(ctx.f);
          const lean = speaking ? fx.energy * 1.1 + fx.beat * 0.9 : 0;
          const bodyRot = (noise(tt * 0.42 + sd * 3, sd) * 0.9 + Math.sin(tt * 0.9 + sd) * 0.25 + (turn >= 0 ? 1 : -1) * lean * 0.5) * sw;
          const bodyDx = noise(tt * 0.33 + sd, sd + 5) * 8 * sw;
          const bodyDy = (Math.sin(tt * 1.7 + sd) * 1.6 - (speaking ? fx.beat * 6 : 0) + (speaking ? fx.energy * 3 : 0)) * sw;
          const bodyScale = 1 + (speaking ? fx.energy * 0.012 : 0) * sw;
          // ── "settle": someone who just walked in eases into place instead of snapping ──
          const settle = clamp(ctx.lf / 12);
          const ease = 1 - Math.pow(1 - settle, 3);
          const x = a.x + (a.dx?.(ctx) ?? 0) + bodyDx;
          const y = (a.y ?? 430) + (a.dy?.(ctx) ?? 0) * ease + bodyDy;
          const emo0 = resolveEmo(a.emo, ctx.lf, ctx.dur);
          const emoLive: Emo = {
            ...emo0,
            browY: emo0.browY + noise(tt * 0.6, sd) * 0.14 * sw,
            browIn: emo0.browIn + noise(tt * 0.4 + 7, sd) * 0.08 * sw,
            smile: emo0.smile + noise(tt * 0.5 + 3, sd) * 0.05 * sw,
            lid: clamp(emo0.lid + noise(tt * 0.3 + 11, sd) * 0.04 * sw),
          };
          // With one recording for every character, the *picture* has to say who is speaking.
          // The person holding the line gets a touch more light and the listener a touch less.
          const holdsLine = speaking && spkNow !== null;
          const listener = !speaking && spkNow !== null && a.who !== spkNow;
          const lit = holdsLine ? 1.035 : listener ? 0.955 : 1;
          const fade = (a.opacity ?? 1) * (listener ? 0.94 : 1);
          return (
            <g
              key={i}
              transform={`translate(${x} ${y}) rotate(${bodyRot} 0 ${520 * s}) scale(${s * bodyScale})`}
              opacity={fade}
              style={{
                ...(a.blur ? { filter: `blur(${a.blur}px)` } : {}),
                ...(lit !== 1 ? { filter: `${a.blur ? `blur(${a.blur}px) ` : ''}brightness(${lit}) saturate(${holdsLine ? 1.03 : 0.97})` } : {}),
              }}
              clipPath={a.clip ? `url(#${a.clip})` : undefined}
            >
              <Character
                who={a.who}
                uid={`${uid}-a${i}`}
                f={ctx.f}
                emo={emoLive}
                mouth={mouth}
                turn={turn}
                look={look}
                hands={hands}
                outfit={a.outfit}
                child={a.child}
                glow={a.glow}
                seed={a.seed ?? i + 1 + a.who.length}
                sway={a.sway ?? 1}
                noArms={a.noArms}
              />
            </g>
          );
        })}
        {seg.over?.(ctx)}
        {set?.Front && <set.Front f={ctx.f} opt={seg.opt} />}
        {seg.top?.(ctx)}
      </g>
      {!pip && <GradeLayer g={grade} uid={uid} />}
      {seg.screen?.(ctx)}
    </svg>
  );
};

export const speakerOf = (raw: string): Who | null => {
  // NFC: the timeline writes য় as U+09DF, editors write য+়  – they must compare equal (this bug silenced Anwar's mouth)
  const name = raw.normalize('NFC');
  const eq = (a: string) => name === a.normalize('NFC');
  if (eq('আনোয়ার')) return 'anwar';
  if (eq('রাফি')) return 'rafi';
  if (eq('মা')) return 'maa';
  if (eq('নাঈম')) return 'naim';
  if (eq('সোহেল')) return 'sohel';
  if (eq('ম্যানেজার')) return 'manager';
  return null;
};
export { clamp };
