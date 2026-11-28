import React from 'react';
import { clamp, lerp, noise, rand, shade, smooth, Vec } from './util';
import { blinkAt, accents, listenerLife, gestureBeat, idleHandJitter, MOUTH_REST, mouthShape, MouthShape } from './motion';

// ───────────────────────────── Types ─────────────────────────────
export type Who = 'anwar' | 'rafi' | 'maa' | 'naim' | 'sohel' | 'manager';

export interface Emo {
  smile: number; // -1 frown … 1 big smile
  browIn: number; // -1 angry (inner down) … 1 sad/worried (inner up)
  browY: number; // -1 low … 1 raised
  lid: number; // 0 open … 1 closed (droop/squint)
  eyeOpen: number; // eye size multiplier
  mouthBase: number; // resting mouth opening
  blush: number;
  tear: number;
  tilt: number; // head tilt in degrees
  slump: number; // shoulders drop / head forward
}

export const EMO = {
  neutral: { smile: 0.08, browIn: 0, browY: 0, lid: 0, eyeOpen: 1, mouthBase: 0, blush: 0, tear: 0, tilt: 0, slump: 0 },
  happy: { smile: 0.95, browIn: 0, browY: 0.45, lid: 0.12, eyeOpen: 1.03, mouthBase: 0.08, blush: 0.35, tear: 0, tilt: 2, slump: 0 },
  softSmile: { smile: 0.5, browIn: 0.15, browY: 0.1, lid: 0.12, eyeOpen: 1, mouthBase: 0, blush: 0.2, tear: 0, tilt: 1.5, slump: 0 },
  tired: { smile: -0.08, browIn: 0.25, browY: -0.25, lid: 0.42, eyeOpen: 0.95, mouthBase: 0, blush: 0, tear: 0, tilt: -1, slump: 0.7 },
  tiredSmile: { smile: 0.35, browIn: 0.35, browY: -0.1, lid: 0.38, eyeOpen: 0.95, mouthBase: 0, blush: 0, tear: 0, tilt: 0, slump: 0.5 },
  worried: { smile: -0.3, browIn: 0.85, browY: 0.3, lid: 0.05, eyeOpen: 1.1, mouthBase: 0.02, blush: 0, tear: 0, tilt: -2, slump: 0.3 },
  shock: { smile: -0.1, browIn: 0.3, browY: 1, lid: 0, eyeOpen: 1.4, mouthBase: 0.3, blush: 0, tear: 0, tilt: 0, slump: 0 },
  sad: { smile: -0.75, browIn: 1, browY: -0.1, lid: 0.3, eyeOpen: 0.98, mouthBase: 0, blush: 0.1, tear: 0, tilt: -3, slump: 0.8 },
  tearful: { smile: -0.7, browIn: 1, browY: -0.05, lid: 0.28, eyeOpen: 1.02, mouthBase: 0.02, blush: 0.25, tear: 1, tilt: -3, slump: 0.9 },
  hurt: { smile: -0.5, browIn: -0.55, browY: -0.25, lid: 0.18, eyeOpen: 1, mouthBase: 0, blush: 0.1, tear: 0, tilt: 0, slump: 0.4 },
  firm: { smile: -0.12, browIn: -0.45, browY: -0.05, lid: 0.08, eyeOpen: 1, mouthBase: 0, blush: 0, tear: 0, tilt: 0, slump: 0 },
  relief: { smile: 0.42, browIn: 0.3, browY: 0.1, lid: 0.25, eyeOpen: 0.98, mouthBase: 0.02, blush: 0.15, tear: 0, tilt: 1, slump: 0.1 },
  doubt: { smile: -0.2, browIn: -0.2, browY: 0.2, lid: 0.22, eyeOpen: 1, mouthBase: 0, blush: 0, tear: 0, tilt: 3, slump: 0 },
  busy: { smile: -0.25, browIn: -0.6, browY: 0.1, lid: 0, eyeOpen: 1.1, mouthBase: 0.05, blush: 0.15, tear: 0, tilt: 0, slump: 0 },
  sleep: { smile: 0.05, browIn: 0.2, browY: -0.2, lid: 0.96, eyeOpen: 1, mouthBase: 0, blush: 0, tear: 0, tilt: -2, slump: 1 },
  closed: { smile: 0.3, browIn: 0.4, browY: 0, lid: 0.96, eyeOpen: 1, mouthBase: 0, blush: 0.15, tear: 0, tilt: 3, slump: 0.6 },
  wet: { smile: -0.45, browIn: 0.1, browY: -0.15, lid: 0.15, eyeOpen: 1.02, mouthBase: 0, blush: 0.2, tear: 0.45, tilt: 0, slump: 0.5 },
  warm: { smile: 0.3, browIn: 0.5, browY: 0.1, lid: 0.15, eyeOpen: 1, mouthBase: 0, blush: 0.1, tear: 0, tilt: 2, slump: 0.1 },
} satisfies Record<string, Emo>;
export type EmoKey = keyof typeof EMO;

export const mixEmo = (a: Emo, b: Emo, t: number): Emo => {
  const o = {} as Emo;
  (Object.keys(a) as (keyof Emo)[]).forEach((k) => (o[k] = lerp(a[k], b[k], t)));
  return o;
};

export type Grip = 'rest' | 'open' | 'phone' | 'fist' | 'point';
export interface HandSpec {
  x: number;
  y: number;
  grip?: Grip;
  rot?: number; // phone rotation (deg)
  prop?: React.ReactNode; // drawn under the fingers, in world axes at the wrist
  hidden?: boolean;
}

export interface CharProps {
  who: Who;
  uid: string;
  f: number;
  emo: Emo;
  mouth: { open: number; wide: number; energy?: number; phrase?: number; beat?: number };
  turn?: number; // -1 looks left … 1 looks right (head turn)
  look?: Vec; // gaze offset, -1…1
  hands?: { l?: HandSpec; r?: HandSpec };
  outfit?: 'default' | 'clean' | 'home';
  child?: boolean;
  glow?: string;
  seed?: number;
  sway?: number;
  noArms?: boolean;
}

interface Spec {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'quiff' | 'bun' | 'slick' | 'crop' | 'fringe' | 'wavy';
  outfit: 'apron' | 'shirt' | 'saree' | 'tshirt' | 'chef';
  top: string;
  accent: string;
  sleeve: number;
  bags?: boolean;
  stubble?: number;
  mustache?: boolean;
  wrinkles?: boolean;
  grey?: boolean;
  headW?: number;
  eye?: string;
  lips?: string;
  jaw?: number; // lower-face width multiplier
  eyeSc?: number;
  browThick?: number;
  nose?: number;
  glasses?: string;
  beard?: boolean;
  lipThick?: number;
  neck?: number;
  stubbleCol?: string;
}

