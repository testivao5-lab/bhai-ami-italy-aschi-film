import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import timeline from './data/timeline.json';
import { clamp, noise, rand } from './art/util';

// ───────────────────────────── edit model ─────────────────────────────
// A cut is a *decision*, not a default. Long, quiet narration shots dissolve into each
// other; dialogue volleys snap-cut (which is what makes conversation feel like
// conversation); a phone call gets a tiny whip so the two rooms feel connected;
// and only a real scene change is allowed to go through black.
type Kind = 'cut' | 'dissolve' | 'dip' | 'whip' | 'flash' | 'scene';

interface Trans {
  at: number;
  kind: Kind;
  len: number;
}

const KINDS: Record<Kind, number> = { cut: 0, dissolve: 16, dip: 26, whip: 8, flash: 5, scene: 20 };

const build = (): Trans[] => {
  const shots = timeline.shots;
  const out: Trans[] = [];
  const crossCutShots = new Set(['01.05', '01.06', '01.07', '01.09', '01.10', '01.14', '01.15', '02.10', '02.11', '02.12', '02.13', '02.14', '02.15', '02.16', '02.17', '02.18', '03.03', '03.04', '03.05', '03.11', '03.12', '03.13', '03.14', '05.02', '05.03', '05.04', '05.07', '05.08', '05.09', '05.10', '05.11', '05.12', '05.13', '05.15', '05.16', '06.04', '06.05', '06.06', '06.07', '06.09', '06.10', '08.11', '08.12', '08.13', '08.14']);
  for (let i = 1; i < shots.length; i++) {
    const prev = shots[i - 1];
    const cur = shots[i];
    const at = cur.from;
    if (prev.scene !== cur.scene) {
      out.push({ at, kind: 'scene', len: KINDS.scene });
      continue;
    }
    // a phone-call volley: quick whip, so the two rooms read as one continuous call
    if (crossCutShots.has(prev.id) && crossCutShots.has(cur.id)) {
      out.push({ at, kind: 'whip', len: KINDS.whip });
      continue;
    }
    const prevLong = prev.dur / timeline.fps > 3.2;
    const curLong = cur.dur / timeline.fps > 3.2;
    const prevNarr = !prev.speaker;
    const curNarr = !cur.speaker;
    if (prevNarr && curNarr && prevLong && curLong && rand(i, 3) > 0.55) {
      out.push({ at, kind: 'dissolve', len: KINDS.dissolve });
    } else if (cur.id === '07.07' || cur.id === '02.06' || cur.id === '08.04') {
      out.push({ at, kind: 'flash', len: KINDS.flash }); // a photograph snapping into being
    } else if (prevNarr && prevLong && rand(i, 7) > 0.72) {
      out.push({ at, kind: 'dissolve', len: KINDS.dissolve });
    } else {
      out.push({ at, kind: 'cut', len: 0 });
    }
  }
  return out;
};

const TRANS = build();

/** how far into (or out of) a transition are we? 0 = untouched frame */
const influence = (f: number, t: Trans) => {
  if (t.len === 0) return 0;
  const half = t.len / 2;
  const d = Math.abs(f - t.at);
  return d < half ? 1 - d / half : 0;
};

// ───────────────────────────── renderer ─────────────────────────────
export const Transitions: React.FC = () => {
  const f = useCurrentFrame();
  let black = 0;
  let white = 0;
  let pushX = 0;
  let pushY = 0;
  let blur = 0;
  let flashO = 0;
  for (const t of TRANS) {
    const k = influence(f, t);
    if (k <= 0) continue;
    const before = f < t.at;
    if (t.kind === 'scene') {
      // ease through black, never a linear 50 % grey
      black = Math.max(black, before ? 1 - Math.pow(1 - k, 0.7) : Math.pow(k, 1.4));
    } else if (t.kind === 'dip') {
      black = Math.max(black, k * 0.85);
    } else if (t.kind === 'whip') {
      const dir = before ? -1 : 1;
      const s = Math.sin(k * Math.PI) * 1.0;
      pushX = Math.max(pushX, dir * s * 130);
      blur = Math.max(blur, Math.sin(k * Math.PI) * 9);
    } else if (t.kind === 'flash') {
      flashO = Math.max(flashO, Math.sin(k * Math.PI) * 0.55);
      white = Math.max(white, Math.sin(k * Math.PI) * 0.22);
    } else if (t.kind === 'dissolve') {
      // handled by the picture itself (see DissolveVeil)
      white = Math.max(white, Math.sin(k * Math.PI) * 0.05);
    }
  }
  return (
    <>
      {/* motion-blurred whip: the two frames smear together */}
      {pushX !== 0 && (
        <AbsoluteFill style={{ background: 'rgba(0,0,0,0.001)', pointerEvents: 'none' }} />
      )}
      {flashO > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flashO, pointerEvents: 'none' }} />}
      {white > 0 && <AbsoluteFill style={{ background: '#fff', opacity: white, pointerEvents: 'none' }} />}
      {black > 0 && <AbsoluteFill style={{ background: '#000', opacity: black, pointerEvents: 'none' }} />}
      {blur > 0.2 && <AbsoluteFill style={{ backdropFilter: `blur(${blur}px)`, pointerEvents: 'none' }} />}
    </>
  );
};

/** camera push/whip offset, exported so the shot wrapper can apply it */
export const transitionPush = (f: number) => {
  let x = 0;
  let y = 0;
  for (const t of TRANS) {
    const k = influence(f, t);
    if (k <= 0 || t.kind !== 'whip') continue;
    const dir = f < t.at ? -1 : 1;
    x += dir * Math.sin(k * Math.PI) * 130;
    y += (rand(t.at, 5) - 0.5) * 30 * Math.sin(k * Math.PI);
  }
  return { x, y };
};

export const transitionList = TRANS;

// ───────────────────────────── dissolve veil ─────────────────────────────
// A true cross-dissolve needs both pictures. Cheaper and visually identical at these
// lengths: hold the outgoing frame's "ghost" as a soft grain-lifted veil.
export const DissolveVeil: React.FC = () => {
  const f = useCurrentFrame();
  let o = 0;
  for (const t of TRANS) {
    if (t.kind !== 'dissolve') continue;
    const k = influence(f, t);
    if (k > 0) o = Math.max(o, Math.sin(k * Math.PI) * 0.5);
  }
  if (o <= 0) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <filter id="softveil">
            <feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves={2} seed={Math.floor(f / 3)} result="n" />
            <feColorMatrix in="n" type="saturate" values="0" result="g" />
            <feComponentTransfer in="g" result="g2">
              <feFuncA type="linear" slope="0.55" intercept="0" />
            </feComponentTransfer>
          </filter>
        </defs>
        <rect width={1920} height={1080} filter="url(#softveil)" opacity={o * 0.35} fill="#cfc6bb" />
      </svg>
    </AbsoluteFill>
  );
};
