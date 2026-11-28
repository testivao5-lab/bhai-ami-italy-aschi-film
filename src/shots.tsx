import React from 'react';
import timeline from './data/timeline.json';
import { ActorSpec, Cam, Ctx, Seg, StageView, W, H } from './art/Stage';
import { EmoKey, HandSpec } from './art/Character';
import { kitchenSet, naplesSet, naplesMorningSet, restFrontSet, BgPerson } from './art/sets1';
import { flatSet, flatNightSet, teaSet, rafiRoomSet, maaRoomSet, houseSet, voidSet } from './art/sets2';
import { Bokeh, CallScreen, CameraScreen, ChatScreen, FeedScreen, FONT, graphemes, Ledger, Msg, NotifScreen, OldPhoto, MiniScene, Phone } from './art/ui';
import { clamp, easeInOut, easeOut, lerp, smooth } from './art/util';

// ───────────────────────── helpers ─────────────────────────
const cam = (x: number, y: number, z: number, x1?: number, y1?: number, z1?: number, ease?: Cam['ease']): Cam => ({ x, y, z, x1, y1, z1, ease });
type KF = Array<[number, EmoKey]>;
const kf = (...a: KF): KF => a;
const shotInfo = (id: string) => (timeline.shots as any[]).find((s) => s.id === id)!;
const cueOf = (id: string): string => shotInfo(id).cue;
const durOf = (id: string): number => shotInfo(id).dur;

const earR: HandSpec = { x: 126, y: 92, grip: 'phone', rot: -5 };
const earL: HandSpec = { x: -126, y: 92, grip: 'phone', rot: 5 };
const viewR = (x = 70, y = 290): HandSpec => ({ x, y, grip: 'phone', rot: 6 });
const viewL = (x = -70, y = 290): HandSpec => ({ x, y, grip: 'phone', rot: -6 });

const plate = (x: number, y: number, r = 70) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse rx={r} ry={r * 0.28} fill="#f4f1ea" stroke="#9c978c" strokeWidth={3} />
    <ellipse rx={r * 0.64} ry={r * 0.17} fill="#e5e0d4" />
  </g>
);
const sponge = (x: number, y: number) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x={-32} y={-14} width={64} height={34} rx={9} fill="#f0d34a" stroke="#a88a1a" strokeWidth={3} />
    <rect x={-32} y={0} width={64} height={16} rx={5} fill="#3fa05a" />
    {[-20, 0, 18, 30].map((dx, i) => (
      <circle key={i} cx={dx} cy={-18 - (i % 2) * 6} r={7 + (i % 3) * 2} fill="#fff" opacity={0.85} />
    ))}
  </g>
);
const washL = (c: Ctx): HandSpec => {
  const x = -95 + Math.sin(c.f * 0.19) * 10;
  const y = 352 + Math.cos(c.f * 0.19) * 5;
  return { x, y, grip: 'open', prop: plate(x + 4, y + 16, 80) };
};
const washR = (c: Ctx): HandSpec => {
  const x = 62 + Math.cos(c.f * 0.33) * 26;
  const y = 362 + Math.sin(c.f * 0.33) * 7;
  return { x, y, grip: 'fist', prop: sponge(x, y + 10) };
};
const holdPlate: HandSpec = { x: -92, y: 330, grip: 'open', prop: plate(-88, 346, 80) };

const AK = 850; // Anwar in the kitchen
const kitchenAnwar = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'anwar', x: AK, y: 450, hands: { l: washL, r: washR }, emo: 'tired', look: { x: 0, y: 0.8 }, ...o });
const kitchenCall = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'anwar', x: AK, y: 450, hands: { l: holdPlate, r: earR }, emo: 'tired', look: { x: 0.1, y: 0 }, ...o });
const kc = (z: number, z1?: number, y = 500): Cam => cam(AK, y, z, AK, y, z1);

const RX = 940; // Rafi in his room
const rafiCall = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'rafi', x: RX, y: 450, hands: { r: earR, l: (c: Ctx) => ({ x: -190 + Math.sin(c.f * 0.13) * 14, y: 150 + Math.sin(c.f * 0.21) * 22, grip: 'open' }) }, emo: 'happy', turn: -0.12, ...o });
const roomSeg = (actors: ActorSpec[], camera: Cam, extra: Partial<Seg> = {}): Seg => ({ set: rafiRoomSet, opt: { variant: 'rafi' }, actors, cam: camera, ...extra });
const kitchenSeg = (actors: ActorSpec[], camera: Cam, extra: Partial<Seg> = {}): Seg => ({ set: kitchenSet, actors, cam: camera, ...extra });

// bed positions in the Naples flat
const AX = 1550;
const NX = 340;
const atHome = (a: ActorSpec): ActorSpec => (a.who === 'anwar' && !a.outfit ? { ...a, outfit: 'home' } : a);
const flatSeg = (actors: ActorSpec[], camera: Cam, night = false, extra: Partial<Seg> = {}): Seg => ({ set: night ? flatNightSet : flatSet, opt: { night }, actors: actors.map(atHome), cam: camera, ...extra });

// tea stall
const TR = 640;
const TS = 1090;
const teaSeg = (actors: ActorSpec[], camera: Cam, extra: Partial<Seg> = {}): Seg => ({ set: teaSet, actors, cam: camera, ...extra });
const rafiTea = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'rafi', x: TR, y: 470, turn: 0.25, look: { x: 0.5, y: 0 }, emo: 'happy', ...o });
const sohelTea = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'sohel', x: TS, y: 470, turn: -0.3, look: { x: -0.5, y: 0 }, emo: 'happy', ...o });

// back-of-head silhouette for over-the-shoulder shots
const BackHead: React.FC<{ x: number; y: number; s: number; blur?: number }> = ({ x, y, s, blur = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} style={blur ? { filter: `blur(${blur}px)` } : undefined}>
    <path d="M -190 560 L -180 240 C -170 162 -126 136 -74 128 L 74 128 C 126 136 170 162 180 240 L 190 560 Z" fill="#2f3138" stroke="#14100d" strokeWidth={3} />
    <path d="M -96 560 L -92 260 Q -88 236 -52 232 L 52 232 Q 88 236 92 260 L 96 560 Z" fill="#1d1e23" />
    <rect x={-44} y={70} width={88} height={80} fill="#9c6a45" />
    <ellipse cx={-96} cy={6} rx={14} ry={24} fill="#b07a50" />
    <ellipse cx={96} cy={6} rx={14} ry={24} fill="#b07a50" />
    <path d="M -100 10 C -118 -120 -60 -160 0 -160 C 60 -160 118 -120 100 10 C 96 60 50 84 0 84 C -50 84 -96 60 -100 10 Z" fill="#14100d" />
    <path d="M -60 -120 Q -10 -150 40 -130" stroke="#fff" strokeWidth={4} opacity={0.1} fill="none" />
  </g>
);

// ───────────────────────── insert-shot helpers ─────────────────────────
const phoneInsert = (screen: (c: Ctx) => React.ReactNode, o: { cam?: Cam; rot?: number; vibrate?: boolean; light?: string; colors?: string[]; until?: number; s?: number } = {}): Seg => ({
  cam: o.cam ?? cam(960, 540, 1.1),
  until: o.until,
  grade: { vig: 0.5 },
  under: (c) => <Bokeh f={c.f} colors={o.colors} />,
  over: (c) => (
    <Phone id="ph" x={960 + (o.vibrate ? Math.sin(c.f * 2.6) * 6 : 0)} y={540 + (o.vibrate ? Math.cos(c.f * 2.1) * 3 : 0)} rot={(o.rot ?? 0) + (o.vibrate ? Math.sin(c.f * 2.2) * 0.8 : 0)} s={o.s ?? 1} light={o.light}>
      {screen(c)}
    </Phone>
  ),
});

const chatSeg = (id: string, title: string, who: 'rafi' | 'anwar' | 'maa' | 'agent', build: (dur: number) => Msg[], o: { cam?: Cam; until?: number; speedFrac?: number } = {}): Seg =>
  phoneInsert(
    (c) => {
      const msgs = build(c.dur);
      const last = [...msgs].reverse().find((m) => m.type);
      const total = last ? graphemes(last.text ?? '').length : 40;
      const speed = total / (c.dur * (o.speedFrac ?? 0.8) * 3);
      return <ChatScreen f={c.lf} id="chat" title={title} who={who} msgs={msgs} typeSpeed={speed} />;
    },
    { cam: o.cam, until: o.until }
  );

const PIP_W = 520;
const PIP_H = 292;
const pipOf = (seg: Seg) => (c: Ctx) => (
  <g transform={`translate(${W - PIP_W - 48} 48)`}>
    <rect x={-6} y={-6} width={PIP_W + 12} height={PIP_H + 12} rx={22} fill="#000" opacity={0.55} />
    <clipPath id="pipclip">
      <rect width={PIP_W} height={PIP_H} rx={18} />
    </clipPath>
    <g clipPath="url(#pipclip)">
      <g transform={`scale(${PIP_W / W})`}>
        <StageView seg={seg} ctx={c} uid="pip" pip />
      </g>
    </g>
    <rect width={PIP_W} height={PIP_H} rx={18} fill="none" stroke="#fff" strokeOpacity={0.65} strokeWidth={3} />
    <circle cx={26} cy={26} r={7} fill="#39c36b" />
  </g>
);

// PIP views used in the video-call scene
const pipRafi = (o: Partial<ActorSpec> = {}): Seg => ({ set: rafiRoomSet, opt: { variant: 'rafi' }, cam: cam(940, 470, 2.0), actors: [{ who: 'rafi', x: 940, y: 450, emo: 'happy', look: 'cam', ...o }] });
const pipAnwar = (o: Partial<ActorSpec> = {}): Seg => ({ set: flatSet, opt: { night: false }, cam: cam(AX, 470, 2.0), actors: [{ who: 'anwar', x: AX, y: 450, emo: 'tired', look: 'cam', outfit: 'home', ...o }] });

const glowBlue = '#8fc4ff';
const bob = (c: Ctx) => Math.abs(Math.sin(c.f * 0.3)) * 7;

// ───────────────────────── the shot table ─────────────────────────
export const SHOTS: Record<string, Seg[]> = {};