const SPECS: Record<Who, Spec> = {
  // Anwar — 32, worn-out dishwasher. Long face, strong jaw, heavy brow, stubble, eye-bags.
  anwar: { skin: '#c98d5f', hair: '#14100d', hairStyle: 'short', outfit: 'apron', top: '#2f3138', accent: '#1d1e23', sleeve: 0.34, bags: true, stubble: 0.3, eye: '#2a1a10', headW: 1.0, jaw: 1.1, browThick: 1.35, nose: 1.14, eyeSc: 0.93, lipThick: 1.15 },
  // Rafi — 22, slim bright-eyed kid brother: narrow chin, swept fringe, thin brows, small nose.
  rafi: { skin: '#d6a071', hair: '#1a120d', hairStyle: 'fringe', outfit: 'shirt', top: '#6e7d38', accent: '#566329', sleeve: 0.5, eye: '#2a1a10', headW: 0.9, jaw: 0.8, browThick: 0.72, nose: 0.86, eyeSc: 1.12, lipThick: 0.9 },
  // Maa — 50s, round soft face, grey at the temples, bun, saree.
  maa: { skin: '#bf8659', hair: '#2b2526', hairStyle: 'bun', outfit: 'saree', top: '#8c2f3b', accent: '#d8b05a', sleeve: 0.4, wrinkles: true, grey: true, eye: '#2a1a10', lips: '#8c4a3c', headW: 0.97, jaw: 0.94, lipThick: 1.05 },
  // Naim — the roommate: broad heavy face, full beard, thick neck, mustard tee.
  naim: { skin: '#b27a4e', hair: '#12100e', hairStyle: 'crop', outfit: 'tshirt', top: '#c9a63c', accent: '#a98a2c', sleeve: 0.34, beard: true, mustache: true, eye: '#2a1a10', headW: 1.14, jaw: 1.18, browThick: 1.4, nose: 1.06, eyeSc: 0.9 },
  // Sohel — cheerful friend: round glasses, wavy volume hair, orange shirt.
  sohel: { skin: '#dca677', hair: '#1c140f', hairStyle: 'wavy', outfit: 'shirt', top: '#c9812f', accent: '#97592a', sleeve: 0.45, eye: '#2a1a10', headW: 1.04, jaw: 0.95, glasses: '#1b1b22', eyeSc: 0.96, nose: 0.94 },
  // Manager — older Italian chef: pale, thin moustache, whites.
  manager: { skin: '#e0ab84', hair: '#2a231d', hairStyle: 'slick', outfit: 'chef', top: '#f2efe9', accent: '#b8352f', sleeve: 0.5, mustache: true, headW: 1.07, jaw: 0.96, wrinkles: true, eye: '#3b2a1c', browThick: 1.15 },
};

const OUT = '#2b1a14';

// ───────────────────────────── Hands & arms ─────────────────────────────

