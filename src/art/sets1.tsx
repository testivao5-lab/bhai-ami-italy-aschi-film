import React from 'react';
import { SetDef } from './Stage';
import { Character, EMO } from './Character';
import { noise, rand, smooth, lerp } from './util';

// ───────── small reusable pieces ─────────
export const Glow: React.FC<{ x: number; y: number; r: number; c: string; o?: number; id: string; sy?: number }> = ({ x, y, r, c, o = 0.6, id, sy = 1 }) => (
  <g>
    <defs>
      <radialGradient id={id}>
        <stop offset="0" stopColor={c} stopOpacity={o} />
        <stop offset="1" stopColor={c} stopOpacity={0} />
      </radialGradient>
    </defs>
    <ellipse cx={x} cy={y} rx={r} ry={r * sy} fill={`url(#${id})`} />
  </g>
);

export const Steam: React.FC<{ x: number; y: number; f: number; n?: number; w?: number; c?: string; o?: number; h?: number }> = ({ x, y, f, n = 5, w = 40, c = '#fff', o = 0.22, h = 220 }) => (
  <g>
    {Array.from({ length: n }).map((_, i) => {
      const ph = ((f * 0.7 + i * (h / n) * 1.3) % h) / h;
      return <circle key={i} cx={x + Math.sin(ph * 6 + i * 2) * w * 0.6 + (i - n / 2) * w * 0.25} cy={y - ph * h} r={10 + ph * 34} fill={c} opacity={o * (1 - ph) * Math.min(1, ph * 5)} />;
    })}
  </g>
);

const Window: React.FC<{ x: number; y: number; w: number; h: number; lit: boolean; f?: number; seed?: number; shutters?: string; curtain?: boolean }> = ({ x, y, w, h, lit, seed = 1, shutters }) => {
  const warm = ['#ffd27a', '#ffb95e', '#ffe3a1', '#f7c76a'][Math.floor(rand(seed, 3) * 4)];
  return (
    <g>
      <rect x={x - 6} y={y - 6} width={w + 12} height={h + 12} fill="#8d7a63" />
      <rect x={x} y={y} width={w} height={h} fill={lit ? warm : '#1a2038'} />
      {lit && <rect x={x} y={y} width={w} height={h * 0.45} fill="#fff" opacity={0.12} />}
      <path d={`M ${x + w / 2} ${y} V ${y + h} M ${x} ${y + h / 2} H ${x + w}`} stroke="#5d4c3a" strokeWidth={3} />
      {shutters && (
        <>
          <rect x={x - 26} y={y - 6} width={22} height={h + 12} fill={shutters} />
          <rect x={x + w + 4} y={y - 6} width={22} height={h + 12} fill={shutters} />
          {Array.from({ length: Math.floor(h / 12) }).map((_, i) => (
            <g key={i}>
              <path d={`M ${x - 26} ${y + 6 + i * 12} h 22 M ${x + w + 4} ${y + 6 + i * 12} h 22`} stroke="#000" opacity={0.25} strokeWidth={2} />
            </g>
          ))}
        </>
      )}
    </g>
  );
};

/** cheap background silhouette person (for blurred workers / pedestrians) */
export const BgPerson: React.FC<{ x: number; y: number; s: number; f: number; coat?: string; seed?: number; walk?: boolean; skin?: string; hair?: string }> = ({ x, y, s, f, coat = '#ece8e0', seed = 1, walk, skin = '#c58d62', hair = '#1b1410' }) => {
  const bob = walk ? Math.abs(Math.sin(f * 0.28 + seed)) * 6 : Math.sin(f * 0.07 + seed) * 2;
  return (
    <g transform={`translate(${x} ${y - bob}) scale(${s})`}>
      <path d="M -60 40 C -70 100 -70 200 -66 330 L 66 330 C 70 200 70 100 60 40 Q 0 20 -60 40 Z" fill={coat} />
      <rect x={-16} y={14} width={32} height={34} fill={skin} />
      <ellipse cx={0} cy={-14} rx={36} ry={42} fill={skin} />
      <path d="M -37 -14 C -42 -70 40 -70 37 -14 C 30 -40 -30 -40 -37 -14 Z" fill={hair} />
      {walk && <path d={`M ${-30} 330 L ${-30 + Math.sin(f * 0.28 + seed) * 22} 420 M ${30} 330 L ${30 - Math.sin(f * 0.28 + seed) * 22} 420`} stroke="#222" strokeWidth={22} strokeLinecap="round" />}
    </g>
  );
};