// ═════════ SCENE 01 — kitchen, the call ═════════
SHOTS['01.01'] = [
  {
    set: naplesSet,
    opt: { night: true },
    cam: cam(960, 600, 1.0, 1000, 640, 1.28),
    grade: { vig: 0.6 },
    screen: (c) => {
      const a = easeOut(c.lf / 20) * (1 - clamp((c.lf - c.dur + 14) / 14));
      return (
        <g opacity={a * 0.96}>
          <rect x={0} y={760} width={W} height={200} fill="#000" opacity={0.0} />
          <text x={W / 2} y={190} fontSize={110} textAnchor="middle" fill="#fff6dc" fontFamily={FONT} fontWeight={700} style={{ filter: 'drop-shadow(0 6px 24px #000)' }}>
            ভাই, আমি ইতালি আসতেছি!
          </text>
          <text x={W / 2} y={262} fontSize={38} textAnchor="middle" fill="#ffd79a" fontFamily={FONT} letterSpacing={10}>
            নেপলস, ইতালি
          </text>
        </g>
      );
    },
  },
];
SHOTS['01.02'] = [
  kitchenSeg([kitchenAnwar()], cam(960, 560, 0.95, 900, 540, 1.12), { until: 0.3 }),
  // the rest of the kitchen is alive: a cook at the pass, plates being stacked
  kitchenSeg([kitchenAnwar({ speak: false }), { who: 'manager', x: 1370, y: 470, s: 1.1, turn: -0.6, emo: 'busy', look: { x: -1, y: 0 }, hands: { r: (c: Ctx) => ({ x: 190 + Math.sin(c.f * 0.2) * 14, y: 150 + Math.cos(c.f * 0.25) * 30, grip: 'open' }) } }], cam(1180, 560, 1.25, 1150, 545, 1.35), { until: 0.55 }),
  kitchenSeg([kitchenAnwar()], cam(1050, 540, 1.3, AK + 40, 520, 1.85), {}),
];
SHOTS['01.03'] = [
  kitchenSeg([kitchenAnwar()], kc(1.6, 1.8), { until: 0.45 }),
  kitchenSeg([kitchenAnwar({ hands: { l: holdPlate, r: (c) => ({ x: 60 - smooth(c.p * 3) * 0, y: lerp(360, 290, easeOut(c.p * 3)), grip: 'phone', rot: 6 }) }, emo: 'tired', look: { x: 0, y: 0.9 }, glow: glowBlue })], kc(1.8, 2.3), { until: 0.7 }),
  phoneInsert((c) => <CallScreen f={c.lf} name="RAFI" id="cs" />, { vibrate: true, cam: cam(960, 540, 1.15) }),
];
SHOTS['01.04'] = [phoneInsert((c) => <CallScreen f={c.lf} name="RAFI" id="cs" />, { vibrate: true, cam: cam(960, 300, 1.7, 960, 330, 1.95), colors: ['#5c8aff', '#ffb35c'] })];
SHOTS['01.05'] = [roomSeg([rafiCall({ emo: 'happy', look: 'cam' })], cam(RX + 40, 470, 2.1, RX + 30, 465, 2.35))];
SHOTS['01.06'] = [kitchenSeg([kitchenCall({ emo: kf([0, 'tired'], [0.3, 'worried']), turn: -0.2 })], kc(2.5, 2.7, 470))];
SHOTS['01.07'] = [roomSeg([rafiCall({ emo: 'happy', look: 'cam' })], cam(RX + 40, 470, 2.1, RX + 20, 470, 2.7))];
SHOTS['01.08'] = [
  kitchenSeg([kitchenCall({ emo: 'tired' })], cam(AK - 90, 820, 3.4, AK - 90, 780, 3.0), { until: 0.45, blurBg: 3 }),
  kitchenSeg([kitchenCall({ emo: kf([0, 'tired'], [0.2, 'shock']), look: { x: 0, y: 0.3 } })], kc(2.4, 2.7, 470)),
];
SHOTS['01.09'] = [kitchenSeg([kitchenCall({ emo: kf([0, 'shock'], [0.5, 'worried']), turn: -0.15, look: 'cam' })], kc(2.5, 2.7, 470))];
SHOTS['01.10'] = [
  roomSeg([rafiCall({ emo: 'happy', look: 'cam', turn: -0.1 })], cam(RX + 60, 480, 1.9, RX + 20, 470, 2.5), { until: 0.24 }),
  // "আর শোন, তোর রেস্টুরেন্টে আমার একটা কাজ রাখিস" — he counts the plan on his fingers
  roomSeg(
    [
      rafiCall({
        emo: 'happy',
        look: 'cam',
        hands: {
          r: earR,
          l: (c: Ctx) => {
            const n = Math.floor(clamp((c.p - 0.24) / 0.5) * 3);
            const tick = smooth((clamp((c.p - 0.24) / 0.5) * 3) % 1);
            return { x: -120 + n * 18 + Math.sin(c.f * 0.4) * 3, y: 250 - tick * 40, grip: n % 2 ? 'point' : 'fist' };
          },
        },
      }),
    ],
    cam(RX + 30, 470, 2.2, RX + 30, 470, 2.45),
    { until: 0.62 }
  ),
  // the dream itself: two brothers, one little restaurant
  {
    set: restFrontSet,
    actors: [
      { who: 'anwar', x: 700, y: 450, s: 0.9, outfit: 'clean', emo: 'happy', look: { x: -0.5, y: 0 }, hands: { l: { x: -150, y: 330, grip: 'rest' }, r: { x: 150, y: 330, grip: 'rest' } } },
      { who: 'rafi', x: 1160, y: 460, s: 1.12, emo: 'happy', look: 'cam', hands: { l: { x: -140, y: 320, grip: 'rest' }, r: { x: 150, y: 300, grip: 'open' } } },
    ],
    cam: cam(1000, 520, 1.16, 1020, 500, 1.03),
    grade: { glow: '#ffe6b0', glowOp: 0.3, vig: 0.35, sat: 1.08, bright: 1.06 },
    until: 0.82,
  },
  roomSeg([rafiCall({ emo: 'kf' in {} ? 'happy' : kf([0, 'happy'], [0.6, 'softSmile']), look: 'cam' })], cam(RX + 40, 470, 2.6, RX + 40, 470, 2.8)),
];
SHOTS['01.11'] = [kitchenSeg([kitchenCall({ emo: kf([0, 'worried'], [0.5, 'tired']), look: { x: 0.3, y: 0.6 } })], kc(3.6, 4.1, 460), { blurBg: 7 })];
SHOTS['01.12'] = [
  kitchenSeg(
    [{ who: 'manager', x: 1290, y: 450, s: 1.12, turn: -0.5, emo: 'busy', look: { x: -0.8, y: 0 }, hands: { r: (c: Ctx) => ({ x: 200 + Math.sin(c.f * 0.4) * 12, y: 130 + Math.cos(c.f * 0.4) * 24, grip: 'open' }), l: { x: -165, y: 250, grip: 'point' } } }],
    cam(1040, 520, 1.95, 1060, 520, 2.1),
    { top: () => <BackHead x={640} y={600} s={1.55} blur={3} />, blurBg: 2 }
  ),
];
SHOTS['01.13'] = [kitchenSeg([kitchenCall({ emo: 'worried', turn: (c: Ctx) => -0.7 * smooth(c.p * 2), look: { x: -0.7, y: 0.2 } })], kc(2.0, 2.3, 480))];
SHOTS['01.14'] = [kitchenSeg([kitchenCall({ emo: 'worried', turn: -0.3, look: 'cam' })], kc(2.7, 2.9, 470))];
SHOTS['01.15'] = [roomSeg([rafiCall({ emo: 'softSmile', look: 'cam' })], cam(RX + 40, 470, 2.3, RX + 40, 470, 2.4))];
SHOTS['01.16'] = [kitchenSeg([kitchenCall({ emo: kf([0, 'worried'], [0.5, 'hurt']), look: { x: 0, y: 0.5 } })], kc(3.8, 4.4, 465), { blurBg: 7 })];
SHOTS['01.17'] = [
  kitchenSeg([{ who: 'manager', x: 1290, y: 450, s: 1.12, turn: -0.5, emo: 'busy', look: { x: -0.8, y: 0 }, hands: { r: (c: Ctx) => ({ x: 200 + Math.sin(c.f * 0.5) * 16, y: 140 + Math.cos(c.f * 0.5) * 30, grip: 'open' }), l: { x: -165, y: 250, grip: 'point' } } }], cam(1400, 520, 2.7, 1350, 505, 2.1), { until: 0.93 }),
  kitchenSeg([kitchenCall({ emo: 'worried', turn: 0.35, look: { x: 0.9, y: 0 } })], kc(2.0, 2.2, 480)),
];
SHOTS['01.18'] = [
  kitchenSeg([kitchenCall({ emo: kf([0, 'worried'], [0.7, 'tired']), look: { x: 0, y: 0.3 }, speak: false })], kc(1.9, 3.1, 470), { until: 0.19 }),
  roomSeg(
    [{ who: 'rafi', x: RX, y: 450, emo: 'happy', look: { x: 0.2, y: 0.1 }, hands: { l: { x: -130, y: 330, grip: 'open' }, r: { x: 130, y: 330, grip: 'open' } } }],
    cam(RX, 500, 1.5, RX, 480, 1.9),
    { until: 0.38 }
  ),
  {
    set: restFrontSet,
    actors: [{ who: 'anwar', x: 900, y: 450, outfit: 'clean', emo: 'happy', look: 'cam', hands: { l: { x: -150, y: 330, grip: 'rest' }, r: { x: 150, y: 330, grip: 'rest' } } }],
    cam: cam(900, 520, 1.5, 900, 480, 2.2),
    until: 0.62,
  },
  kitchenSeg([kitchenAnwar({ emo: kf([0, 'tired'], [0.5, 'sad']), look: { x: 0, y: 0.8 } })], kc(1.5, 3.3, 480), { until: 0.88 }),
  kitchenSeg([kitchenAnwar({ emo: 'sad', look: { x: 0, y: 0.8 } })], kc(3.3, 3.8, 465), { blurBg: 8 }),
];