const Hand: React.FC<{ spec: HandSpec; skin: string; ang: number; side: 1 | -1 }> = ({ spec, skin, ang, side }) => {
  const grip = spec.grip ?? 'rest';
  const OUT2 = '#3a2014';
  const dark = shade(skin, -0.25);
  if (grip === 'phone') {
    const r = spec.rot ?? 0;
    // Held to the ear: the slab must sit just *above* the wrist, tucked against the head,
    // and never hang down the chest (that was the "phone floating at the waist" bug).
    const atEar = spec.y < 250;
    const ph = atEar ? { w: 46, h: 96, oy: -96 } : { w: 58, h: 116, oy: -112 };
    return (
      <g transform={`translate(${spec.x} ${spec.y}) rotate(${r})`}>
        <g transform={atEar ? 'rotate(-24)' : undefined}>
          <rect x={-ph.w / 2} y={ph.oy} width={ph.w} height={ph.h} rx={9} fill="#16181d" stroke="#050607" strokeWidth={2} />
          <rect x={-ph.w / 2 + 6} y={ph.oy + 6} width={16} height={16} rx={5} fill="#262a31" />
          <circle cx={-ph.w / 2 + 14} cy={ph.oy + 14} r={4} fill="#0a0b0d" />
        </g>
        {/* the hand wrapping the bottom of the phone */}
        <rect x={-26} y={-46} width={52} height={50} rx={16} fill={skin} stroke={OUT} strokeWidth={2.5} />
        {[-34, -24, -14].map((y) => (
          <path key={y} d={`M ${-24} ${y} Q 0 ${y + 4} ${24} ${y}`} stroke={dark} strokeWidth={2} fill="none" />
        ))}
        <ellipse cx={side * 25} cy={-26} rx={9} ry={19} transform={`rotate(${side * -14} ${side * 25} -26)`} fill={skin} stroke={OUT} strokeWidth={2.5} />
      </g>
    );
  }
  return (
    <g transform={`translate(${spec.x} ${spec.y}) rotate(${ang})`}>
      {grip === 'fist' ? (
        <>
          <rect x={-20} y={-6} width={40} height={42} rx={16} fill={skin} stroke={OUT} strokeWidth={2.5} />
          <path d="M -17 14 Q 0 18 17 14 M -17 24 Q 0 28 17 24" stroke={dark} strokeWidth={2} fill="none" />
          <ellipse cx={-side * 20} cy={8} rx={8} ry={16} transform={`rotate(${-side * 20} ${-side * 20} 8)`} fill={skin} stroke={OUT} strokeWidth={2.5} />
        </>
      ) : grip === 'open' ? (
        // open hand: palm + four fingers + a thumb that opposes — reads as a hand at any size
        <>
          <path d="M -20 -10 Q 0 -14 20 -10 L 21 22 Q 0 30 -21 22 Z" fill={skin} stroke={OUT2} strokeWidth={2.5} strokeLinejoin="round" />
          {[-13, -4.5, 4.5, 13].map((x, i) => (
            <g key={i}>
              <rect x={x - 4.2} y={14 - Math.abs(i - 1.5) * 1.5} width={8.4} height={i === 1 || i === 2 ? 34 : 29} rx={4.2} fill={skin} stroke={OUT2} strokeWidth={2} />
              <path d={`M ${x - 2} ${22} L ${x - 2} ${30 - Math.abs(i - 1.5) * 2}`} stroke={dark} strokeWidth={1.6} opacity={0.7} />
            </g>
          ))}
          <path d={`M ${-side * 19} 4 Q ${-side * 34} 10 ${-side * 30} 26 Q ${-side * 24} 30 ${-side * 17} 22 Z`} fill={skin} stroke={OUT2} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M -14 6 Q 0 10 14 6" stroke={dark} strokeWidth={1.8} fill="none" opacity={0.55} />
        </>
      ) : (
        // relaxed / resting hand: soft palm, fingers curled, thumb over the side
        <>
          <path d="M -19 -8 Q 0 -12 19 -8 L 19 26 Q 0 36 -19 26 Z" fill={skin} stroke={OUT2} strokeWidth={2.5} strokeLinejoin="round" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M ${-11 + i * 10} 24 Q ${-9 + i * 10} 34 ${-4 + i * 10} 36`} stroke={dark} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          ))}
          {grip === 'point' && (
            <rect x={-5.5} y={22} width={11} height={54} rx={5.5} fill={skin} stroke={OUT2} strokeWidth={2.2} />
          )}
          <path d={`M ${-side * 18} -2 Q ${-side * 32} 6 ${-side * 27} 21 Q ${-side * 21} 24 ${-side * 15} 17 Z`} fill={skin} stroke={OUT2} strokeWidth={2.2} strokeLinejoin="round" />
        </>
      )}
    </g>
  );
};

const Arm: React.FC<{ S: Vec; T: Vec; side: 1 | -1; skin: string; sleeve: string; sleeveLen: number; hand: HandSpec }> = ({ S, T, side, skin, sleeve, sleeveLen, hand }) => {
  let L1 = 138;
  let L2 = 126;
  const dx = T.x - S.x;
  const dy = T.y - S.y;
  const dist0 = Math.hypot(dx, dy);
  let E: Vec;
  let W: Vec;
  const phoneUp = (hand.grip === 'phone' && T.y < S.y + 110) || (dist0 < 175 && T.y < S.y + 40);
  // A short reach (hand held near the chest) used to fold the 264-unit arm into a full
  // loop, which drew a sleeve *band wrapped around the torso*. Foreshorten instead.
  if (!phoneUp && dist0 < 215) {
    const k = dist0 / (L1 + L2);
    L1 *= k * 1.06;
    L2 *= k * 1.06;
    W = { x: T.x, y: T.y };
    const ux = dx / (dist0 || 1);
    const uy = dy / (dist0 || 1);
    // elbow just off the shoulder-hand line, on the side that stays closest to the body
    E = { x: S.x + ux * L1 - uy * side * 6, y: S.y + uy * L1 + ux * side * 6 };
  } else if (phoneUp) {
    // hand at the ear: elbow drops down and tucks in (upper arm foreshortened) – no chicken-wing
    W = { x: T.x, y: T.y };
    E = { x: T.x + side * 26 + (S.x - T.x) * 0.1, y: Math.max(T.y + 128, S.y + 60) };
    L1 = Math.hypot(E.x - S.x, E.y - S.y);
    L2 = Math.hypot(W.x - E.x, W.y - E.y);
  } else {
    const d = clamp(dist0, 30, L1 + L2 - 3);
    const ux = dx / dist0 || 0;
    const uy = dy / dist0 || 1;
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const px = S.x + ux * a;
    const py = S.y + uy * a;
    const c1 = { x: px - uy * h, y: py + ux * h };
    const c2 = { x: px + uy * h, y: py - ux * h };
    // prefer the elbow that points down and slightly outward
    const score = (c: Vec) => side * (c.x - S.x) * 0.14 + (c.y - S.y) * 1.0;
    E = score(c1) > score(c2) ? c1 : c2;
    W = { x: S.x + ux * d, y: S.y + uy * d };
  }
  const fore = Math.atan2(W.y - E.y, W.x - E.x);
  const ang = (fore * 180) / Math.PI - 90;
  const total = L1 + L2;
  const dist = sleeveLen * total;
  let sx: number, sy: number;
  if (dist <= L1) {
    sx = lerp(S.x, E.x, dist / L1);
    sy = lerp(S.y, E.y, dist / L1);
  } else {
    const k = clamp((dist - L1) / L2);
    sx = lerp(E.x, W.x, k);
    sy = lerp(E.y, W.y, k);
  }
  const sleeveD = dist <= L1 ? `M ${S.x} ${S.y} L ${sx} ${sy}` : `M ${S.x} ${S.y} L ${E.x} ${E.y} L ${sx} ${sy}`;
  return (
    <g data-arm={side}>
      <path d={`M ${S.x} ${S.y} L ${E.x} ${E.y} L ${W.x} ${W.y}`} stroke={OUT} strokeWidth={46} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={`M ${S.x} ${S.y} L ${E.x} ${E.y} L ${W.x} ${W.y}`} stroke={skin} strokeWidth={41} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={sleeveD} stroke={OUT} strokeWidth={60} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={sleeveD} stroke={sleeve} strokeWidth={55} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* a soft highlight down the sleeve so the arm is a limb, not a stripe */}
      <path d={sleeveD} stroke={shade(sleeve, 0.16)} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.55} transform={`translate(${-side * 11} -6)`} />
      {hand.prop}
      {!hand.hidden && <Hand spec={{ ...hand, x: W.x, y: W.y }} skin={skin} ang={ang} side={side} />}
    </g>
  );
};

// ───────────────────────────── Hair ─────────────────────────────
const hairFront = (style: Spec['hairStyle']) => {
  switch (style) {
    // Anwar — short, close-cropped at the sides, slight widow's peak
    case 'short':
      return 'M -101 -8 C -114 -120 -56 -152 0 -152 C 58 -152 114 -120 101 -8 C 99 -44 90 -74 64 -88 C 36 -74 -6 -88 -34 -96 C -60 -86 -86 -66 -101 -8 Z';
    case 'quiff':
      return 'M -101 -10 C -120 -122 -60 -168 4 -170 C 68 -170 118 -122 101 -10 C 98 -50 90 -80 60 -94 C 40 -80 14 -104 -14 -108 C -46 -100 -80 -72 -101 -10 Z';
    // Naim — flat crop with a hard hairline
    case 'crop':
      return 'M -100 -16 C -110 -112 -56 -144 0 -144 C 58 -144 110 -112 100 -16 C 98 -46 88 -64 70 -70 C 30 -66 -30 -68 -70 -70 C -90 -62 -98 -42 -100 -16 Z';
    case 'slick':
      return 'M -99 -18 C -112 -108 -58 -146 0 -146 C 58 -146 112 -108 99 -18 C 97 -52 88 -74 66 -90 C 30 -100 -30 -100 -66 -90 C -88 -74 -97 -52 -99 -18 Z';
    // Rafi — a long fringe swept across the forehead (a completely different silhouette)
    case 'fringe':
      return 'M -107 4 C -130 -126 -62 -180 6 -182 C 78 -182 132 -126 107 4 C 105 -34 100 -58 92 -74 C 74 -40 30 -30 -4 -52 C -26 -14 -62 -2 -88 -6 C -98 -2 -104 0 -107 4 Z';
    // Sohel — soft wavy volume that breaks the outline on both sides
    case 'wavy':
      return 'M -112 2 C -142 -104 -88 -184 -22 -182 C 16 -200 104 -176 114 2 C 110 -42 98 -68 74 -82 C 52 -64 22 -76 2 -94 C -28 -70 -74 -72 -112 2 Z';
    // Maa — hair pulled back tight with a soft centre parting
    case 'bun':
    default:
      return 'M -100 -6 C -112 -112 -56 -150 0 -150 C 56 -150 112 -112 100 -6 C 96 -42 84 -68 56 -86 C 34 -94 10 -92 0 -88 C -10 -92 -34 -94 -56 -86 C -84 -68 -96 -42 -100 -6 Z';
  }
};

// ───────────────────────────── Character ─────────────────────────────
// The face is built in *layers* so it can actually move:
//   head-base (jaw shape) → face shading → features (brows/eyes/nose/mouth/lips) → hair front
// The jaw is part of the head path, so opening the mouth also drops the chin — that is
// what makes a talking face read as talking instead of a sticker with a hole in it.
export const Character: React.FC<CharProps> = ({ who, uid, f, emo, mouth, turn = 0, look = { x: 0, y: 0 }, hands, outfit = 'default', child, glow, seed = 1, sway = 1, noArms }) => {
  const base = SPECS[who];
  const sp: Spec =
    who === 'anwar' && outfit === 'clean'
      ? { ...base, outfit: 'shirt', top: '#5a8dbb', accent: '#46749c', sleeve: 0.5, bags: false, stubble: 0 }
      : who === 'anwar' && outfit === 'home'
      ? { ...base, outfit: 'tshirt', top: '#2c4a7a', accent: '#223a63', sleeve: 0.36 }
      : base;
  const t = f / 30;
  const breath = Math.sin(t * 2.1 + seed);
  const en = mouth.energy ?? 0;
  const bt = mouth.beat ?? 0;
  const phr = mouth.phrase ?? 0;
  const shape: MouthShape = mouth.open > 0.03 || (mouth.energy ?? 0) > 0.1 ? mouthShape(mouth.open, mouth.wide, en) : { ...MOUTH_REST, spread: MOUTH_REST.spread + emo.smile * 0.1 };
  const speaking = shape.jaw > 0.02 || en > 0.14;
  const asleep = emo.lid > 0.9;
  const accent = accents(f, (i) => (mouth as any).op ? (mouth as any).op(i) : mouth.open);

  // ── head + torso motion (accented by the words themselves) ──
  const nodSpeak = speaking ? (bt * 5 + en * 3.4 + accent * 2.6) : 0;
  const ll = listenerLife(f, seed, asleep ? 0.15 : speaking ? 0.25 : 1);
  const nodListen = asleep ? 0 : ll.nod;
  const bobY = breath * 1.8 + noise(t * 0.8, seed) * 1.8 * sway + (nodSpeak + nodListen) * sway;
  const bobX = noise(t * 0.55 + 4, seed) * 4 * sway + (speaking ? noise(t * 1.7 + 2, seed) * 2.6 * en * sway : 0) + ll.shift * 0.35 * sway;
  const headRot = emo.tilt + noise(t * 0.7 + 9, seed) * 1.9 * sway
    + (speaking ? noise(t * 2.6, seed + 3) * 2.2 * en + (seed % 2 ? 1 : -1) * bt * 2.0 : Math.sin(t * 0.5 + seed) * 0.7 * sway)
    + (speaking ? accent * 1.4 : 0)
    - turn * 3;
  const slump = emo.slump * 11;
  // ── blink: deterministic, stressed characters blink faster, sometimes twice ──
  const stress = clamp(emo.lid + Math.max(0, emo.browIn) * 0.35 + (emo.eyeOpen - 1) * 0.4);
  const lid = clamp(Math.max(emo.lid, blinkAt(f, seed, stress)));
  // ── face geometry ──
  const hw = (sp.headW ?? 1) * (child ? 0.86 : 1);
  const turnX = turn * 17;
  const eyeSc = (child ? 1.22 : 1) * (sp.eyeSc ?? 1);
  const eyeRy = 13.5 * emo.eyeOpen * eyeSc;
  const eyeRx = 20 * eyeSc;
  const ex = 37;
  const ey = -4;
  const sIdx = Math.floor(t * (speaking ? 2.6 : 1.5) + seed * 3.1);
  const gx = clamp(look.x + ll.gaze.x) * 7.5 + turn * 3 + (rand(sIdx, seed) - 0.5) * 5;
  const gy = clamp(look.y + ll.gaze.y) * 5 + (rand(sIdx, seed + 9) - 0.5) * 3;
  // ── brows ──
  const browYe = emo.browY + (speaking ? bt * 0.55 + en * 0.12 + accent * 0.2 : 0);
  const browBase = -37 - browYe * 11 - (emo.eyeOpen - 1) * 14;
  const inY = browBase - emo.browIn * 10;
  const outY = browBase + emo.browIn * 4 + 2;
  const browW = (who === 'manager' ? 9 : 7.5) * (sp.browThick ?? 1);

  // ── mouth (viseme driven) ──
  const jawK = shape.jaw;                      // 0…1 chin drop
  const smile = emo.smile;
  const round = shape.round;
  // ── mouth scale ──
  // A mouth that is 45 % of the face width reads as a cartoon shout on every syllable.
  // Keep it inside ~30 % and let the *jaw* carry the size of the vowel instead.
  const MW = (who === 'maa' ? 0.92 : who === 'anwar' ? 0.95 : 0.9);
  const openH = 10 + jawK * 17;
  const w = (18 + shape.spread * 8 + smile * 6) * MW * (1 - round * 0.34);
  const my = 76;
  const corner = my - smile * 8 - round * 1.2 + jawK * 3;
  const upY = my - 1.5 - jawK * 2.5 - smile * 0.9;
  const lowY = my + 4 + Math.max(2.4, openH * jawK) - smile * 1.6;
  const talking = jawK > 0.035;
  const mouthPath = `M ${-w} ${corner} C ${-w * 0.52} ${upY - 2 - round * 2} ${-w * 0.26} ${upY - 3.4} 0 ${upY - 2 - round * 3} C ${w * 0.26} ${upY - 3.4} ${w * 0.52} ${upY - 2 - round * 2} ${w} ${corner} C ${w * 0.52} ${lowY + 2} ${w * 0.26} ${lowY + 4} 0 ${lowY + 3.4} C ${-w * 0.26} ${lowY + 4} ${-w * 0.52} ${lowY + 2} ${-w} ${corner} Z`;
  const closedPath = `M ${-w} ${corner} Q ${-w / 2} ${my + 3 - smile * 6} 0 ${my + 2 - smile * 4} Q ${w / 2} ${my + 3 - smile * 6} ${w} ${corner}`;
  const lipT = sp.lipThick ?? 1;
  const lips = sp.lips ?? '#7a3a33';

  const skin = sp.skin;
  const skinD = shade(skin, -0.18);
  const skinL = shade(skin, 0.14);
  const clipEye = `${uid}-ce`;
  const clipMouth = `${uid}-cm`;
  const clipHead = `${uid}-ch`;
  const gradFace = `${uid}-gf`;
  const gradGlow = `${uid}-gg`;
  const shoulderY = 150;
  const shr = speaking ? bt * 4 : 0;
  const S_l: Vec = { x: -128, y: shoulderY + 30 + slump * 0.5 - shr };
  const S_r: Vec = { x: 128, y: shoulderY + 30 + slump * 0.5 - shr };
  // gestures come in *beats keyed to phrase peaks* (attack → hold → settle), not as a slow drift
  const dom = seed % 2 === 0 ? 1 : -1;
  const gb = gestureBeat(f, seed, clamp(en * 1.1 + phr * 0.5));
  const gest = (side: 1 | -1): HandSpec => {
    const isDom = side === dom;
    const amp = gb.amp * (isDom ? 1 : 0.5) * (speaking || phr > 0.1 ? 1 : 0.35);
    const jit = idleHandJitter(f, seed + side * 7, speaking ? 1 : 1.6);
    const lift = (isDom ? 1 : 0.6) * gb.lift;
    return {
      // hands live at chest height: anything lower disappears behind the tables and beds
      // that sets draw in their Front layer (that is why the hands "vanished")
      x: side * (150 + amp * 26 + lift * 6) + noise(t * 0.9 + side * 5, seed + 1) * 5 + jit.x,
      y: 300 + breath * 3 - amp * (86 + bt * 22) - lift * 20 + noise(t * 1.3 + side * 3, seed + 2) * 4 + jit.y,
      grip: 'rest',
      rot: jit.rot,
    };
  };
  const nearEar = (h: HandSpec) => h.grip === 'phone' && h.y < 220;
  const wob = (h: HandSpec): HandSpec => (nearEar(h) ? { ...h, x: h.x + noise(t * 0.7, seed) * 2.5, y: h.y + noise(t * 0.9 + 3, seed) * 2.5 + (nodSpeak + nodListen) * 0.7 } : h);
  // a wrist never crosses the chest: keep both hands outside the torso silhouette
  const outW = (h: HandSpec, side: 1 | -1): HandSpec => ({ ...h, x: side < 0 ? Math.min(h.x, -116) : Math.max(h.x, 116) });
  const hl = outW(wob(hands?.l ?? gest(-1)), -1);
  const hr = outW(wob(hands?.r ?? gest(1)), 1);
  const torsoSc = child ? 0.82 : 1;
  const jw = (sp.jaw ?? 1) * (1 + jawK * 0.045);        // the chin widens a touch when the jaw drops
  const chinDrop = jawK * 13;
  const headPath = `M -92 -12 C -94 -102 -52 -126 0 -126 C 52 -126 94 -102 92 -12 C ${91 * jw} 40 ${62 * jw} ${104 + chinDrop} ${30 * jw} ${121 + chinDrop} C ${14 * jw} ${127 + chinDrop} ${-14 * jw} ${127 + chinDrop} ${-30 * jw} ${121 + chinDrop} C ${-62 * jw} ${104 + chinDrop} ${-91 * jw} 40 -92 -12 Z`;

  return (
    <g>
      <defs>
        <clipPath id={clipHead}>
          <path d={headPath} />
        </clipPath>
        <linearGradient id={gradFace} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0.02" />
          <stop offset="1" stopColor="#3a1405" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={gradGlow} cx="0.5" cy="0.6" r="0.7">
          <stop offset="0" stopColor={glow ?? '#fff'} stopOpacity="0.17" />
          <stop offset="1" stopColor={glow ?? '#fff'} stopOpacity="0" />
        </radialGradient>
        <clipPath id={clipMouth}>
          <path d={mouthPath} />
        </clipPath>
      </defs>

      {/* ───── body (breathing + weight shift) ───── */}
      <g
        transform={`translate(${bobX * 0.8 + ll.shift * 0.6} ${slump * 0.35 + shr * 0.4}) rotate(${headRot * 0.18 + ll.shoulder * 0.25} 0 420) scale(${torsoSc} ${(1 + breath * 0.012 + en * 0.004) * torsoSc})`}
      >
        {!noArms && <Arm S={S_l} T={{ x: hl.x, y: hl.y }} side={-1} skin={skin} sleeve={sp.outfit === 'saree' ? '#e9dcc0' : sp.top} sleeveLen={sp.sleeve} hand={hl} />}
        <Torso sp={sp} skin={skin} uid={uid} />
        {!noArms && <Arm S={S_r} T={{ x: hr.x, y: hr.y }} side={1} skin={skin} sleeve={sp.outfit === 'saree' ? '#e9dcc0' : sp.top} sleeveLen={sp.sleeve} hand={hr} />}
      </g>
      {/* neck — follows the chin drop so the throat works too */}
      <g transform={`translate(${bobX * 0.4} ${slump * 0.4})`}>
        <path d={`M -42 70 L -44 ${150 - jawK * 4} Q 0 ${176 - jawK * 3} 44 ${150 - jawK * 4} L 42 70 Z`} fill={skinD} stroke={OUT} strokeWidth={2.5} />
        <path d="M -42 70 L 42 70 L 40 112 Q 0 134 -40 112 Z" fill={shade(skin, -0.32)} opacity={0.55} />
        {jawK > 0.2 && <ellipse cx={0} cy={112 - jawK * 6} rx={22} ry={9 + jawK * 5} fill={shade(skin, -0.42)} opacity={jawK * 0.5} />}
      </g>

      {/* ───── head ───── */}
      <g transform={`translate(${bobX} ${bobY + slump}) rotate(${headRot} 0 110)`}>
        <g transform={`scale(${hw * Math.cos(turn * 0.28)} ${child ? 0.92 : 1})`}>
          {/* back hair & bun */}
          {sp.hairStyle === 'bun' && (
            <>
              <circle cx={-turn * 10} cy={-128} r={46} fill={sp.hair} stroke={OUT} strokeWidth={2.5} />
              <path d="M -30 -138 Q 0 -160 30 -138" stroke="#756f6c" strokeWidth={3} fill="none" opacity={0.7} />
            </>
          )}
          <path d="M -96 -20 C -104 -126 -52 -156 0 -156 C 52 -156 104 -126 96 -20 L 90 20 L -90 20 Z" fill={sp.hair} />
          {/* ears */}
          <g>
            <ellipse cx={-92 + turnX * 0.3} cy={6} rx={15} ry={26} fill={skin} stroke={OUT} strokeWidth={2.5} />
            <ellipse cx={-92 + turnX * 0.3} cy={8} rx={7} ry={14} fill={skinD} opacity={0.5} />
            <ellipse cx={92 + turnX * 0.3} cy={6} rx={15} ry={26} fill={skin} stroke={OUT} strokeWidth={2.5} />
            <ellipse cx={92 + turnX * 0.3} cy={8} rx={7} ry={14} fill={skinD} opacity={0.5} />
          </g>
          {/* head base (jaw moves) */}
          <path d={headPath} fill={skin} stroke={OUT} strokeWidth={3} />
          <g clipPath={`url(#${clipHead})`}>
            <rect x={-100} y={-130} width={200} height={270} fill={`url(#${gradFace})`} />
            {/* key light from the upper left, cheek light */}
            <ellipse cx={-48 + turnX * 0.5} cy={34} rx={30} ry={22} fill={skinL} opacity={0.25} />
            <ellipse cx={34 + turnX * 0.5} cy={-46} rx={26} ry={18} fill={skinL} opacity={0.12} />
            {/* jaw shadow (follows the chin) */}
            <path d={`M -92 30 C -80 ${100 + chinDrop * 0.6} -40 ${128 + chinDrop} 0 ${128 + chinDrop} C 40 ${128 + chinDrop} 80 ${100 + chinDrop * 0.6} 92 30 C 70 ${70 + chinDrop * 0.4} 40 ${98 + chinDrop * 0.6} 0 ${98 + chinDrop * 0.6} C -40 ${98 + chinDrop * 0.6} -70 ${70 + chinDrop * 0.4} -92 30 Z`} fill={skinD} opacity={0.35} />
            {sp.stubble ? (
              <path d={`M -90 18 C -84 84 -48 ${118 + chinDrop * 0.7} 0 ${122 + chinDrop * 0.7} C 48 ${118 + chinDrop * 0.7} 84 84 90 18 C 70 52 44 60 0 60 C -44 60 -70 52 -90 18 Z`} fill={sp.stubbleCol ?? '#150d09'} opacity={sp.stubble * 0.5} />
            ) : null}
            {glow && <ellipse cx={0} cy={30} rx={110} ry={110} fill={`url(#${gradGlow})`} />}
            <rect x={-100} y={-100} width={200} height={50} fill="#000" opacity={0.08} />
            {/* nasolabial folds when the mouth is working or the face is sad */}
            {(Math.abs(smile) > 0.3 || jawK > 0.25) && (
              <>
                <path d={`M ${-w - 12} ${my - 16} Q ${-w - 20} ${my + 4} ${-w - 10} ${my + 12}`} stroke={skinD} strokeWidth={2.2} fill="none" opacity={0.35 + jawK * 0.2} />
                <path d={`M ${w + 12} ${my - 16} Q ${w + 20} ${my + 4} ${w + 10} ${my + 12}`} stroke={skinD} strokeWidth={2.2} fill="none" opacity={0.35 + jawK * 0.2} />
              </>
            )}
          </g>

          {/* features, shifted by head-turn */}
          <g transform={`translate(${turnX} 0)`}>
            {/* blush */}
            {emo.blush > 0.02 && (
              <>
                <ellipse cx={-56} cy={44} rx={22} ry={13} fill="#e0524a" opacity={emo.blush * 0.35} />
                <ellipse cx={56} cy={44} rx={22} ry={13} fill="#e0524a" opacity={emo.blush * 0.35} />
              </>
            )}
            {/* eyes */}
            {[-1, 1].map((sd) => {
              const cx = sd * ex;
              const id = `${clipEye}${sd}`;
              return (
                <g key={sd}>
                  <clipPath id={id}>
                    <ellipse cx={cx} cy={ey} rx={eyeRx} ry={Math.max(eyeRy, 1)} />
                  </clipPath>
                  <ellipse cx={cx} cy={ey} rx={eyeRx + 2} ry={Math.max(eyeRy + 2, 1)} fill={skinD} opacity={0.45} />
                  <ellipse cx={cx} cy={ey} rx={eyeRx} ry={Math.max(eyeRy, 1)} fill="#f7f3ec" />
                  <g clipPath={`url(#${id})`}>
                    <circle cx={cx + gx} cy={ey + gy} r={10.5 * eyeSc} fill={sp.eye ?? '#2a1a10'} />
                    <circle cx={cx + gx} cy={ey + gy} r={5.2 * eyeSc} fill="#07050a" />
                    <circle cx={cx + gx - 3.5} cy={ey + gy - 4} r={2.8} fill="#fff" opacity={0.95} />
                    {/* wet, glassy highlight when the character is about to cry */}
                    {emo.tear > 0.2 && <circle cx={cx + gx + 4} cy={ey + gy + 4} r={2.2} fill="#cfe9ff" opacity={emo.tear * 0.8} />}
                    {/* eyelid */}
                    <rect x={cx - eyeRx - 3} y={ey - eyeRy - 4} width={eyeRx * 2 + 6} height={4 + eyeRy * 2 * lid} fill={skin} />
                    <path d={`M ${cx - eyeRx - 3} ${ey - eyeRy + eyeRy * 2 * lid} L ${cx + eyeRx + 3} ${ey - eyeRy + eyeRy * 2 * lid}`} stroke={OUT} strokeWidth={3} />
                  </g>
                  <path d={`M ${cx - eyeRx} ${ey} Q ${cx} ${ey - eyeRy * 2 * (1 - lid * 0.55) + (lid > 0.9 ? eyeRy * 1.4 : 0)} ${cx + eyeRx} ${ey}`} stroke={OUT} strokeWidth={3.4} fill="none" strokeLinecap="round" />
                  {/* lash line — reads at any zoom */}
                  <path d={`M ${cx - eyeRx - 1} ${ey - eyeRy * 0.55} Q ${cx} ${ey - eyeRy * 1.25} ${cx + eyeRx + 1} ${ey - eyeRy * 0.55}`} stroke={OUT} strokeWidth={2.4} fill="none" opacity={0.55} strokeLinecap="round" />
                  {sp.bags && <path d={`M ${cx - 17} ${ey + 20} Q ${cx} ${ey + 28} ${cx + 17} ${ey + 20}`} stroke={skinD} strokeWidth={3.5} fill="none" opacity={0.8} strokeLinecap="round" />}
                  {sp.wrinkles && <path d={`M ${cx - 20} ${ey + 22} Q ${cx} ${ey + 27} ${cx + 20} ${ey + 21}`} stroke={skinD} strokeWidth={2} fill="none" opacity={0.7} />}
                  {emo.tear > 0.05 && (
                    <>
                      <ellipse cx={cx} cy={ey + eyeRy * 0.9} rx={eyeRx * 0.9} ry={3 + emo.tear * 2.5} fill="#bfe3f5" opacity={0.65} />
                      <path
                        d={`M ${cx + sd * 6} ${ey + eyeRy} q ${sd * 3} ${14 + ((f * 0.5) % 40)} ${sd * 1} ${24 + ((f * 0.5) % 40)}`}
                        stroke="#cdeaf7"
                        strokeWidth={3.5}
                        strokeLinecap="round"
                        fill="none"
                        opacity={emo.tear * 0.8 * (1 - ((f * 0.5) % 40) / 52)}
                      />
                    </>
                  )}
                </g>
              );
            })}
            {sp.glasses && (
              <g stroke={sp.glasses} strokeWidth={4.5} fill="none">
                <circle cx={-ex} cy={ey} r={eyeRx + 10} fill="#fff" fillOpacity={0.07} />
                <circle cx={ex} cy={ey} r={eyeRx + 10} fill="#fff" fillOpacity={0.07} />
                <path d={`M ${-ex + eyeRx + 10} ${ey - 4} Q 0 ${ey - 14} ${ex - eyeRx - 10} ${ey - 4}`} />
                <path d={`M ${-ex - eyeRx - 10} ${ey} L -97 ${ey - 5}`} />
                <path d={`M ${ex + eyeRx + 10} ${ey} L 97 ${ey - 5}`} />
                <path d={`M ${-ex - 14} ${ey - 15} Q ${-ex - 4} ${ey - 20} ${-ex + 10} ${ey - 16}`} stroke="#fff" strokeOpacity={0.35} strokeWidth={3} />
              </g>
            )}
            {/* brows */}
            <path d={`M ${-ex - 22} ${outY} Q ${-ex} ${(inY + outY) / 2 - 6} ${-ex + 21} ${inY}`} stroke={sp.hair} strokeWidth={browW} strokeLinecap="round" fill="none" />
            <path d={`M ${ex + 22} ${outY} Q ${ex} ${(inY + outY) / 2 - 6} ${ex - 21} ${inY}`} stroke={sp.hair} strokeWidth={browW} strokeLinecap="round" fill="none" />
            {/* nose */}
            <g transform={`translate(0 20) scale(${sp.nose ?? 1}) translate(0 -20)`}>
              <path d={`M ${turn * 4} -2 C ${-4 + turn * 4} 22 -15 32 -10 38 C -5 44 5 44 10 38 C 14 32 4 22 ${5 + turn * 4} -2`} stroke={skinD} strokeWidth={3.2} fill="none" strokeLinecap="round" />
              <ellipse cx={-6 + turn * 3} cy={39} rx={3} ry={2} fill="#3a1e12" opacity={0.5} />
              <ellipse cx={6 + turn * 3} cy={39} rx={3} ry={2} fill="#3a1e12" opacity={0.5} />
              <ellipse cx={-3 + turn * 3} cy={24} rx={4} ry={9} fill={skinL} opacity={0.35} />
            </g>
            {sp.wrinkles && (
              <>
                <path d="M -34 52 Q -38 66 -30 80" stroke={skinD} strokeWidth={2.2} fill="none" opacity={0.7} />
                <path d="M 34 52 Q 38 66 30 80" stroke={skinD} strokeWidth={2.2} fill="none" opacity={0.7} />
                <path d="M -40 -64 Q 0 -70 40 -64 M -34 -76 Q 0 -80 34 -76" stroke={skinD} strokeWidth={2} fill="none" opacity={0.4} />
              </>
            )}
            {/* beard (under the mouth, so the lips still read) */}
            {sp.beard && (
              <g>
                <path d={`M -93 10 C -92 98 -52 ${136 + chinDrop * 0.6} 0 ${138 + chinDrop * 0.6} C 52 ${136 + chinDrop * 0.6} 92 98 93 10 C 78 40 62 52 48 64 C 30 52 -30 52 -48 64 C -62 52 -78 40 -93 10 Z`} fill={shade(sp.hair, 0.14)} opacity={0.96} />
                {/* the moustache over the upper lip: never drawn across the mouth opening */}
                <path d={`M ${-w - 13} ${my - 2} Q 0 ${my - 20} ${w + 13} ${my - 2} Q 0 ${my + 1 + jawK * 3} ${-w - 13} ${my - 2} Z`} fill={shade(sp.hair, 0.14)} opacity={0.95} />
                {/* patches either side of the mouth (safe when the jaw is open) */}
                <path d={`M ${-w - 18} ${my - 1} Q ${-w - 30} ${my + 13} ${-w - 18} ${my + 24} Q ${-w - 10} ${my + 20} ${-w - 9} ${my - 1} Z`} fill={shade(sp.hair, 0.14)} opacity={0.92} />
                <path d={`M ${w + 18} ${my - 1} Q ${w + 30} ${my + 13} ${w + 18} ${my + 24} Q ${w + 10} ${my + 20} ${w + 9} ${my - 1} Z`} fill={shade(sp.hair, 0.14)} opacity={0.92} />
              </g>
            )}
            {/* ── mouth ── */}
            {/* the lip surround: keeps the mouth readable against a beard or deep shading */}
            <ellipse cx={0} cy={my + 1.5} rx={w * 1.32} ry={7 + jawK * 5} fill={skin} opacity={0.92} />
            {talking ? (
              <g>
                <path d={mouthPath} fill="#33141a" />
                <g clipPath={`url(#${clipMouth})`}>
                  {/* upper teeth */}
                  {shape.teeth > 0.1 && <rect x={-w * 0.78} y={upY - 0.5} width={w * 1.56} height={2 + shape.teeth * 5.5} fill="#e9e2d2" rx={1.6} />}
                  {/* tongue */}
                  <ellipse cx={0} cy={lowY + 1 - shape.tongue * 5} rx={w * (0.34 + shape.tongue * 0.14)} ry={3.4 + shape.tongue * 6 + jawK * 2} fill="#8e5257" opacity={0.92} />
                  {/* lower lip highlight */}
                  <ellipse cx={0} cy={lowY - 2.4} rx={w * 0.5} ry={2.4} fill="#a85f63" opacity={0.4} />
                  {/* dark back of the mouth for depth */}
                  <ellipse cx={0} cy={upY + (lowY - upY) * 0.34} rx={w * 0.55} ry={2 + jawK * 4} fill="#22090c" opacity={0.7} />
                </g>
                {/* lips — a single outline, plus the lower-lip body so it has weight */}
                <path d={mouthPath} stroke={shade(lips, -0.12)} strokeWidth={2.0 * lipT} fill="none" strokeLinejoin="round" />
                <path d={`M ${-w * 0.88} ${lowY - 1} Q 0 ${lowY + 2.6} ${w * 0.88} ${lowY - 1} Q 0 ${lowY + 0.4} ${-w * 0.88} ${lowY - 1} Z`} fill={shade(lips, -0.05)} opacity={0.6} />
              </g>
            ) : (
              <g>
                {/* pressed / smiling lips — one line, a hint of philtrum above it */}
                <path d={`M -2.5 ${my - 11} Q 0 ${my - 13.5} 2.5 ${my - 11}`} stroke={skinD} strokeWidth={1.8} fill="none" opacity={0.45} />
                <path d={closedPath} stroke={lips} strokeWidth={3.0 * lipT} fill="none" strokeLinecap="round" opacity={0.95} />
                {shape.lower > 0.02 && <path d={mouthPath} fill="#3d1214" opacity={clamp(shape.lower * 3)} />}
                {smile < -0.05 && <path d={`M ${-w * 0.35} ${my + 12} Q 0 ${my + 17} ${w * 0.35} ${my + 12}`} stroke={skinD} strokeWidth={2.5} fill="none" opacity={0.4} />}
                {smile > 0.5 && (
                  <>
                    <circle cx={-w - 6} cy={corner + 1} r={2.6} fill={skinD} opacity={0.3} />
                    <circle cx={w + 6} cy={corner + 1} r={2.6} fill={skinD} opacity={0.3} />
                  </>
                )}
              </g>
            )}
            {sp.mustache && !sp.beard && (
              <path d={`M ${-w - 6} ${my - 7} C ${-w * 0.4} ${my - 24} -4 ${my - 20} 0 ${my - 11} C 4 ${my - 20} ${w * 0.4} ${my - 24} ${w + 6} ${my - 7} C ${w * 0.5} ${my - 14} 6 ${my - 8} 0 ${my - 8} C -6 ${my - 8} ${-w * 0.5} ${my - 14} ${-w - 6} ${my - 7} Z`} fill={sp.hair} />
            )}
          </g>

          {/* hair (front) */}
          <path d={hairFront(sp.hairStyle)} fill={sp.hair} stroke="#000" strokeOpacity={0.5} strokeWidth={1.5} />
          {sp.grey && (
            <path d="M -96 -12 C -90 -70 -60 -96 -40 -100 M 96 -12 C 90 -70 60 -96 40 -100" stroke="#8a8582" strokeWidth={5} fill="none" opacity={0.75} />
          )}
          <path d="M -58 -118 Q -20 -140 24 -134" stroke="#fff" strokeWidth={4} opacity={0.12} fill="none" strokeLinecap="round" />
          {/* saree veil */}
          {sp.outfit === 'saree' && (
            <g>
              <path d="M -112 70 C -126 -60 -92 -150 0 -158 C 92 -150 126 -60 112 70 C 108 20 98 -40 78 -76 C 40 -100 -40 -100 -78 -76 C -98 -40 -108 20 -112 70 Z" fill={sp.top} stroke={OUT} strokeWidth={2.5} />
              <path d="M -104 64 C -118 -56 -86 -144 0 -150 C 86 -144 118 -56 104 64" stroke={sp.accent} strokeWidth={4} fill="none" />
            </g>
          )}
        </g>
      </g>
    </g>
  );
};

// ───────────────────────────── Torso / outfits ─────────────────────────────
const Torso: React.FC<{ sp: Spec; skin: string; uid: string }> = ({ sp, skin, uid }) => {
  const body = 'M -74 128 C -126 136 -170 162 -180 240 L -190 560 L 190 560 L 180 240 C 170 162 126 136 74 128 Q 0 160 -74 128 Z';
  const topD = shade(sp.top, -0.28);
  const clip = `${uid}-tc`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <path d={body} />
        </clipPath>
      </defs>
      <path d={body} fill={sp.outfit === 'saree' ? '#eadfc6' : sp.top} stroke={OUT} strokeWidth={3} />
      <g clipPath={`url(#${clip})`}>
        {/* shoulder shading */}
        <path d="M 60 130 C 130 140 176 170 184 260 L 190 560 L 120 560 C 130 400 120 250 60 130 Z" fill="#000" opacity={0.14} />
        <path d="M -60 134 C -110 150 -150 186 -156 260 L -160 560 L -190 560 L -180 240 C -170 162 -126 136 -74 128 Z" fill="#fff" opacity={0.06} />
        {sp.outfit === 'tshirt' && (
          <>
            <path d="M -66 128 Q 0 170 66 128 L 54 120 Q 0 150 -54 120 Z" fill={topD} />
            <path d="M -48 280 Q 0 296 48 280" stroke={topD} strokeWidth={3} fill="none" opacity={0.35} />
          </>
        )}
        {sp.outfit === 'shirt' && (
          <>
            <path d="M -62 126 L -8 196 L -4 130 Z M 62 126 L 8 196 L 4 130 Z" fill={shade(sp.top, 0.2)} stroke={OUT} strokeWidth={2} />
            <path d="M 0 190 L 0 560" stroke={topD} strokeWidth={3} />
            {[230, 300, 370, 440].map((y) => (
              <circle key={y} cx={9} cy={y} r={4} fill={shade(sp.top, 0.45)} />
            ))}
            <path d="M -150 200 L -150 560 M -100 200 L -100 560 M 100 200 L 100 560 M 150 200 L 150 560" stroke={topD} strokeWidth={2} opacity={0.25} />
          </>
        )}
        {sp.outfit === 'apron' && (
          <>
            <path d="M -70 128 Q 0 160 70 128 L -4 126 Z" fill={skin} opacity={0} />
            <path d="M -62 126 Q 0 168 62 126 L 54 118 Q 0 150 -54 118 Z" fill="#40434c" />
            {/* apron bib */}
            <path d="M -84 250 L -58 130 L -44 132 L -50 250 Z M 84 250 L 58 130 L 44 132 L 50 250 Z" fill={sp.accent} stroke={OUT} strokeWidth={2} opacity={0} />
            <path d="M -96 560 L -92 260 Q -88 236 -52 232 L 52 232 Q 88 236 92 260 L 96 560 Z" fill={sp.accent} stroke={OUT} strokeWidth={3} />
            <path d="M -52 232 L -66 134 M 52 232 L 66 134" stroke={sp.accent} strokeWidth={14} strokeLinecap="round" />
            <path d="M -52 232 L -66 134 M 52 232 L 66 134" stroke={OUT} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
            <rect x={-40} y={340} width={80} height={52} rx={6} fill="#2b2d34" stroke={OUT} strokeWidth={2} />
            <ellipse cx={-30} cy={312} rx={16} ry={8} fill="#fff" opacity={0.18} />
            <path d="M -70 300 Q -50 296 -30 308 M 60 400 Q 70 420 62 450" stroke="#6a7c8a" strokeWidth={4} opacity={0.35} fill="none" />
          </>
        )}
        {sp.outfit === 'chef' && (
          <>
            <path d="M -62 126 Q 0 168 62 126 L 54 118 Q 0 150 -54 118 Z" fill="#e5e1d9" />
            <path d="M -6 130 L -50 190 L 0 240 L 50 190 L 6 130 Z" fill={sp.accent} stroke={OUT} strokeWidth={2} />
            <path d="M -2 240 L -2 560 M 14 240 L 14 560" stroke="#cfcac0" strokeWidth={3} />
            {[270, 330, 390].map((y) => (
              <g key={y}>
                <circle cx={-30} cy={y} r={6} fill="#d2cdc3" stroke="#a49f94" strokeWidth={2} />
                <circle cx={30} cy={y} r={6} fill="#d2cdc3" stroke="#a49f94" strokeWidth={2} />
              </g>
            ))}
            <path d="M -176 300 Q -100 330 -60 300" stroke="#c9c4ba" strokeWidth={3} fill="none" />
          </>
        )}
        {sp.outfit === 'saree' && (
          <>
            {/* blouse neckline */}
            <path d="M -64 126 Q 0 176 64 126 L 52 120 Q 0 156 -52 120 Z" fill="#cbb892" />
            {/* saree body + pallu draped across */}
            <path d="M -190 560 L -184 250 C -120 230 -30 250 40 330 C 90 380 140 420 190 430 L 190 560 Z" fill={sp.top} stroke={OUT} strokeWidth={2.5} />
            <path d="M -66 126 C -40 200 40 300 150 330 L 190 300 L 190 220 C 150 160 110 136 74 128 C 60 150 30 160 -20 150 Z" fill={sp.top} stroke={OUT} strokeWidth={2.5} />
            <path d="M -66 128 C -40 204 40 304 150 334" stroke={sp.accent} strokeWidth={9} fill="none" />
            <path d="M -50 128 C -26 200 46 292 140 322" stroke={shade(sp.top, -0.35)} strokeWidth={3} fill="none" />
            <path d="M -184 330 C -110 310 -20 330 50 410 C 110 470 150 480 190 484" stroke={sp.accent} strokeWidth={8} fill="none" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} d={`M ${-170 + i * 52} 560 Q ${-160 + i * 52} 440 ${-150 + i * 52} 340`} stroke="#000" strokeWidth={3} opacity={0.12} fill="none" />
            ))}
          </>
        )}
      </g>
      <path d={body} fill="none" stroke={OUT} strokeWidth={3} />
    </g>
  );
};
export { smooth };