// ═════════════════════════ KITCHEN ═════════════════════════
const KitchenBack: React.FC<{ f: number; opt?: any }> = ({ f }) => {
  const sway = Math.sin(f * 0.05) * 3;
  const workerX1 = 330 + Math.sin(f * 0.012) * 70;
  const workerX2 = 1580 - Math.sin(f * 0.01 + 1) * 80;
  return (
    <g>
      <defs>
        <linearGradient id="k-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9b48d" />
          <stop offset="1" stopColor="#a58b62" />
        </linearGradient>
        <pattern id="k-tile" width="70" height="70" patternUnits="userSpaceOnUse">
          <rect width="70" height="70" fill="#e7e1d2" />
          <rect width="70" height="70" fill="none" stroke="#bdb59f" strokeWidth="3" />
          <rect x="4" y="4" width="26" height="12" fill="#fff" opacity="0.35" />
        </pattern>
        <linearGradient id="k-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8f979e" />
          <stop offset="0.3" stopColor="#d7dde2" />
          <stop offset="0.6" stopColor="#9aa2a9" />
          <stop offset="1" stopColor="#c4cbd1" />
        </linearGradient>
      </defs>
      <rect x={-300} y={-200} width={2520} height={1500} fill="url(#k-wall)" />
      <rect x={-300} y={470} width={2520} height={620} fill="url(#k-tile)" />
      <rect x={-300} y={456} width={2520} height={18} fill="#6e5c43" />
      {/* hood + stove */}
      <path d="M 40 120 L 700 120 L 760 330 L -20 330 Z" fill="url(#k-steel)" stroke="#4d555c" strokeWidth={4} />
      <rect x={-10} y={330} width={760} height={26} fill="#6d757c" />
      <rect x={-10} y={620} width={780} height={250} fill="#5b6268" />
      <rect x={-10} y={600} width={780} height={30} fill="url(#k-steel)" />
      {[120, 330, 540].map((x, i) => (
        <g key={x}>
          <ellipse cx={x} cy={596} rx={92} ry={14} fill="#2a2d31" />
          <path d={`M ${x - 80} 596 L ${x - 70} 480 L ${x + 70} 480 L ${x + 80} 596 Z`} fill={['#9aa1a6', '#b7791f', '#8a9096'][i]} stroke="#333" strokeWidth={3} />
          <ellipse cx={x} cy={480} rx={70} ry={11} fill="#3b3f44" />
          {[-34, -12, 12, 34].map((dx) => (
            <ellipse key={dx} cx={x + dx} cy={602} rx={7} ry={11 + Math.abs(Math.sin(f * 0.6 + dx + i)) * 7} fill="#ff8a1f" opacity={0.85} />
          ))}
        </g>
      ))}
      <Steam x={330} y={470} f={f} n={6} w={50} o={0.3} h={260} />
      <Steam x={120} y={470} f={f + 30} n={4} w={40} o={0.22} h={240} />
      <Steam x={540} y={470} f={f + 55} n={4} w={40} o={0.22} h={240} />
      {/* hanging pans */}
      <path d="M 820 60 H 1280" stroke="#333" strokeWidth={8} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${860 + i * 90} 70) rotate(${Math.sin(f * 0.04 + i) * 1.2})`}>
          <path d="M 0 0 L 0 120" stroke="#222" strokeWidth={8} strokeLinecap="round" />
          <ellipse cx={0} cy={160} rx={40} ry={40} fill={['#a9afb4', '#6e7479', '#b7791f', '#9aa1a6', '#5a6066'][i]} stroke="#25282b" strokeWidth={4} />
          <ellipse cx={0} cy={160} rx={28} ry={28} fill="#000" opacity={0.2} />
        </g>
      ))}
      {/* shelf */}
      <rect x={1400} y={240} width={460} height={14} fill="#5f4a32" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={1420 + i * 84} y={166} width={64} height={74} rx={8} fill={['#c0392b', '#e0b34d', '#4f7f4a', '#d9d4c4', '#a65d2e'][i]} stroke="#3b2c1e" strokeWidth={3} />
          <rect x={1428 + i * 84} y={190} width={48} height={22} fill="#fff" opacity={0.65} />
        </g>
      ))}
      {/* swing door */}
      <rect x={1670} y={250} width={240} height={620} fill="#8a8f93" stroke="#444" strokeWidth={5} />
      <circle cx={1790} cy={400} r={58} fill="#cfe0e8" opacity={0.7} stroke="#444" strokeWidth={5} />
      <rect x={1670} y={780} width={240} height={30} fill="#6b7075" />
      {/* lamps */}
      {[300, 960, 1560].map((x, i) => (
        <g key={x}>
          <path d={`M ${x} -200 L ${x} 120`} stroke="#222" strokeWidth={4} />
          <path d={`M ${x - 54} 190 L ${x - 18} 120 L ${x + 18} 120 L ${x + 54} 190 Z`} fill="#2c2a28" />
          <ellipse cx={x} cy={190} rx={54} ry={9} fill="#ffe6a8" />
          <Glow x={x} y={230} r={330} c="#ffd58a" o={0.5} id={`k-gl${i}`} sy={0.9} />
        </g>
      ))}
      {/* back prep counter */}
      <rect x={760} y={690} width={1000} height={20} fill="url(#k-steel)" />
      <rect x={760} y={710} width={1000} height={180} fill="#7d858c" />
      <path d="M 880 710 V 890 M 1100 710 V 890 M 1320 710 V 890 M 1540 710 V 890" stroke="#4d555c" strokeWidth={4} />
      <rect x={1200} y={668} width={160} height={22} rx={4} fill="#b88a55" />
      <ellipse cx={920} cy={680} rx={50} ry={14} fill="#c9ced3" />
      <rect x={880} y={620} width={80} height={60} fill="#cfd4d9" stroke="#444" strokeWidth={3} />
      <g opacity={0.9}>
        <BgPerson x={workerX1} y={430 + sway * 0.2} s={0.78} f={f} seed={3} coat="#efece5" />
        <BgPerson x={workerX2} y={430} s={0.78} f={f} seed={7} coat="#e8e4dc" skin="#b88356" />
      </g>
      {/* soft depth haze */}
      <rect x={-300} y={-200} width={2520} height={1500} fill="#ffd9a0" opacity={0.06} />
    </g>
  );
};

const KitchenFront: React.FC<{ f: number; opt?: any }> = ({ f }) => {
  const dirty = opt_dirty;
  return (
    <g>
      <defs>
        <linearGradient id="kf-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7e868d" />
          <stop offset="0.25" stopColor="#d9dfe4" />
          <stop offset="0.5" stopColor="#a4acb3" />
          <stop offset="0.8" stopColor="#d2d8dd" />
          <stop offset="1" stopColor="#8d959c" />
        </linearGradient>
      </defs>
      {/* counter body */}
      <rect x={300} y={846} width={1320} height={400} fill="url(#kf-steel)" stroke="#4a5158" strokeWidth={4} />
      <rect x={300} y={846} width={1320} height={26} fill="#e8edf0" stroke="#4a5158" strokeWidth={3} />
      <rect x={300} y={872} width={1320} height={14} fill="#000" opacity={0.18} />
      {[520, 900, 1280].map((x) => (
        <g key={x}>
          <rect x={x} y={930} width={330} height={260} rx={8} fill="#000" opacity={0.08} stroke="#555c63" strokeWidth={3} />
          <rect x={x + 130} y={950} width={70} height={10} rx={5} fill="#3d4349" />
        </g>
      ))}
      {/* basin (seen from slightly above) */}
      <path d="M 640 848 L 1060 848 L 1040 888 L 660 888 Z" fill="#3b4a55" stroke="#2a323a" strokeWidth={3} />
      <path d="M 660 852 L 1040 852 L 1026 880 L 672 880 Z" fill="#6aa0b9" opacity={0.75} />
      {Array.from({ length: 12 }).map((_, i) => (
        <circle key={i} cx={690 + ((i * 53 + f * 0.4 * (i % 3 === 0 ? 1 : 0)) % 320)} cy={862 + Math.sin(f * 0.1 + i) * 3} r={5 + (i % 4) * 3} fill="#fff" opacity={0.7} />
      ))}
      {/* faucet */}
      <path d="M 1150 848 L 1150 700 Q 1150 640 1090 640 L 1040 640" stroke="#b9c1c7" strokeWidth={22} fill="none" strokeLinecap="round" />
      <path d="M 1150 848 L 1150 700 Q 1150 640 1090 640 L 1040 640" stroke="#7c848a" strokeWidth={22} fill="none" strokeLinecap="round" opacity={0.3} />
      <rect x={1128} y={760} width={44} height={14} rx={5} fill="#dfe5ea" />
      {/* running water */}
      {[0, 1, 2].map((i) => (
        <path key={i} d={`M ${1036 + i * 4} 650 V ${850}`} stroke="#d7f0ff" strokeWidth={6} strokeDasharray="22 18" strokeDashoffset={-(f * 14 + i * 9)} opacity={0.8} strokeLinecap="round" />
      ))}
      <ellipse cx={1040} cy={862} rx={34 + Math.sin(f * 0.5) * 3} ry={8} fill="#fff" opacity={0.5} />
      {/* clean plates stack left */}
      {Array.from({ length: 9 }).map((_, i) => (
        <g key={i}>
          <ellipse cx={470} cy={840 - i * 13} rx={88} ry={20} fill="#f4f1ea" stroke="#9c978c" strokeWidth={2.5} />
          <ellipse cx={470} cy={838 - i * 13} rx={60} ry={12} fill="#e5e0d4" />
        </g>
      ))}
      {/* dirty plates + food scraps on right */}
      {Array.from({ length: dirty }).map((_, i) => (
        <g key={i}>
          <ellipse cx={1390} cy={840 - i * 14} rx={92} ry={21} fill="#efe9dc" stroke="#8d877a" strokeWidth={2.5} />
          <ellipse cx={1390 + (i % 2 ? 12 : -14)} cy={837 - i * 14} rx={46} ry={10} fill={['#b24a2a', '#8a5a2b', '#c27c3b'][i % 3]} opacity={0.75} />
        </g>
      ))}
      <rect x={1560} y={830} width={50} height={20} rx={8} fill="#3d7ea8" />
    </g>
  );
};
const opt_dirty = 11;

export const kitchenSet: SetDef = {
  Back: KitchenBack,
  Front: KitchenFront,
  grade: { tint: '#ffcf91', tintOp: 0.14, glow: '#ff9d45', glowOp: 0.14, vig: 0.5, sat: 1.02 },
};

// ═════════════════════════ NAPLES (night / morning) ═════════════════════════
const City: React.FC<{ f: number; night: boolean }> = ({ f, night }) => {
  const bld = [
    { x: -100, w: 300, h: 640, c: night ? '#6d4f43' : '#d9a77e' },
    { x: 200, w: 260, h: 560, c: night ? '#7a6a52' : '#e8c88f' },
    { x: 460, w: 240, h: 700, c: night ? '#5b4b56' : '#cf8f7a' },
    { x: 1300, w: 280, h: 620, c: night ? '#6a5a4a' : '#e2b98a' },
    { x: 1580, w: 260, h: 720, c: night ? '#5a4f62' : '#d99b7d' },
    { x: 1840, w: 320, h: 600, c: night ? '#715a48' : '#e6c394' },
  ];
  return (
    <g>
      {bld.map((b, bi) => (
        <g key={bi}>
          <rect x={b.x} y={880 - b.h} width={b.w} height={b.h} fill={b.c} />
          <rect x={b.x} y={880 - b.h} width={b.w} height={14} fill="#000" opacity={0.18} />
          {Array.from({ length: Math.floor(b.h / 150) }).map((_, r) =>
            Array.from({ length: Math.floor(b.w / 90) }).map((__, c) => {
              const lit = night ? rand(bi * 31 + r * 7 + c, 5) > 0.35 : rand(bi * 31 + r * 7 + c, 5) > 0.8;
              return <Window key={`${r}-${c}`} x={b.x + 28 + c * 88} y={880 - b.h + 40 + r * 150} w={42} h={82} lit={lit} seed={bi * 20 + r * 4 + c} shutters={rand(bi * 9 + c, 2) > 0.5 ? (night ? '#3f5a3d' : '#5f8a58') : undefined} />;
            })
          )}
        </g>
      ))}
    </g>
  );
};

const Car: React.FC<{ x: number; y: number; c: string; dir: 1 | -1; night: boolean }> = ({ x, y, c, dir, night }) => (
  <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
    <path d="M -110 0 L -100 -44 Q -60 -78 -10 -78 L 40 -78 Q 80 -76 100 -44 L 120 -36 L 122 0 Z" fill={c} stroke="#111" strokeWidth={4} />
    <path d="M -80 -44 Q -50 -68 -10 -68 L 20 -68 L 20 -44 Z M 30 -68 Q 66 -66 84 -44 L 30 -44 Z" fill="#a8c4d8" opacity={0.8} />
    <circle cx={-66} cy={4} r={24} fill="#16161a" />
    <circle cx={74} cy={4} r={24} fill="#16161a" />
    <circle cx={-66} cy={4} r={11} fill="#8f969c" />
    <circle cx={74} cy={4} r={11} fill="#8f969c" />
    {night && (
      <>
        <ellipse cx={122} cy={-22} rx={12} ry={8} fill="#fff6c8" />
        <path d="M 126 -30 L 330 -70 L 330 20 L 126 -10 Z" fill="#fff4c0" opacity={0.2} />
        <ellipse cx={-108} cy={-24} rx={6} ry={8} fill="#ff3030" />
      </>
    )}
  </g>
);

const NaplesBack: React.FC<{ f: number; opt?: any }> = ({ f, opt }) => {
  const night = opt?.night !== false;
  const morning = !night;
  const carX = ((f * 5.2) % 3000) - 500;
  const car2X = 2500 - ((f * 3.8 + 900) % 3000);
  return (
    <g>
      <defs>
        <linearGradient id="n-sky" x1="0" y1="0" x2="0" y2="1">
          {night ? (
            <>
              <stop offset="0" stopColor="#070b22" />
              <stop offset="0.6" stopColor="#2b2a58" />
              <stop offset="1" stopColor="#6a4262" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#7fb2dc" />
              <stop offset="0.7" stopColor="#f4d9b0" />
              <stop offset="1" stopColor="#f9c68f" />
            </>
          )}
        </linearGradient>
        <linearGradient id="n-road" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#2b2a31' : '#7c7871'} />
          <stop offset="1" stopColor={night ? '#16151a' : '#59554f'} />
        </linearGradient>
      </defs>
      <rect x={-300} y={-300} width={2520} height={1500} fill="url(#n-sky)" />
      {night &&
        Array.from({ length: 40 }).map((_, i) => (
          <circle key={i} cx={rand(i, 1) * 1920} cy={rand(i, 2) * 400} r={1 + rand(i, 3) * 1.8} fill="#fff" opacity={0.4 + 0.4 * Math.abs(Math.sin(f * 0.04 + i))} />
        ))}
      {night && <circle cx={1500} cy={170} r={54} fill="#f3eed8" opacity={0.95} />}
      {morning && <Glow x={1500} y={260} r={420} c="#fff1c4" o={0.9} id="n-sun" />}
      {/* Vesuvius */}
      <path d="M -100 700 L 380 320 L 470 296 L 520 320 L 1000 700 Z" fill={night ? '#2a2347' : '#8f93b3'} />
      <path d="M 380 320 L 470 296 L 520 320 L 470 330 Z" fill={night ? '#3a3158' : '#a9acc8'} />
      {/* distant lights */}
      {night &&
        Array.from({ length: 70 }).map((_, i) => (
          <rect key={i} x={rand(i, 8) * 1900} y={650 + rand(i, 9) * 120} width={4} height={4} fill="#ffd98a" opacity={0.4 + 0.5 * rand(i + Math.floor(f / 18), 4)} />
        ))}
      <City f={f} night={night} />
      {/* laundry line */}
      <path d="M 200 420 Q 460 470 700 420" stroke="#333" strokeWidth={3} fill="none" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={250 + i * 105} y={430 + Math.sin(i) * 6} width={70} height={90 + (i % 2) * 20} fill={['#e6e0d0', '#6a8fb0', '#c85a4a', '#e8d27a'][i]} transform={`skewX(${Math.sin(f * 0.07 + i) * 4})`} opacity={0.92} />
      ))}
      {/* restaurant storefront */}
      <rect x={700} y={400} width={600} height={500} fill={night ? '#a47a50' : '#e1c196'} />
      <rect x={720} y={560} width={560} height={330} fill={night ? '#ffbf62' : '#ffe0a3'} />
      <rect x={720} y={560} width={560} height={330} fill="url(#n-glass)" />
      <defs>
        <linearGradient id="n-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((i) => (
        <g key={i} opacity={0.7}>
          <ellipse cx={800 + i * 190} cy={780} rx={64} ry={14} fill="#7a3f2a" />
          <rect x={742 + i * 190} y={700} width={116} height={80} fill="#9c4a2f" />
        </g>
      ))}
      <path d="M 700 560 L 1300 560 L 1330 620 L 670 620 Z" fill="#8f2f2a" />
      {Array.from({ length: 10 }).map((_, i) => (
        <path key={i} d={`M ${700 + i * 60 - (i > 4 ? 0 : 0)} 560 L ${670 + i * 66} 620 L ${700 + (i + 1) * 60 - 0} 560 Z`} fill={i % 2 ? '#f1e6d2' : '#8f2f2a'} />
      ))}
      <rect x={760} y={430} width={480} height={96} rx={10} fill="#1e1a18" stroke="#ffcf7a" strokeWidth={4} />
      <text x={1000} y={497} fontSize={62} textAnchor="middle" fill="#ffd77a" fontFamily="Georgia, serif" fontWeight={700} letterSpacing={6} style={{ filter: night ? 'drop-shadow(0 0 10px #ffb23c)' : undefined }}>
        RISTORANTE
      </text>
      <rect x={880} y={720} width={240} height={170} fill="#5a3a24" opacity={0.0} />
      {night && <Glow x={1000} y={760} r={640} c="#ffb760" o={0.45} id="n-sg" sy={0.6} />}
      {/* sidewalk + road */}
      <rect x={-300} y={880} width={2520} height={40} fill={night ? '#4a4650' : '#b3aea3'} />
      <rect x={-300} y={920} width={2520} height={400} fill="url(#n-road)" />
      {Array.from({ length: 16 }).map((_, i) => (
        <rect key={i} x={-100 + i * 150} y={1010} width={80} height={10} fill="#e8e0b0" opacity={0.5} />
      ))}
      {/* tables outside */}
      {[560, 1450].map((x, i) => (
        <g key={x}>
          <ellipse cx={x} cy={860} rx={70} ry={14} fill="#e9dcc2" />
          <rect x={x - 5} y={860} width={10} height={44} fill="#3b2c1e" />
          <circle cx={x - 26} cy={842} r={7} fill="#ffdf9c" opacity={night ? 1 : 0.5} />
          <rect x={x - 90} y={850} width={26} height={54} fill="#4a3220" />
          <rect x={x + 64} y={850} width={26} height={54} fill="#4a3220" />
        </g>
      ))}
      {/* string lights */}
      {night && (
        <>
          <path d="M 600 460 Q 700 520 780 470 Q 1000 540 1220 470 Q 1300 520 1400 460" stroke="#222" strokeWidth={3} fill="none" />
          {Array.from({ length: 20 }).map((_, i) => (
            <circle key={i} cx={620 + i * 40} cy={478 + Math.sin(i * 0.6) * 24} r={6} fill="#fff1b0" opacity={0.6 + 0.4 * Math.sin(f * 0.1 + i)} />
          ))}
        </>
      )}
      {/* street lamps */}
      {[300, 1620].map((x, i) => (
        <g key={x}>
          <rect x={x - 6} y={520} width={12} height={380} fill="#1e1c20" />
          <path d={`M ${x} 520 q 0 -40 ${i ? -40 : 40} -40`} stroke="#1e1c20" strokeWidth={10} fill="none" />
          <ellipse cx={x + (i ? -44 : 44)} cy={486} rx={22} ry={10} fill={night ? '#fff3b3' : '#cfcfcf'} />
          {night && <Glow x={x + (i ? -44 : 44)} y={520} r={260} c="#ffe8a0" o={0.5} id={`n-lamp${i}`} />}
        </g>
      ))}
      {/* traffic + pedestrians */}
      <Car x={carX} y={990} c={night ? '#b43a3a' : '#c0392b'} dir={1} night={night} />
      <Car x={car2X} y={1040} c={night ? '#3a5fa8' : '#e3e0d4'} dir={-1} night={night} />
      {morning && (
        <>
          <BgPerson x={((f * 1.6) % 2400) - 200} y={620} s={0.55} f={f} walk coat="#4a6f8a" seed={2} />
          <BgPerson x={2200 - ((f * 1.3) % 2500)} y={640} s={0.5} f={f} walk coat="#8a4a4a" seed={5} />
        </>
      )}
      {night && <BgPerson x={((f * 1.4) % 2400) - 200} y={640} s={0.5} f={f} walk coat="#2a2e3a" seed={4} />}
      {night && (
        <g opacity={0.25}>
          <rect x={700} y={930} width={600} height={90} fill="#ffbf62" />
        </g>
      )}
    </g>
  );
};
export const naplesSet: SetDef = {
  Back: NaplesBack,
  grade: { tint: '#7a86c8', tintOp: 0.12, glow: '#ff9d45', glowOp: 0.08, vig: 0.55 },
};
export const naplesMorningSet: SetDef = {
  Back: NaplesBack,
  grade: { glow: '#ffd9a0', glowOp: 0.22, vig: 0.35 },
};

// ═════════════════════════ RESTAURANT FRONT (daytime) ═════════════════════════
const RestFrontBack: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <defs>
      <linearGradient id="rf-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#9cc8ea" />
        <stop offset="1" stopColor="#f2e1c2" />
      </linearGradient>
    </defs>
    <rect x={-300} y={-200} width={2520} height={1500} fill="url(#rf-sky)" />
    <rect x={-300} y={100} width={2520} height={800} fill="#d3b58b" />
    {Array.from({ length: 14 }).map((_, r) =>
      Array.from({ length: 26 }).map((__, c) => <rect key={`${r}-${c}`} x={-300 + c * 110 + (r % 2) * 55} y={100 + r * 58} width={104} height={52} fill="#c9a97b" opacity={0.55 + rand(r * 40 + c, 2) * 0.25} />)
    )}
    {/* main arched door/window */}
    <path d="M 560 880 V 420 Q 560 300 700 300 H 1060 Q 1200 300 1200 420 V 880 Z" fill="#3a2518" />
    <path d="M 590 880 V 430 Q 590 330 700 330 H 1060 Q 1170 330 1170 430 V 880 Z" fill="#ffd89a" />
    <rect x={590} y={330} width={580} height={550} fill="#fff" opacity={0.1} />
    <path d="M 880 330 V 880" stroke="#3a2518" strokeWidth={8} />
    <path d="M 590 600 H 1170" stroke="#3a2518" strokeWidth={6} />
    {/* awning */}
    <path d="M 500 250 H 1260 L 1310 340 H 450 Z" fill="#a8302c" />
    {Array.from({ length: 12 }).map((_, i) => (
      <path key={i} d={`M ${500 + i * 63.3} 250 L ${450 + i * 71.6} 340 L ${450 + (i + 1) * 71.6} 340 L ${500 + (i + 1) * 63.3} 250 Z`} fill={i % 2 ? '#f6ecd8' : '#a8302c'} opacity={i % 2 ? 1 : 0} />
    ))}
    <path d="M 450 340 q 36 24 71 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0 q 36 24 72 0" fill="#7d2420" stroke="#5a1a17" strokeWidth={2} />
    <rect x={640} y={170} width={480} height={86} rx={8} fill="#1c3a2a" stroke="#d9b25b" strokeWidth={5} />
    <text x={880} y={230} fontSize={56} textAnchor="middle" fill="#f1d58b" fontFamily="Georgia, serif" fontWeight={700} letterSpacing={5}>
      RISTORANTE
    </text>
    {/* staff door on the right */}
    <rect x={1450} y={430} width={210} height={450} fill="#59605f" stroke="#333" strokeWidth={5} />
    <rect x={1470} y={450} width={170} height={150} fill="#dfe5e3" />
    <text x={1555} y={500} fontSize={26} textAnchor="middle" fill="#9a2a2a" fontFamily="Arial" fontWeight={700}>SOLO</text>
    <text x={1555} y={534} fontSize={26} textAnchor="middle" fill="#9a2a2a" fontFamily="Arial" fontWeight={700}>PERSONALE</text>
    <circle cx={1636} cy={690} r={8} fill="#d9d4c4" />
    {/* plants */}
    {[480, 1280].map((x) => (
      <g key={x}>
        <path d={`M ${x - 40} 880 L ${x - 30} 780 H ${x + 30} L ${x + 40} 880 Z`} fill="#8f4a2f" />
        {[0, 1, 2, 3, 4].map((i) => (
          <ellipse key={i} cx={x + (i - 2) * 18} cy={730 - Math.abs(i - 2) * -14} rx={18} ry={52} fill="#3f7a46" transform={`rotate(${(i - 2) * 16} ${x + (i - 2) * 18} 780) rotate(${Math.sin(f * 0.05 + i) * 2} ${x} 780)`} />
        ))}
      </g>
    ))}
    {/* menu board */}
    <rect x={1240} y={640} width={110} height={160} fill="#2b2b2b" stroke="#8a6a3a" strokeWidth={6} />
    <path d="M 1256 670 H 1334 M 1256 700 H 1320 M 1256 730 H 1334 M 1256 760 H 1310" stroke="#eee" strokeWidth={4} opacity={0.8} />
    {/* pavement */}
    <rect x={-300} y={880} width={2520} height={400} fill="#a59d90" />
    {Array.from({ length: 20 }).map((_, i) => (
      <path key={i} d={`M ${-300 + i * 130} 880 L ${-400 + i * 190} 1200`} stroke="#8b8478" strokeWidth={3} />
    ))}
    <path d="M -300 960 H 2200 M -300 1040 H 2200" stroke="#8b8478" strokeWidth={3} />
  </g>
);
export const restFrontSet: SetDef = {
  Back: RestFrontBack,
  grade: { glow: '#ffe2a8', glowOp: 0.2, vig: 0.3, sat: 1.1 },
};

// helper re-exports for other modules
export { Character, EMO, noise, smooth, lerp };