// ═════════ SCENE 02 — the flat, the photo ═════════
SHOTS['02.01'] = [{ set: naplesMorningSet, opt: { night: false }, cam: cam(930, 780, 1.25, 960, 560, 1.05) }];
SHOTS['02.02'] = [
  flatSeg(
    [
      { who: 'naim', x: NX, y: 470, emo: 'sleep', speak: false, sway: 0.4 },
      {
        who: 'anwar',
        x: AX,
        y: 450,
        emo: kf([0, 'sleep'], [0.18, 'closed'], [0.34, 'tired'], [0.6, 'tiredSmile']),
        look: { x: 0, y: -0.1 },
        turn: (c: Ctx) => -0.15 + 0.15 * smooth((c.p - 0.3) * 2),
        dy: (c) => (1 - easeInOut((c.p - 0.12) / 0.5)) * 120,
        hands: {
          l: (c: Ctx) => ({ x: -100, y: 360 - 40 * smooth((c.p - 0.35) * 2), grip: 'rest' }),
          // rubs his face as he sits up
          r: (c: Ctx) => {
            const k = smooth((c.p - 0.42) / 0.25) * (1 - smooth((c.p - 0.72) / 0.28));
            return { x: lerp(100, 46, k) + Math.sin(c.f * 0.5) * 6 * k, y: lerp(360, 30, k) + Math.cos(c.f * 0.4) * 8 * k, grip: 'open' };
          },
        },
        speak: false,
      },
    ],
    cam(AX - 60, 520, 1.7, AX - 60, 500, 1.9)
  ),
];
SHOTS['02.03'] = [
  // pan across the two beds, the little kitchen, the laundry on the line
  flatSeg(
    [
      { who: 'naim', x: NX, y: 520, emo: 'sleep', speak: false, sway: 0.4 },
      { who: 'anwar', x: AX, y: 450, emo: 'tired', look: { x: -0.3, y: 0.3 }, hands: { l: { x: -100, y: 360, grip: 'rest' }, r: { x: 100, y: 360, grip: 'rest' } } },
    ],
    cam(420, 570, 1.35, 1120, 560, 1.3, 'lin'),
    false,
    { until: 0.55 }
  ),
  // the window: the neighbour's wall, the laundry, the light
  flatSeg([], cam(1125, 330, 2.4, 1125, 355, 2.1), false, { until: 0.75, blurBg: 0 }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'tired', look: { x: -0.3, y: 0.3 }, hands: { l: { x: -100, y: 360, grip: 'rest' }, r: { x: 100, y: 360, grip: 'rest' } } }], cam(AX - 40, 520, 1.6, AX - 20, 505, 2.0)),
];
SHOTS['02.04'] = [
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'tired', look: { x: 0, y: 0.9 }, glow: glowBlue, hands: { r: (c: Ctx) => ({ x: 70, y: lerp(380, 290, easeOut(c.p * 2.5)), grip: 'phone', rot: 6 }) } }], cam(AX, 520, 1.9, AX, 510, 2.1)),
];
SHOTS['02.05'] = [
  phoneInsert((c) => <FeedScreen f={c.lf} id="feed" caption="নিজের জায়গায় নিজের মতো করে কাজ করার আনন্দই আলাদা।" />, { cam: cam(960, 540, 1.1, 960, 470, 1.35), colors: ['#5c8aff', '#ffffff'] }),
];
SHOTS['02.06'] = [
  {
    set: restFrontSet,
    actors: [{ who: 'anwar', x: 900, y: 450, outfit: 'clean', emo: kf([0, 'softSmile'], [0.3, 'happy']), look: 'cam', hands: { l: { x: -150, y: 330, grip: 'rest' }, r: { x: 150, y: 330, grip: 'rest' } } }],
    cam: cam(900, 520, 1.45, 900, 500, 1.65),
    until: 0.55,
    screen: (c) => <rect width={W} height={H} fill="#fff" opacity={clamp(1 - c.lf / 6) * 0.9} />,
  },
  phoneInsert((c) => <FeedScreen f={c.lf + 20} id="feed" caption="নিজের জায়গায় নিজের মতো করে কাজ করার আনন্দই আলাদা।" />, { cam: cam(960, 400, 1.65, 960, 420, 1.85), colors: ['#5c8aff', '#ffffff'] }),
];
SHOTS['02.07'] = [
  {
    set: restFrontSet,
    actors: [{ who: 'anwar', x: 900, y: 450, outfit: 'clean', emo: 'happy', look: 'cam', hands: { l: { x: -150, y: 330, grip: 'rest' }, r: { x: 150, y: 330, grip: 'rest' } } }],
    cam: cam(900, 470, 3.1, 900, 470, 3.3),
    until: 0.5,
  },
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'happy'], [0.3, 'tired']), look: 'cam' }], cam(AX, 470, 3.3, AX, 470, 3.2)),
];
SHOTS['02.08'] = [
  {
    set: restFrontSet,
    actors: [{ who: 'anwar', x: 900, y: 450, outfit: 'clean', emo: kf([0, 'happy'], [0.5, 'softSmile']), look: 'cam' }],
    cam: cam(900, 470, 3.2, 900, 470, 3.0),
    until: 0.4,
  },
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'softSmile'], [0.3, 'tired']), look: { x: 0, y: 0.2 } }], cam(AX, 470, 3.0, AX, 470, 3.2)),
];
SHOTS['02.09'] = [
  {
    set: restFrontSet,
    actors: [{ who: 'anwar', x: 900, y: 450, outfit: 'clean', emo: 'happy', look: 'cam' }],
    cam: cam(900, 480, 2.6, 900, 540, 1.3),
    until: 0.3,
  },
  {
    set: restFrontSet,
    actors: [
      {
        who: 'anwar',
        x: 1000,
        y: 450,
        emo: 'tired',
        turn: (c: Ctx) => 0.5 * smooth(c.p * 5),
        look: { x: 0.8, y: 0.2 },
        dx: (c) => easeInOut((c.p - 0.15) / 0.85) * 520,
        dy: (c) => (c.p > 0.15 ? bob(c) : 0),
        hands: {
          l: (c) => ({ x: -110, y: 300, grip: 'open', prop: plate(-104, 316, 78) }),
          r: (c) => ({ x: 110, y: 300, grip: 'open', prop: <>{plate(104, 316, 78)}{plate(104, 300, 78)}</> }),
        },
      },
    ],
    cam: cam(900, 540, 1.3, 1250, 560, 1.45),
  },
];
SHOTS['02.10'] = [
  flatSeg(
    [
      {
        who: 'naim',
        x: NX,
        y: 450,
        emo: kf([0, 'sleep'], [0.1, 'closed'], [0.26, 'doubt'], [0.55, 'warm']),
        turn: 0.35,
        look: { x: 0.9, y: 0 },
        dy: (c: Ctx) => (1 - easeInOut(c.p / 0.35)) * 90,
        hands: {
          // scratches the back of his neck, then lets the hand drop
          l: (c: Ctx) => {
            const k = smooth((c.p - 0.18) / 0.2) * (1 - smooth((c.p - 0.6) / 0.3));
            return { x: lerp(-100, -104, k) + Math.sin(c.f * 0.6) * 7 * k, y: lerp(360, 60, k) + Math.cos(c.f * 0.5) * 10 * k, grip: 'open' };
          },
          r: { x: 100, y: 360, grip: 'rest' },
        },
      },
    ],
    cam(NX + 30, 500, 2.2, NX + 40, 500, 2.4)
  ),
];
SHOTS['02.11'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'tired', turn: -0.25, look: { x: -0.7, y: 0.1 }, hands: { r: viewR(60, 370) } }], cam(AX, 500, 2.2, AX, 500, 2.4))];
SHOTS['02.12'] = [flatSeg([{ who: 'naim', x: NX, y: 450, emo: 'doubt', turn: 0.35, look: { x: 0.9, y: 0 } }], cam(NX + 30, 500, 2.5, NX + 40, 500, 2.6))];
SHOTS['02.13'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'tired'], [0.4, 'sad']), turn: -0.2, look: { x: -0.2, y: 0.9 } }], cam(AX, 500, 2.4, AX, 500, 2.6))];
SHOTS['02.14'] = [flatSeg([{ who: 'naim', x: NX, y: 450, emo: 'warm', turn: 0.35, look: { x: 0.9, y: 0 } }], cam(NX + 30, 500, 2.3, NX + 40, 500, 2.4))];
SHOTS['02.15'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'sad'], [0.5, 'hurt']), turn: -0.3, look: { x: -0.9, y: 0 } }], cam(AX, 500, 2.5, AX, 500, 2.9))];
SHOTS['02.16'] = [flatSeg([{ who: 'naim', x: NX, y: 450, emo: kf([0, 'warm'], [0.3, 'shock'], [0.7, 'doubt']), turn: 0.35, look: { x: 0.9, y: 0 } }], cam(NX + 30, 500, 2.4, NX + 40, 500, 2.6))];
SHOTS['02.17'] = [
  flatSeg(
    [
      {
        who: 'anwar',
        x: AX,
        y: 450,
        emo: kf([0, 'tired'], [0.55, 'sad']),
        turn: -0.3,
        look: (c: Ctx) => ({ x: -0.8 + Math.sin(c.f * 0.03) * 0.15, y: 0.3 }),
        hands: {
          l: (c: Ctx) => ({ x: -26 + Math.sin(c.f * 0.16) * 4, y: 350 + Math.cos(c.f * 0.11) * 3, grip: 'fist' }),
          r: (c: Ctx) => ({ x: 30 - Math.sin(c.f * 0.19 + 1) * 4, y: 352 + Math.sin(c.f * 0.13) * 3, grip: 'fist' }),
        },
      },
    ],
    cam(AX - 10, 520, 1.8, AX - 10, 500, 2.4)
  ),  // Naim, on the other bed, says nothing — that silence is the answer
  flatSeg(
    [
      { who: 'anwar', x: AX - 260, y: 450, emo: 'sad', turn: -0.2, look: { x: -0.6, y: 0.4 }, speak: false },
      { who: 'naim', x: NX, y: 470, emo: 'neutral', look: { x: 0.6, y: 0.2 }, hands: { l: { x: -90, y: 350, grip: 'rest' }, r: { x: 90, y: 350, grip: 'rest' } } },
    ],
    cam(NX + 60, 490, 2.2, NX + 40, 480, 2.5),
    false,
    { until: 0.82 }
  ),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0.7, 'sad'], [0.9, 'tired']), turn: -0.1, look: { x: -0.1, y: 0.75 }, hands: { l: { x: -100, y: 355, grip: 'rest' }, r: { x: 100, y: 355, grip: 'rest' } } }], cam(AX, 545, 1.5, AX, 530, 1.8)),
];
SHOTS['02.18'] = [flatSeg([{ who: 'naim', x: NX, y: 450, emo: 'firm', turn: 0.35, look: { x: 0.9, y: 0 } }], cam(NX + 30, 500, 2.6, NX + 40, 500, 2.9))];
SHOTS['02.19'] = [
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'sad', turn: -0.7, look: { x: -0.9, y: -0.1 } }], cam(AX, 500, 2.0, AX - 100, 460, 2.2), false, { until: 0.45 }),
  flatSeg([], cam(1125, 345, 2.6, 1125, 345, 2.3)),
];

// ═════════ SCENE 03 — the tea stall ═════════
SHOTS['03.01'] = [
  teaSeg(
    [
      rafiTea({ emo: 'softSmile', hands: { r: viewR(60, 330) } }),
      sohelTea({ emo: 'happy' }),
    ],
    cam(960, 540, 1.0, 900, 520, 1.15)
  ),
];
SHOTS['03.02'] = [teaSeg([rafiTea({ emo: 'happy', hands: { r: viewR(60, 330) }, glow: glowBlue, look: { x: 0.2, y: 0.8 } }), sohelTea({ emo: 'happy' })], cam(870, 530, 1.5, 860, 520, 1.65))];
const cup = (x: number, y: number, raise = 0) => (
  <g transform={`translate(${x} ${y - raise})`}>
    <path d="M -20 -14 L -15 16 Q 0 22 15 16 L 20 -14 Z" fill="#efe6d2" stroke="#9a8b73" strokeWidth={2.5} />
    <path d="M -17 -6 Q 0 -2 17 -6 L 16 12 Q 0 17 -16 12 Z" fill="#b5763f" opacity={0.85} />
    <ellipse cx={0} cy={-14} rx={20} ry={6} fill="#f7f1e3" stroke="#9a8b73" strokeWidth={2.5} />
    <ellipse cx={0} cy={-14} rx={14} ry={4} fill="#8a5228" />
  </g>
);
const sip = (c: Ctx, lift = 1) => ({ x: 64 + Math.sin(c.f * 0.07) * 6, y: 300 - lift * (34 + Math.sin(c.f * 0.05) * 10), grip: 'fist' as const, prop: cup(64, 292, 0) });
SHOTS['03.03'] = [
  teaSeg(
    [
      sohelTea({ emo: 'happy', look: { x: -0.6, y: 0.5 }, hands: { r: (c: Ctx) => sip(c, 0), l: { x: -150, y: 350, grip: 'rest' } } }),
      rafiTea({ emo: 'happy', hands: { r: viewR(60, 330) } }),
    ],
    cam(TS - 20, 500, 2.2, TS - 20, 500, 2.4)
  ),
];
SHOTS['03.04'] = [
  teaSeg(
    [
      rafiTea({
        emo: kf([0, 'happy'], [0.4, 'softSmile']),
        look: { x: 0.6, y: -0.1 },
        // points at his own chest on "আমিও দাঁড়ায়া যামু"
        hands: { r: (c: Ctx) => ({ x: lerp(120, 40, smooth((c.p - 0.45) / 0.25)), y: lerp(330, 260, smooth((c.p - 0.45) / 0.25)), grip: 'fist' }), l: { x: -150, y: 350, grip: 'rest' } },
      }),
      sohelTea({ hands: { r: (c: Ctx) => sip(c, 0.4) } }),
    ],
    cam(TR + 20, 500, 2.2, TR + 20, 495, 2.45)
  ),
];
SHOTS['03.05'] = [
  teaSeg(
    [
      sohelTea({
        emo: 'happy',
        hands: {
          r: (c) => ({ x: 120, y: lerp(300, 150, easeOut(c.p * 2)), grip: 'fist', prop: <g transform={`translate(120 ${lerp(300, 150, easeOut(c.p * 2)) - 8})`}><path d="M -20 -30 L -15 12 H 15 L 20 -30 Z" fill="#e6f0f2" opacity={0.9} stroke="#6a8a96" strokeWidth={3} /><rect x={-17} y={-14} width={34} height={22} fill="#b8672e" opacity={0.9} /></g> }),
        },
      }),
      rafiTea(),
    ],
    cam(TS - 10, 500, 2.0, TS - 10, 500, 2.2)
  ),
];
SHOTS['03.06'] = [teaSeg([rafiTea({ emo: kf([0, 'happy'], [0.6, 'softSmile']), look: { x: 0.3, y: 0.1 } }), sohelTea()], cam(TR + 10, 480, 3.2, TR + 10, 480, 3.5))];
SHOTS['03.07'] = [teaSeg([rafiTea({ emo: kf([0, 'softSmile'], [0.5, 'neutral']), look: { x: 0, y: 0.9 }, hands: { r: viewR(50, 330) }, glow: glowBlue }), sohelTea()], cam(TR + 10, 520, 2.2, TR + 10, 520, 2.5))];
SHOTS['03.08'] = [
  chatSeg('03.08', 'ভিসা এজেন্ট', 'agent', (d) => [{ side: 'in', text: cueOf('03.08'), at: 12, type: true }], { cam: cam(960, 470, 1.16, 960, 500, 1.26), speedFrac: 0.8, until: 1 }),
  // the amount, as it lands on him: "বাকি টাকা"
  {
    cam: cam(960, 540, 1.1, 960, 540, 1.25),
    grade: { vig: 0.6, tint: '#ff9a6a', tintOp: 0.10 },
    under: (c) => <Bokeh f={c.f} colors={['#ff8f5c', '#5c8aff']} base="#20161a" />,
    over: (c) => (
      <g opacity={Math.min(1, c.lf / 12)}>
        <text x={960} y={470} fontSize={74} textAnchor="middle" fill="#ffd9c0" fontFamily={FONT} fontWeight={700}>
          বাকি টাকা
        </text>
        <text x={960} y={560} fontSize={132} textAnchor="middle" fill="#fff4e2" fontFamily={FONT} fontWeight={700}>
          ১,৫০,০০০ ৳
        </text>
        <text x={960} y={640} fontSize={34} textAnchor="middle" fill="#ffb894" fontFamily={FONT} letterSpacing={6}>
          আগামীকালের মধ্যে
        </text>
      </g>
    ),
    until: 0.92,
  },
  teaSeg([rafiTea({ emo: kf([0, 'worried'], [0.5, 'shock']), look: { x: 0, y: 0.95 }, hands: { r: viewR(56, 320) }, glow: glowBlue })], cam(TR + 30, 470, 2.6, TR + 30, 465, 2.9)),
];
SHOTS['03.09'] = [teaSeg([rafiTea({ emo: kf([0, 'softSmile'], [0.35, 'worried']), look: { x: 0, y: 0.9 }, hands: { r: viewR(50, 330) }, glow: glowBlue }), sohelTea()], cam(TR + 10, 490, 3.0, TR + 10, 490, 3.3))];
SHOTS['03.10'] = [
  {
    cam: cam(960, 540, 1.1, 960, 540, 1.28),
    grade: { vig: 0.5 },
    under: (c) => <Bokeh f={c.f} colors={['#c9a05c', '#8a5a3a']} base="#2a1f16" />,
    over: (c) => <Ledger f={c.lf} point={Math.min(3, Math.floor(c.lf / 20))} rows={[['আত্মীয়ের কাছ থেকে', '৫০,০০০'], ['মামার কাছ থেকে', '৪০,০০০'], ['বন্ধুর কাছ থেকে', '৩০,০০০'], ['সমিতি থেকে', '৩০,০০০'], ['মোট', '১,৫০,০০০']]} />,
  },
];
SHOTS['03.11'] = [teaSeg([sohelTea({ emo: 'doubt', look: { x: -0.7, y: 0 } }), rafiTea({ emo: 'worried' })], cam(TS - 20, 500, 2.1, TS - 20, 500, 2.3))];
SHOTS['03.12'] = [teaSeg([rafiTea({ emo: kf([0, 'worried'], [0.5, 'sad']), look: { x: 0.2, y: 0.6 }, hands: { r: viewR(60, 360) } }), sohelTea({ emo: 'doubt' })], cam(TR + 10, 500, 2.2, TR + 10, 500, 2.4))];
SHOTS['03.13'] = [teaSeg([sohelTea({ emo: 'doubt', look: { x: -0.7, y: 0 } }), rafiTea({ emo: 'worried' })], cam(TS - 20, 500, 2.3, TS - 20, 500, 2.5))];
SHOTS['03.14'] = [teaSeg([rafiTea({ emo: kf([0, 'softSmile'], [0.6, 'worried']), look: { x: 0, y: 0.9 }, hands: { r: viewR(50, 330) }, glow: glowBlue }), sohelTea()], cam(TR + 10, 500, 2.4, TR + 10, 500, 2.6))];
SHOTS['03.15'] = [
  phoneInsert((c) => <FeedScreen f={c.lf + 40} id="feed" caption="নিজের জায়গায় নিজের মতো করে কাজ করার আনন্দই আলাদা।" />, { cam: cam(960, 420, 1.5, 960, 430, 1.75), colors: ['#5c8aff', '#ffffff'], until: 0.45 }),
  teaSeg([rafiTea({ emo: kf([0, 'softSmile'], [0.5, 'worried']), look: { x: 0, y: 0.5 }, glow: glowBlue, turn: 0.1 }), sohelTea()], cam(TR + 10, 480, 2.7, TR + 10, 480, 3.4), { blurBg: 2 }),
];

// ═════════ SCENE 04 — mother on the phone ═════════
const maaSeg = (actors: ActorSpec[], camera: Cam, extra: Partial<Seg> = {}): Seg => ({ set: maaRoomSet, opt: { variant: 'maa', evening: true }, actors, cam: camera, ...extra });
const MX = 1100;
const maaCall = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'maa', x: MX, y: 450, turn: 0.18, hands: { l: earL, r: { x: 120, y: 350, grip: 'rest' } }, emo: 'warm', look: 'cam', ...o });
const anwarNight = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'anwar', x: AX, y: 450, hands: { r: earR, l: { x: -100, y: 360, grip: 'rest' } }, emo: 'tired', ...o });
SHOTS['04.01'] = [
  flatSeg(
    [
      { who: 'naim', x: NX, y: 520, emo: 'sleep', speak: false, sway: 0.4 },
      {
        who: 'anwar',
        x: AX,
        y: 450,
        emo: 'tired',
        look: { x: -0.1, y: 0.6 },
        turn: (c: Ctx) => (c.p < 0.6 ? -0.3 : 0),
        dx: (c) => -520 * (1 - easeInOut(c.p / 0.6)),
        dy: (c) => (c.p < 0.6 ? bob(c) : lerp(0, 0, 1)),
        hands: { l: { x: -100, y: 360, grip: 'rest' }, r: (c) => (c.p > 0.75 ? { ...earR } : { x: 100, y: 360, grip: 'rest' }) },
      },
    ],
    cam(1250, 540, 1.3, AX - 20, 520, 1.5),
    true
  ),
];
SHOTS['04.02'] = [
  maaSeg([maaCall({ emo: kf([0, 'warm'], [0.5, 'happy']) })], cam(MX + 120, 540, 1.25, MX + 40, 500, 1.75), { until: 0.5 }),
  maaSeg([maaCall({ emo: kf([0.5, 'happy'], [0.8, 'warm']), turn: 0.1, hands: { l: earL, r: (c: Ctx) => ({ x: 120 + Math.sin(c.f * 0.12) * 8, y: 350 - 30 * smooth((c.p - 0.5) / 0.3), grip: 'open' }) } })], cam(MX + 20, 470, 2.5, MX + 20, 465, 2.7), {}),
];
SHOTS['04.03'] = [flatSeg([anwarNight({ emo: 'worried', turn: -0.25, look: 'cam' })], cam(AX, 490, 2.4, AX, 490, 2.6), true)];
SHOTS['04.04'] = [maaSeg([maaCall({ emo: kf([0, 'warm'], [0.4, 'happy']) })], cam(MX + 30, 480, 2.2, MX + 30, 480, 2.4))];
SHOTS['04.05'] = [
  flatSeg([anwarNight({ emo: kf([0, 'tired'], [0.3, 'worried']), look: { x: -0.2, y: 0.4 }, turn: -0.25, speak: false })], cam(AX, 500, 1.9, AX, 495, 2.3), true, { until: 0.22 }),
  // the eyes: he is about to say the thing he has never said
  flatSeg([anwarNight({ emo: kf([0.2, 'worried'], [0.6, 'wet']), look: (c: Ctx) => ({ x: -0.1, y: 0.15 + Math.sin(c.f * 0.05) * 0.1 }), turn: -0.18, speak: false })], cam(AX, 445, 3.1, AX, 440, 3.4), true, { until: 0.56 }),
  // he looks away, jaw working — the phone still held, screen down
  flatSeg([anwarNight({ emo: kf([0.55, 'wet'], [0.85, 'sad']), look: { x: 0.5, y: 0.5 }, turn: 0.3, speak: false, hands: { l: { x: -100, y: 355, grip: 'fist' }, r: (c: Ctx) => ({ x: 60 - 30 * smooth((c.p - 0.55) / 0.3), y: 340 + 20 * smooth((c.p - 0.55) / 0.3), grip: 'phone', rot: 70 + 40 * smooth((c.p - 0.55) / 0.3) }) } })], cam(AX, 490, 2.6, AX, 490, 2.9), true, { until: 0.8 }),
  flatSeg([anwarNight({ emo: 'sad', look: { x: 0, y: 0.8 }, turn: -0.1, speak: false })], cam(AX, 520, 2.2, AX, 520, 2.0), true),
];
SHOTS['04.06'] = [flatSeg([anwarNight({ emo: kf([0, 'sad'], [0.5, 'firm']), turn: -0.25, look: 'cam' })], cam(AX, 490, 2.6, AX, 490, 2.8), true)];
SHOTS['04.07'] = [maaSeg([maaCall({ emo: 'worried' })], cam(MX + 30, 480, 2.4, MX + 30, 480, 2.6))];
SHOTS['04.08'] = [
  // he says the thing he has been carrying: close, then closer
  flatSeg([anwarNight({ emo: kf([0, 'sad'], [0.6, 'wet']), turn: -0.2, look: { x: -0.4, y: 0.7 } })], cam(AX, 490, 2.4, AX, 486, 2.8), true, { until: 0.5 }),
  // the whole flat, from the doorway: one man, one bulb, the call still going
  flatSeg([anwarNight({ emo: 'wet', turn: -0.35, look: { x: -0.5, y: 0.4 } })], cam(1150, 600, 0.95, 1250, 580, 1.1), true, { grade: { vig: 0.7 } }),
];
SHOTS['04.09'] = [maaSeg([maaCall({ emo: kf([0, 'worried'], [0.3, 'shock']) })], cam(MX + 30, 480, 2.8, MX + 30, 480, 3.0))];
SHOTS['04.10'] = [
  flatSeg([anwarNight({ emo: 'wet', turn: -0.2, look: { x: -0.3, y: 0.5 } })], cam(AX, 490, 2.5, AX, 490, 2.7), true, { until: 0.3 }),
  // memory of the kitchen: he IS the one narrating, so his mouth keeps moving there
  kitchenSeg([kitchenAnwar({ emo: 'tired' })], kc(1.5, 1.8), { until: 0.55 }),
  kitchenSeg([kitchenAnwar({ emo: 'tired' })], cam(AK - 20, 560, 2.6, AK + 20, 545, 2.85), { until: 0.76, blurBg: 2 }),
  flatSeg([anwarNight({ emo: kf([0, 'wet'], [0.5, 'sad']), turn: -0.2, look: 'cam' })], cam(AX, 490, 2.7, AX, 490, 2.9), true),
];
SHOTS['04.11'] = [maaSeg([maaCall({ emo: kf([0, 'shock'], [0.4, 'sad']), speak: false, look: { x: 0.1, y: 0.4 } })], cam(MX + 30, 480, 3.0, MX + 30, 480, 3.4))];
SHOTS['04.12'] = [maaSeg([maaCall({ emo: 'hurt', look: 'cam' })], cam(MX + 30, 480, 2.5, MX + 30, 480, 2.7))];
SHOTS['04.13'] = [
  flatSeg([anwarNight({ emo: kf([0, 'sad'], [0.6, 'wet']), turn: (c: Ctx) => -0.2 + 0.9 * smooth((c.p - 0.15) / 0.3), look: (c: Ctx) => ({ x: 0.6, y: 0.4 }) })], cam(AX, 490, 2.6, AX, 490, 2.9), true, { until: 0.5 }),
  // the phone screen, from his side of the bed — a beat of insert, not the whole line
  {
    cam: cam(960, 540, 1.15, 960, 520, 1.3),
    grade: { vig: 0.55 },
    opt: { insert: true },
    under: (c: Ctx) => <Bokeh f={c.f} colors={['#6a86b8', '#c9a05c']} base="#1a1a20" />,
    over: (c: Ctx) => (
      <Phone id="call4" x={960} y={392} rot={-4} s={0.86} light="#8fc4ff">
        <CallScreen f={c.lf} name="মা" id="cs4" who="maa" accepted sub="১১:৪৮" />
      </Phone>
    ),
    until: 0.5,
  },
  // back on him: the last of the line belongs to his face, not to a screen
  flatSeg([anwarNight({ emo: 'wet', turn: 0.3, look: { x: 0.4, y: 0.3 }, hands: { l: { ...earL, x: -126 }, r: { x: 100, y: 360, grip: 'rest' } } })], cam(AX, 470, 3.0, AX, 470, 2.7), true),
];
SHOTS['04.14'] = [
  maaSeg([maaCall({ emo: kf([0, 'warm'], [0.35, 'tearful']), look: { x: 0.1, y: 0.1 } })], cam(MX + 30, 490, 2.1, MX + 30, 480, 2.5), { until: 0.45 }),
  // her hands — one on the phone, one on the edge of the bed
  maaSeg([maaCall({ emo: 'tearful', look: 'cam', hands: { l: { ...earL, x: -126 }, r: (c: Ctx) => ({ x: 130 + Math.sin(c.f * 0.1) * 5, y: 356, grip: 'rest' }) } })], cam(MX + 130, 500, 2.3, MX + 110, 490, 2.1), { until: 0.75 }),
  maaSeg([maaCall({ emo: 'tearful', look: 'cam' })], cam(MX + 30, 465, 3.0, MX + 30, 462, 3.2)),
];
SHOTS['04.15'] = [
  flatSeg(
    [
      anwarNight({
        emo: 'tearful',
        turn: 0.3,
        look: { x: 0.2, y: 0.5 },
        sway: 2,
        hands: { l: { ...earL, x: -126 }, r: (c: Ctx) => ({ x: 52 + Math.sin(c.f * 0.45) * 14, y: 28 + Math.cos(c.f * 0.45) * 5, grip: 'fist' }) },
      }),
    ],
    cam(AX, 490, 2.6, AX, 490, 2.8),
    true
  ),
];
SHOTS['04.16'] = [
  flatSeg([anwarNight({ emo: kf([0, 'tearful'], [0.45, 'sad']), turn: -0.1, look: 'cam' })], cam(AX, 490, 2.6, AX, 490, 2.9), true, { until: 0.55 }),
  // he wipes his face with the back of his hand — the gesture the storyboard asks for
  flatSeg([anwarNight({ emo: 'sad', turn: 0.2, look: { x: 0.3, y: 0.3 }, hands: { l: earL, r: (c: Ctx) => ({ x: 90 - 60 * smooth((c.p - 0.5) / 0.2), y: 340 - 300 * smooth((c.p - 0.5) / 0.2) + Math.sin(c.f * 0.5) * 6, grip: 'open' }) } })], cam(AX, 480, 3.2, AX, 480, 3.0), true),
];
SHOTS['04.17'] = [maaSeg([maaCall({ emo: kf([0, 'warm'], [0.5, 'tearful']), look: 'cam' })], cam(MX + 30, 470, 2.6, MX + 30, 455, 3.8))];

// ═════════ SCENE 05 — the video call ═════════
SHOTS['05.01'] = [
  flatSeg(
    [{ who: 'anwar', x: AX, y: 450, emo: 'tired', look: { x: 0, y: 0.8 }, glow: glowBlue, hands: { r: (c: Ctx) => ({ x: 70, y: 290 + Math.sin(c.f * 0.05) * 2, grip: 'phone', rot: 8 }), l: { x: -100, y: 360, grip: 'rest' } } }],
    cam(AX, 520, 1.9, AX, 510, 2.2)
  ),
];
SHOTS['05.02'] = [
  roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'happy'], [0.75, 'softSmile']), look: 'cam', glow: glowBlue, turn: 0 }], cam(RX, 480, 1.85, RX, 480, 2.05), { until: 0.42, screen: pipOf(pipAnwar()) }),
  // "আমি তো কালকেই বাকি টাকা দিতে যাইতাম" — he reaches for the money envelope
  roomSeg(
    [{
      who: 'rafi',
      x: RX,
      y: 450,
      emo: 'happy',
      look: (c: Ctx) => ({ x: 0.2, y: 0.6 }),
      turn: 0.15,
      glow: glowBlue,
      hands: {
        r: earR,
        l: (c: Ctx) => ({ x: -190 + 30 * Math.sin(c.f * 0.1), y: 360 - 60 * smooth((c.p - 0.45) / 0.2), grip: 'fist', prop: <rect x={-40} y={-30} width={80} height={52} rx={4} fill="#e8dfc8" stroke="#9c8b6a" strokeWidth={3} /> }),
      },
    }],
    cam(RX - 20, 500, 2.0, RX - 20, 490, 2.3),
    { screen: pipOf(pipAnwar()) }
  ),
];
SHOTS['05.03'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'firm', look: 'cam', glow: glowBlue }], cam(AX, 480, 2.5, AX, 480, 2.7), false, { screen: pipOf(pipRafi({ speak: false })) })];
SHOTS['05.04'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'neutral', look: 'cam', glow: glowBlue }], cam(RX, 480, 2.3, RX, 480, 2.4), { screen: pipOf(pipAnwar({ emo: 'worried' })) })];
SHOTS['05.05'] = [
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'sad'], [0.5, 'tearful']), look: 'cam', glow: glowBlue }], cam(AX, 480, 2.4, AX, 480, 2.6), false, { until: 0.2, screen: pipOf(pipRafi({ speak: false })) }),
  kitchenSeg([kitchenAnwar()], kc(1.6, 1.9), { until: 0.36 }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'tired', look: 'cam', glow: glowBlue }], cam(AX, 480, 2.6, AX, 480, 2.8), false, { until: 0.5, screen: pipOf(pipRafi({ speak: false, emo: 'neutral' })) }),
  kitchenSeg([kitchenAnwar({ hands: { l: { x: -100, y: 360, grip: 'open' }, r: (c: Ctx) => ({ x: 70, y: 330, grip: 'fist', prop: <g transform="translate(70 318)">{[0, 1, 2].map((i) => <rect key={i} x={-34 + i * 8} y={-18 - i * 5} width={80} height={36} rx={4} fill={['#7fbf7f', '#8fcf8f', '#9fdf9f'][i]} stroke="#3a6a3a" strokeWidth={2} />)}</g> }) } })], cam(AK, 560, 2.6, AK, 548, 2.85), { until: 0.7 }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'tearful', look: 'cam', glow: glowBlue }], cam(AX, 480, 2.7, AX, 480, 2.9), false, { screen: pipOf(pipRafi({ speak: false, emo: 'shock' })) }),
];
SHOTS['05.06'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'shock'], [0.5, 'hurt']), look: (c: Ctx) => ({ x: 0, y: smooth(c.p * 1.6) * 0.8 }), glow: glowBlue, speak: false }], cam(RX, 480, 2.6, RX, 480, 2.8), { screen: pipOf(pipAnwar({ emo: 'tearful', speak: false })) })];
SHOTS['05.07'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'hurt', look: 'cam', glow: glowBlue }], cam(RX, 480, 2.6, RX, 480, 2.8), { screen: pipOf(pipAnwar({ emo: 'sad', speak: false })) })];
SHOTS['05.08'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'sad', look: { x: 0, y: 0.9 }, glow: glowBlue }], cam(AX, 480, 2.6, AX, 480, 2.8), false, { screen: pipOf(pipRafi({ emo: 'hurt', speak: false })) })];
SHOTS['05.09'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'hurt'], [0.4, 'wet']), look: { x: 0, y: 0.3 }, glow: glowBlue }], cam(RX, 480, 2.6, RX, 480, 3.0), { screen: pipOf(pipAnwar({ emo: 'sad', speak: false })) })];
SHOTS['05.10'] = [
  flatSeg(
    [{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'sad'], [0.3, 'tearful']), look: { x: 0, y: 0.5 }, glow: glowBlue, hands: { r: (c: Ctx) => ({ x: c.p > 0.3 && c.p < 0.7 ? 55 + Math.sin(c.f * 0.5) * 12 : 110, y: c.p > 0.3 && c.p < 0.7 ? 20 : 340, grip: 'fist' }) } }],
    cam(AX, 480, 2.5, AX, 480, 2.8),
    false,
    { screen: pipOf(pipRafi({ emo: 'wet', speak: false })) }
  ),
];
SHOTS['05.11'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'worried', look: (c: Ctx) => ({ x: 0, y: c.p < 0.5 ? 0.9 : 0.1 }), glow: glowBlue }], cam(RX, 480, 2.4, RX, 480, 2.6), { screen: pipOf(pipAnwar({ emo: 'sad', speak: false })) })];
SHOTS['05.12'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'sad'], [0.2, 'shock']), look: 'cam', glow: glowBlue }], cam(AX, 480, 2.8, AX, 480, 3.0), false, { screen: pipOf(pipRafi({ emo: 'worried', speak: false })) })];
SHOTS['05.13'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'worried', look: { x: 0, y: 0.4 }, glow: glowBlue }], cam(RX, 480, 2.4, RX, 480, 2.6), { screen: pipOf(pipAnwar({ emo: 'shock', speak: false })) })];
SHOTS['05.14'] = [flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'hurt'], [0.35, 'firm']), look: { x: 0, y: 0.2 }, glow: glowBlue, speak: false }], cam(AX, 470, 3.5, AX, 470, 3.9), false)];
SHOTS['05.15'] = [
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'firm', look: 'cam', glow: glowBlue }], cam(AX, 480, 2.5, AX, 480, 2.9), false, { until: 0.6, screen: pipOf(pipRafi({ emo: 'hurt', speak: false })) }),
  // Rafi listens — but Anwar is still the one talking, so Anwar is in the frame (PIP)
  roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'hurt'], [0.6, 'worried']), look: 'cam', glow: glowBlue, speak: false }], cam(RX, 480, 2.4, RX, 480, 2.6), { until: 0.42, screen: pipOf(pipAnwar({ emo: 'firm', speak: false })) }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'firm', look: 'cam', glow: glowBlue }], cam(AX, 480, 2.5, AX, 480, 2.8), false, { until: 0.7, screen: pipOf(pipRafi({ emo: 'hurt', speak: false })) }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'firm'], [0.6, 'warm']), look: 'cam', glow: glowBlue }], cam(AX, 480, 2.8, AX, 480, 2.5), false, { screen: pipOf(pipRafi({ emo: 'worried', speak: false })) }),
];
SHOTS['05.16'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'wet'], [0.5, 'hurt']), look: 'cam', glow: glowBlue }], cam(RX, 480, 3.4, RX, 480, 3.8), { screen: pipOf(pipAnwar({ emo: 'sad', speak: false })) })];
SHOTS['05.17'] = [
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: 'sad', look: { x: 0, y: 0.7 }, glow: glowBlue, speak: false }], cam(AX, 480, 3.2, AX, 480, 3.4), false, { until: 0.3 }),
  roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'wet', look: { x: 0, y: 0.6 }, glow: glowBlue, speak: false }], cam(RX, 480, 3.2, RX, 480, 3.4), { until: 0.55 }),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'sad'], [0.5, 'tearful']), look: { x: 0, y: 0.9 }, glow: glowBlue, speak: false }], cam(AX, 480, 3.4, AX, 480, 3.9), false),
];

// ═════════ SCENE 06 — Bangladesh, afternoon ═════════
const RFX = 1150;
const evRoom = (actors: ActorSpec[], camera: Cam, extra: Partial<Seg> = {}): Seg => ({ set: rafiRoomSet, opt: { variant: 'rafi', evening: true, bag: true }, actors, cam: camera, ...extra });
const rafiSit = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'rafi', x: RFX, y: 450, turn: 0.2, hands: { l: { x: -150, y: 290, grip: 'rest' }, r: { x: 90, y: 296, grip: 'rest' } }, emo: 'sad', ...o });
const maaSit = (o: Partial<ActorSpec> = {}): ActorSpec => ({ who: 'maa', x: 1480, y: 450, turn: -0.3, emo: 'warm', look: { x: -0.7, y: 0.1 }, hands: { l: { x: -110, y: 296, grip: 'rest' }, r: { x: 110, y: 296, grip: 'rest' } }, ...o });
SHOTS['06.01'] = [{ set: houseSet, cam: cam(900, 560, 1.0, 880, 540, 1.22) }];
SHOTS['06.02'] = [
  evRoom([rafiSit({ emo: kf([0, 'sad'], [0.5, 'tired']), look: { x: -0.3, y: 0.9 } })], cam(RFX - 60, 540, 1.4, RFX - 60, 500, 1.9), { until: 0.3 }),
  // the bag is open on the bed: what he thinks he is taking to Italy
  {
    cam: cam(960, 540, 1.12, 960, 520, 1.2),
    grade: { vig: 0.62, glow: '#ffcf90', glowOp: 0.12 },
    over: (c: Ctx) => <BagContents progress={c.p} />,
    until: 0.63,
  },
  evRoom([rafiSit({ emo: kf([0.4, 'tired'], [0.8, 'sad']), look: { x: -0.2, y: 0.9 }, hands: { r: (c: Ctx) => ({ x: 110 - 40 * smooth((c.p - 0.6) / 0.3), y: 340, grip: 'open' }) } })], cam(RFX - 20, 520, 1.6, RFX + 20, 505, 2.2), {}),
];
SHOTS['06.03'] = [
  evRoom(
    [
      rafiSit({ emo: 'sad', look: { x: 0.6, y: 0.2 } }),
      maaSit({ dx: (c) => 420 * (1 - easeInOut(c.p / 0.6)), dy: (c) => (c.p < 0.6 ? bob(c) : 0), turn: -0.4, hands: undefined }),
    ],
    cam(1300, 520, 1.35, 1330, 520, 1.5)
  ),
];
SHOTS['06.04'] = [evRoom([maaSit({ emo: 'warm', look: { x: -0.8, y: 0.1 } }), rafiSit({ emo: 'sad', look: { x: 0, y: 0.9 }, s: 0.93 })], cam(1480, 490, 2.1, 1480, 490, 2.3))];
SHOTS['06.05'] = [evRoom([rafiSit({ emo: 'sad', look: { x: 0.1, y: 0.8 }, s: 1.04 }), maaSit({ s: 0.9 })], cam(RFX + 20, 490, 2.1, RFX + 20, 490, 2.3))];
SHOTS['06.06'] = [evRoom([maaSit({ emo: 'worried', look: { x: -0.8, y: 0.1 } }), rafiSit({ s: 0.93 })], cam(1480, 490, 2.2, 1480, 490, 2.4))];
SHOTS['06.07'] = [evRoom([rafiSit({ emo: kf([0, 'hurt'], [0.55, 'warm']), look: { x: 0.2, y: 0.6 }, s: 1.04 }), maaSit({ s: 0.9 })], cam(RFX + 20, 480, 2.7, RFX + 20, 480, 3.0))];
SHOTS['06.08'] = [
  evRoom(
    [
      rafiSit({
        emo: 'tired',
        turn: -0.3,
        look: { x: -0.7, y: 0.7 },
        hands: { l: (c: Ctx) => ({ x: -180 + (c.p > 0.5 ? easeInOut((c.p - 0.5) * 2) * 30 : 0), y: 330 - Math.sin(clamp(c.p * 2) * Math.PI) * 60, grip: 'open' }), r: { x: 90, y: 345, grip: 'rest' } },
      }),
      maaSit(),
    ],
    cam(RFX - 50, 560, 1.7, RFX - 80, 560, 1.9),
    {
      over: (c) => {
        const k = easeInOut(c.p * 1.4);
        return (
          <g>
            {[0, 1].map((i) => (
              <rect key={i} x={RFX - 330 + k * 140 + i * 40} y={720 - k * 20 - i * 14} width={110} height={36} rx={6} fill={['#e8e0cf', '#c9594a'][i]} stroke="#7a6a5a" strokeWidth={3} opacity={k > 0.1 ? 1 : 0} />
            ))}
          </g>
        );
      },
    }
  ),
];
SHOTS['06.09'] = [evRoom([maaSit({ emo: kf([0, 'warm'], [0.3, 'doubt']), look: { x: -0.8, y: 0.2 } }), rafiSit({ emo: 'tired', s: 0.93 })], cam(1480, 490, 2.3, 1480, 490, 2.5))];
SHOTS['06.10'] = [
  evRoom(
    [
      rafiSit({
        s: 1.04,
        emo: kf([0, 'tired'], [0.35, 'firm'], [0.72, 'softSmile']),
        turn: (c: Ctx) => 0.15 + 0.15 * smooth(c.p * 2),
        look: (c: Ctx) => ({ x: c.p < 0.4 ? -0.5 : 0.7, y: c.p < 0.4 ? 0.8 : 0.1 }),
        // zips the bag shut
        hands: {
          l: (c: Ctx) => ({ x: -150 + 40 * smooth((c.p - 0.1) / 0.3), y: 345, grip: 'rest' }),
          r: (c: Ctx) => ({ x: 90 - 40 * smooth((c.p - 0.1) / 0.3), y: 345 - 20 * Math.abs(Math.sin(c.p * Math.PI * 3)), grip: 'fist' }),
        },
      }),
      maaSit({ s: 0.93 }),
    ],
    cam(1170, 520, 1.9, 1210, 510, 2.2),
    { until: 0.45 }
  ),
  // reverse: the mother listening to her son finally talk like a man
  // over Maa's shoulder — Rafi is still the one talking, so he keeps talking
  evRoom([maaSit({ emo: kf([0, 'worried'], [0.4, 'warm'], [0.8, 'tearful']), look: { x: -0.8, y: 0.1 }, s: 0.93 }), rafiSit({ emo: 'firm', s: 1.04 })], cam(1150, 500, 1.95, 1140, 492, 2.15), { until: 0.72 }),
  evRoom([rafiSit({ emo: 'softSmile', turn: -0.1, look: 'cam', s: 1.04 }), maaSit({ emo: 'warm', speak: false, s: 0.9 })], cam(1180, 490, 2.4, 1190, 485, 2.7)),
];
SHOTS['06.11'] = [
  evRoom(
    [
      rafiSit({ z: 2, emo: 'closed', dy: (c) => easeInOut(c.p * 3) * 100, turn: 0.3, look: { x: 0, y: 0.5 } }),
      maaSit({ z: 1, x: 1340, emo: 'warm', turn: -0.4, look: { x: -0.8, y: 0.7 }, hands: { l: (c: Ctx) => ({ x: lerp(-120, -178, easeInOut(c.p * 2.2)) + Math.sin(c.f * 0.2) * 5, y: lerp(260, -38, easeInOut(c.p * 2.2)) + Math.sin(c.f * 0.2) * 5 * smooth(c.p * 2 - 0.8), grip: 'open', rot: 70 }), r: { x: 110, y: 345, grip: 'rest' } } }),
    ],
    cam(1240, 500, 1.8, 1245, 470, 2.1)
  ),
];

// ═════════ SCENE 07 — a new kind of photo ═════════
SHOTS['07.01'] = [kitchenSeg([kitchenAnwar({ emo: 'neutral', speak: false })], cam(960, 540, 1.0, 900, 520, 1.25))];
SHOTS['07.02'] = [kitchenSeg([kitchenAnwar({ emo: kf([0, 'tired'], [0.5, 'neutral']), look: { x: 0.1, y: 0.8 } })], kc(1.5, 1.8))];
SHOTS['07.03'] = [
  kitchenSeg([kitchenAnwar({ emo: 'neutral', hands: { l: { x: -100, y: 360, grip: 'open' }, r: (c: Ctx) => ({ x: 20 + Math.sin(c.f * 0.4) * 12, y: 340, grip: 'open' }) } })], kc(1.8, 1.9), { until: 0.5 }),
  kitchenSeg([kitchenAnwar({ emo: 'neutral', glow: glowBlue, look: { x: 0, y: 0.9 }, hands: { l: { x: -100, y: 360, grip: 'open' }, r: viewR(40, 300) } })], kc(2.0, 2.3, 490)),
];
SHOTS['07.04'] = [
  chatSeg('07.04', 'রাফি', 'rafi', () => [{ side: 'in', text: cueOf('07.04'), at: 10, type: true }], { cam: cam(960, 480, 1.15, 960, 520, 1.3), until: 0.95, speedFrac: 0.95 }),
  kitchenSeg([kitchenAnwar({ emo: kf([0, 'neutral'], [0.5, 'relief']), glow: glowBlue, look: (c: Ctx) => ({ x: Math.sin(c.f * 0.05) * 0.2, y: 0.9 }), hands: { l: { x: -100, y: 360, grip: 'open' }, r: viewR(40, 300) } })], kc(2.4, 2.7, 490)),
];
SHOTS['07.05'] = [kitchenSeg([kitchenAnwar({ emo: kf([0, 'relief'], [0.4, 'tiredSmile']), glow: glowBlue, look: { x: 0, y: 0.6 }, hands: { l: { x: -100, y: 360, grip: 'open' }, r: viewR(40, 300) } })], kc(2.9, 3.2, 480))];
SHOTS['07.06'] = [
  kitchenSeg([kitchenAnwar({ emo: 'neutral', glow: glowBlue, look: 'cam', hands: { l: { x: -100, y: 360, grip: 'open' }, r: (c: Ctx) => ({ x: 100, y: lerp(340, 130, easeOut(c.p * 2)), grip: 'phone', rot: -4 }) } })], kc(1.8, 2.2, 480), { until: 0.45 }),
  phoneInsert((c) => <CameraScreen f={c.lf} id="cam" flashAt={c.dur - 14} />, { cam: cam(960, 540, 1.1) }),
];
const proud = (c: Ctx): ActorSpec => ({
  who: 'anwar',
  x: AK,
  y: 450,
  emo: kf([0, 'tired'], [0.3, 'tiredSmile']),
  look: 'cam',
  speak: false,
  hands: {
    l: { x: -118, y: 300, grip: 'open', prop: <g>{[0, 1, 2].map((i) => <circle key={i} cx={-118 - 20 + i * 18} cy={285 - i * 8} r={8 + i * 2} fill="#fff" opacity={0.85} />)}</g> },
    r: { x: 118, y: 300, grip: 'open', prop: <g>{[0, 1, 2].map((i) => <circle key={i} cx={118 - 20 + i * 18} cy={285 - i * 8} r={8 + i * 2} fill="#fff" opacity={0.85} />)}</g> },
  },
});
SHOTS['07.07'] = [kitchenSeg([proud({} as Ctx)], kc(1.5, 2.1, 490))];
SHOTS['07.08'] = [kitchenSeg([{ ...proud({} as Ctx), emo: 'tiredSmile' }], cam(AK, 500, 1.85, AK, 495, 1.95), { grade: { vig: 0.62, glow: '#ffbe6a', glowOp: 0.22, tint: '#ffcf91', tintOp: 0.1 } })];
SHOTS['07.09'] = [
  phoneInsert((c) => <ChatScreen f={c.lf} id="chat" title="রাফি" who="rafi" msgs={[{ side: 'out', photo: 'work', at: 6 }]} />, { cam: cam(960, 540, 1.1) }),
];
SHOTS['07.10'] = [
  phoneInsert((c) => <ChatScreen f={c.lf + 30} id="chat" title="রাফি" who="rafi" msgs={[{ side: 'out', photo: 'work', at: 0 }, { side: 'out', text: cueOf('07.10'), at: 24 }]} />, { cam: cam(960, 540, 1.1, 960, 600, 1.25) }),
];
SHOTS['07.11'] = [
  // the words are his message, so the message is on screen while it is read —
  // and the face arrives only after it has finished (a reaction, not a talking face)
  chatSeg('07.11', 'আনোয়ার ভাই', 'anwar', () => [{ side: 'in', text: cueOf('07.10'), at: 0 }, { side: 'out', text: cueOf('07.11'), at: 14, type: true }], { cam: cam(960, 560, 1.15, 960, 600, 1.3), speedFrac: 0.8, until: 1 }),
  roomSeg([{ who: 'rafi', x: RX, y: 450, emo: kf([0, 'softSmile'], [0.5, 'happy']), glow: glowBlue, look: { x: 0, y: 0.9 }, hands: { r: viewR(50, 320), l: { x: -60, y: 330, grip: 'point' } }, speak: false }], cam(RX, 500, 2.0, RX, 500, 2.3)),
];
SHOTS['07.12'] = [
  // he holds the phone against his chest and just breathes
  kitchenSeg(
    [
      kitchenAnwar({
        emo: kf([0, 'tired'], [0.25, 'relief'], [0.62, 'tiredSmile']),
        turn: -0.15,
        look: { x: -0.2, y: 0.2 },
        speak: false,
        hands: { l: { x: -30, y: 300, grip: 'open' }, r: (c: Ctx) => ({ x: 34 + Math.sin(c.f * 0.06) * 3, y: 292 + Math.cos(c.f * 0.05) * 4, grip: 'phone', rot: 84 }) },
      }),
    ],
    kc(2.9, 3.4, 430),
    { until: 0.42 }
  ),
  // he turns to the window and lets the light fall on his face
  kitchenSeg(
    [
      kitchenAnwar({
        emo: kf([0.4, 'relief'], [0.8, 'softSmile']),
        turn: -0.62,
        look: { x: -0.9, y: -0.2 },
        speak: false,
        hands: { l: { x: -140, y: 350, grip: 'rest' }, r: (c: Ctx) => ({ x: 120 + Math.sin(c.f * 0.06) * 3, y: 300, grip: 'phone', rot: 60 }) },
      }),
    ],
    cam(AK - 120, 470, 2.4, AK - 150, 450, 2.1),
    { until: 0.74, grade: { glow: '#ffd9a0', glowOp: 0.28 } }
  ),
  kitchenSeg([kitchenAnwar({ emo: 'softSmile', turn: -0.5, look: { x: -0.9, y: -0.1 }, speak: false })], cam(AK - 60, 440, 3.4, AK - 60, 430, 3.7), { grade: { glow: '#ffd9a0', glowOp: 0.22, vig: 0.55 } }),
];

// ═════════ SCENE 08 — the quiet ending ═════════

// the bag, emptied onto the bed: clothes, papers, and the letter from home
const BagContents: React.FC<{ progress?: number }> = ({ progress = 1 }) => (
  <g>
    <defs>
      <radialGradient id="bagglow" cx="0.5" cy="0.45" r="0.7">
        <stop offset="0" stopColor="#59422c" />
        <stop offset="1" stopColor="#221a13" />
      </radialGradient>
    </defs>
    <rect x={0} y={0} width={1920} height={1080} fill="url(#bagglow)" />
    {/* the bed sheet they are tipped out on */}
    <rect x={-40} y={300} width={2000} height={780} fill="#3a2f24" opacity={0.55} />
    <path d="M -40 300 L 1960 300" stroke="#5d4a36" strokeWidth={6} />
    {Array.from({ length: 9 }).map((_, i) => (
      <path key={i} d={`M -40 ${360 + i * 80} Q 960 ${340 + i * 80} 1960 ${366 + i * 80}`} stroke="#4a3c2e" strokeWidth={3} fill="none" opacity={0.5} />
    ))}
    <g transform="translate(960 505) scale(1.2)">
      {/* folded shirt */}
      <g transform="translate(-420 -60) rotate(-6)">
        <rect x={-140} y={-70} width={280} height={150} rx={10} fill="#dfe7ee" stroke="#9aa8b4" strokeWidth={4} />
        <path d="M -60 -70 L 0 10 L 60 -70" stroke="#b9c6d2" strokeWidth={5} fill="none" />
      </g>
      {/* papers, one of them the visa file */}
      <g transform="translate(0 60) rotate(4)">
        <rect x={-130} y={-86} width={260} height={172} rx={6} fill="#f4eddc" stroke="#b9a986" strokeWidth={4} />
        <rect x={-104} y={-58} width={180} height={10} rx={4} fill="#5b6b8a" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={-104} y={-30 + i * 26} width={150 - (i % 3) * 34} height={7} rx={3} fill="#9b9486" />)}
      </g>
      <g transform="translate(300 -40) rotate(-9)">
        <rect x={-110} y={-70} width={220} height={140} rx={6} fill="#f6f0e2" stroke="#c2b48f" strokeWidth={4} />
        <circle cx={-74} cy={-34} r={16} fill="#c9594a" opacity={0.5} />
        {[0, 1, 2, 3].map((i) => <rect key={i} x={-74} y={-6 + i * 22} width={150 - (i % 2) * 40} height={7} rx={3} fill="#7d8a7a" />)}
      </g>
      {/* the taka, counted in a rubber band */}
      <g transform="translate(-260 120) rotate(7)">
        <rect x={-90} y={-38} width={180} height={76} rx={5} fill="#cfd8b0" stroke="#8a9460" strokeWidth={4} />
        <rect x={-14} y={-44} width={28} height={88} rx={4} fill="#7a5a30" />
      </g>
    </g>
    <rect x={0} y={0} width={1920} height={1080} fill="#000" opacity={(1 - Math.min(1, progress * 1.6)) * 0.35} />
  </g>
);

const WX = 1000;
SHOTS['08.01'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: 'tired', turn: 0.5, look: { x: 0.9, y: -0.1 }, hands: { l: { x: -110, y: 350, grip: 'rest' }, r: { x: 110, y: 350, grip: 'rest' } } }], cam(1000, 430, 1.55, 1040, 420, 1.75), true)];
SHOTS['08.02'] = [{ set: naplesSet, opt: { night: true }, cam: cam(960, 640, 1.0, 960, 600, 1.3) }];
SHOTS['08.03'] = [
  flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: 'tired', turn: 0.2, look: { x: 0, y: 0.8 }, glow: glowBlue, hands: { r: (c: Ctx) => ({ x: 70, y: lerp(360, 290, easeOut(c.p * 3)), grip: 'phone', rot: 8 }), l: { x: -110, y: 350, grip: 'rest' } } }], cam(WX - 50, 500, 2.0, WX - 50, 500, 2.2), true, { until: 0.5 }),
  phoneInsert((c) => <NotifScreen f={c.lf} text="একটি ছবি পাঠিয়েছে" />, { cam: cam(960, 480, 1.15), vibrate: false }),
];
SHOTS['08.04'] = [
  {
    cam: cam(960, 540, 1.0, 960, 540, 1.16),
    grade: { vig: 0.6, glow: '#ffcf8a', glowOp: 0.18 },
    under: (c) => <Bokeh f={c.f} colors={['#ffb35c', '#c98a45']} base="#1a120c" />,
    over: (c) => <OldPhoto f={c.f} />,
  },
];
SHOTS['08.05'] = [
  chatSeg('08.05', 'মা', 'maa', () => [{ side: 'in', text: cueOf('08.05'), at: 8, type: true }], { cam: cam(960, 500, 1.15, 960, 540, 1.3), speedFrac: 0.8 }),
];
SHOTS['08.06'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: kf([0, 'tiredSmile'], [0.5, 'wet']), turn: 0.1, look: { x: 0.1, y: 0.8 }, glow: glowBlue, speak: false }], cam(WX - 70, 468, 3.4, WX - 70, 462, 3.2), true)];
SHOTS['08.07'] = [
  kitchenSeg([kitchenAnwar({ emo: 'tired', speak: false })], kc(1.5, 1.7), { until: 0.33 }),
  flatSeg(
    [
      {
        who: 'anwar',
        x: 790,
        y: 450,
        emo: 'tired',
        speak: false,
        look: { x: 0, y: 0.9 },
        hands: {
          l: { x: -60, y: 320, grip: 'rest' },
          r: (c: Ctx) => {
            const k = (c.f % 70) / 70;
            const up = Math.sin(k * Math.PI);
            return { x: lerp(40, 14, up), y: lerp(320, 90, up), grip: 'fist' };
          },
        },
      },
    ],
    cam(780, 560, 1.7, 790, 540, 1.5),
    true,
    { until: 0.66, over: () => <g>{plate(790, 748, 90)}<ellipse cx={780} cy={744} rx={40} ry={9} fill="#e8e2c8" /><ellipse cx={812} cy={742} rx={24} ry={7} fill="#c0663a" /></g> }
  ),
  flatSeg([{ who: 'anwar', x: AX, y: 450, emo: kf([0, 'happy'], [0.8, 'tired']), look: 'cam', speak: false, glow: glowBlue, hands: { r: viewR(70, 300), l: { x: -100, y: 360, grip: 'rest' } } }], cam(AX, 500, 1.9, AX, 490, 2.3), true),
];
SHOTS['08.08'] = [
  roomSeg([], cam(1000, 780, 1.5, 1000, 740, 1.7), { opt: { variant: 'rafi', evening: true, bag: true }, until: 0.34 }),
  {
    cam: cam(960, 540, 1.1, 960, 540, 1.2),
    until: 0.68,
    grade: { vig: 0.5 },
    under: (c) => <Bokeh f={c.f} colors={['#c9a05c', '#8a5a3a']} base="#2a1f16" />,
    over: (c) => <Ledger f={c.lf + 40} point={4} rows={[['আত্মীয়ের কাছ থেকে', '৫০,০০০'], ['মামার কাছ থেকে', '৪০,০০০'], ['বন্ধুর কাছ থেকে', '৩০,০০০'], ['সমিতি থেকে', '৩০,০০০'], ['মোট', '১,৫০,০০০']]} />,
  },
  {
    cam: cam(960, 540, 1.05, 960, 540, 1.15),
    grade: { vig: 0.55 },
    under: (c) => <Bokeh f={c.f} />,
    over: (c) => (
      <g transform={`translate(960 540) rotate(${-2})`}>
        <rect x={-500} y={-340} width={1000} height={700} fill="#000" opacity={0.35} transform="translate(16 20)" />
        <rect x={-500} y={-340} width={1000} height={700} fill="#f8f6f0" />
        <g transform="translate(-460 -300)">
          <MiniScene w={920} h={560} id="wp" kind="kitchen" f={c.f} outfit="default" smile={false} zoom={1.5} />
        </g>
      </g>
    ),
  },
];
SHOTS['08.09'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: kf([0, 'tiredSmile'], [0.6, 'softSmile']), turn: 0.1, look: { x: 0.1, y: 0.85 }, glow: glowBlue, speak: false, hands: { r: viewR(60, 300), l: { x: -110, y: 350, grip: 'rest' } } }], cam(WX - 70, 520, 1.8, WX - 70, 470, 3.0), true)];
SHOTS['08.10'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: kf([0, 'wet'], [0.35, 'relief'], [0.7, 'softSmile']), turn: 0.15, look: (c: Ctx) => ({ x: 0.2, y: 0.8 - c.p * 0.9 }), glow: undefined, speak: false, hands: { r: (c: Ctx) => ({ x: 70, y: lerp(290, 360, easeInOut(c.p * 2)), grip: 'phone', rot: 8 }), l: { x: -110, y: 350, grip: 'rest' } } }], cam(WX - 70, 470, 3.0, WX - 70, 460, 3.3), true)];
SHOTS['08.11'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'softSmile', look: 'cam', glow: glowBlue }], cam(RX, 480, 2.1, RX, 480, 2.3), { opt: { variant: 'rafi', evening: true } })];
SHOTS['08.12'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: kf([0, 'tired'], [0.5, 'tiredSmile']), turn: 0.2, look: { x: 0.3, y: 0.1 }, hands: { r: { ...earR, x: 126, rot: -4 }, l: { x: -110, y: 350, grip: 'rest' } } }], cam(WX + 260, 480, 1.5, WX + 210, 470, 1.7), true)];
SHOTS['08.13'] = [roomSeg([{ who: 'rafi', x: RX, y: 450, emo: 'warm', look: 'cam', glow: glowBlue }], cam(RX, 480, 2.2, RX, 480, 2.4), { opt: { variant: 'rafi', evening: true } })];
SHOTS['08.14'] = [flatSeg([{ who: 'anwar', x: WX - 70, y: 450, emo: 'tiredSmile', turn: 0.2, look: { x: 0.3, y: 0.1 }, hands: { r: { ...earR, x: 126 }, l: { x: -110, y: 350, grip: 'rest' } } }], cam(WX - 70, 455, 3.1, WX - 70, 450, 2.9), true)];
const eatingAnwar = (o: Partial<ActorSpec> = {}): ActorSpec => ({
  who: 'anwar',
  x: 790,
  y: 450,
  emo: 'tired',
  speak: false,
  look: { x: 0, y: 0.9 },
  hands: {
    l: { x: -60, y: 320, grip: 'rest' },
    r: (c: Ctx) => {
      const k = (c.f % 90) / 90;
      const up = Math.sin(k * Math.PI);
      return { x: lerp(40, 14, up), y: lerp(320, 92, up), grip: 'fist' };
    },
  },
  ...o,
});
const tableFood = () => (
  <g>
    {plate(790, 748, 90)}
    <ellipse cx={780} cy={744} rx={40} ry={9} fill="#e8e2c8" />
    <ellipse cx={812} cy={742} rx={24} ry={7} fill="#c0663a" />
    <rect x={648} y={720} width={34} height={22} rx={5} fill="#2a2a2e" />
    <rect x={654} y={724} width={22} height={14} rx={3} fill="#111" />
  </g>
);
SHOTS['08.15'] = [flatSeg([eatingAnwar({ emo: 'tiredSmile', look: { x: -0.4, y: 0.9 }, hands: { l: { x: -60, y: 320, grip: 'rest' }, r: (c: Ctx) => ({ x: lerp(100, -170, easeInOut(c.p * 1.5)), y: 325, grip: 'phone', rot: 90 }) } })], cam(780, 520, 1.9, 780, 520, 2.0), true, { over: tableFood })];
SHOTS['08.16'] = [flatSeg([eatingAnwar({ emo: kf([0, 'tiredSmile'], [0.5, 'tired']) })], cam(780, 540, 1.6, 790, 520, 1.8), true, { over: tableFood })];
SHOTS['08.17'] = [flatSeg([eatingAnwar({ emo: kf([0, 'tired'], [0.6, 'relief']) })], cam(960, 540, 1.0, 880, 540, 1.3), true, { over: tableFood })];
SHOTS['08.18'] = [
  // his hand, the food, the phone propped against the glass — the ordinary happiness of it
  flatSeg([eatingAnwar({ emo: kf([0, 'relief'], [0.4, 'softSmile']), look: { x: 0.3, y: 0.85 } })], cam(800, 640, 2.6, 810, 600, 2.2), true, { over: tableFood, until: 0.42 }),
  flatSeg([eatingAnwar({ emo: 'softSmile', look: { x: 0.2, y: 0.5 }, hands: { l: { x: -60, y: 320, grip: 'rest' }, r: (c: Ctx) => ({ x: 20, y: 210 + Math.sin(c.f * 0.08) * 8, grip: 'fist' }) } })], cam(760, 520, 2.0, 790, 510, 2.3), true, { over: tableFood, until: 0.72 }),
  flatSeg([eatingAnwar({ emo: 'softSmile', look: 'cam' })], cam(790, 470, 3.6, 790, 470, 3.9), true, { over: tableFood }),
];
SHOTS['08.19'] = [
  {
    set: voidSet,
    cam: cam(960, 540, 1),
    grade: { vig: 0 },
    screen: (c) => {
      const a = smooth((c.lf - 20) / 40) * (1 - smooth((c.lf - c.dur + 30) / 25));
      return (
        <g opacity={a}>
          <text x={W / 2} y={H / 2 + 30} fontSize={92} textAnchor="middle" fill="#fff6dc" fontFamily={FONT} fontWeight={600} letterSpacing={6}>
            সমাপ্ত
          </text>
        </g>
      );
    },
  },
];

export const bgDummy = BgPerson;
export const unusedExports = { durOf, lerp, easeOut, easeInOut, clamp };
