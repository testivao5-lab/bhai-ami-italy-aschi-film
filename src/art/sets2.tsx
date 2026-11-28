import React from 'react';
import { SetDef } from './Stage';
import { BgPerson, Glow, Steam } from './sets1';
import { rand } from './util';

// ═════════════════════════ SHARED FLAT (Naples) ═════════════════════════
const FlatBack: React.FC<{ f: number; opt?: any }> = ({ f, opt }) => {
  const night = !!opt?.night;
  const wall = night ? '#5f5043' : '#d2c3a6';
  const wallD = night ? '#4a3d33' : '#b8a888';
  return (
    <g>
      <defs>
        <linearGradient id="fl-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={wall} />
          <stop offset="1" stopColor={wallD} />
        </linearGradient>
        <linearGradient id="fl-out" x1="0" y1="0" x2="0" y2="1">
          {night ? (
            <>
              <stop offset="0" stopColor="#101632" />
              <stop offset="1" stopColor="#3a2f4e" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#bcd8ee" />
              <stop offset="1" stopColor="#f5e3c0" />
            </>
          )}
        </linearGradient>
        <linearGradient id="fl-shaft" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff6d6" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff6d6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={-300} y={-200} width={2520} height={1200} fill="url(#fl-wall)" />
      {/* peeling paint patches */}
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M ${200 + i * 380} ${140 + (i % 2) * 200} q 40 -30 80 10 q 20 40 -30 60 q -50 10 -50 -70 Z`} fill={wallD} opacity={0.35} />
      ))}
      <rect x={-300} y={860} width={2520} height={400} fill={night ? '#3d2f25' : '#9b7a56'} />
      {Array.from({ length: 22 }).map((_, i) => (
        <path key={i} d={`M ${-300 + i * 120} 860 L ${-380 + i * 170} 1200`} stroke="#000" opacity={0.15} strokeWidth={3} />
      ))}
      <rect x={-300} y={850} width={2520} height={18} fill={night ? '#2a1f18' : '#7d5f40'} />
      {/* window to the neighbour's wall */}
      <rect x={1000} y={120} width={250} height={450} fill="#6f5a45" />
      <rect x={1012} y={132} width={226} height={426} fill="url(#fl-out)" />
      {/* opposite building wall */}
      <rect x={1012} y={300} width={226} height={258} fill={night ? '#5a4a42' : '#c9a98a'} />
      <rect x={1048} y={338} width={60} height={96} fill={night ? '#e8b866' : '#6b5a4a'} />
      <rect x={1148} y={338} width={60} height={96} fill={night ? '#2a2a46' : '#6b5a4a'} />
      <path d="M 1012 480 H 1238" stroke="#222" strokeWidth={2} />
      {[0, 1].map((i) => (
        <rect key={i} x={1034 + i * 96} y={486} width={54} height={52} fill={['#c9594a', '#e8e0cf'][i]} transform={`skewX(${Math.sin(f * 0.06 + i) * 3})`} />
      ))}
      <path d="M 1125 132 V 558 M 1012 345 H 1238" stroke="#5d4a36" strokeWidth={8} />
      <rect x={990} y={568} width={270} height={22} fill="#5a4733" />
      {!night && <path d="M 1000 130 L 1250 130 L 1050 860 L 640 860 Z" fill="url(#fl-shaft)" />}
      {night && <Glow x={1125} y={340} r={260} c="#6c7fd8" o={0.25} id="fl-nw" />}
      {/* Bangladesh flag + shelf */}
      <rect x={1440} y={200} width={150} height={92} fill="#0a6a42" stroke="#222" strokeWidth={3} />
      <circle cx={1512} cy={246} r={28} fill="#d11f2e" />
      <rect x={1380} y={380} width={300} height={12} fill="#5d4733" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={1396 + i * 66} y={336 + (i % 2) * 8} width={42} height={44 - (i % 2) * 8} rx={4} fill={['#4a7f9f', '#c4a04a', '#8f4a4a', '#6a8f5a'][i]} />
      ))}
      {/* clothes line */}
      <path d="M 60 190 Q 400 250 760 190" stroke="#2e2e2e" strokeWidth={3} fill="none" />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={140 + i * 190} y={196 + i * 3} width={96} height={150 - i * 10} fill={['#d8d2c4', '#4f6a85', '#a6564a'][i]} transform={`skewX(${Math.sin(f * 0.05 + i) * 2})`} opacity={0.95} />
      ))}
      {/* kitchenette */}
      <rect x={610} y={560} width={400} height={20} fill="#c9c2b4" />
      <rect x={610} y={580} width={400} height={290} fill="#a8a095" stroke="#555" strokeWidth={3} />
      <path d="M 740 580 V 870 M 880 580 V 870" stroke="#555" strokeWidth={3} />
      <rect x={640} y={530} width={110} height={30} rx={6} fill="#555" />
      <rect x={780} y={470} width={200} height={90} fill="#b8b0a2" stroke="#555" strokeWidth={3} />
      <rect x={640} y={430} width={340} height={30} fill="#8f8776" />
      {/* kettle & pot */}
      <path d="M 820 560 L 830 510 H 890 L 900 560 Z" fill="#9aa1a6" stroke="#333" strokeWidth={3} />
      <ellipse cx={860} cy={510} rx={30} ry={8} fill="#7d8489" />
      <Steam x={860} y={510} f={f} n={3} w={20} o={0.16} h={120} />
      {/* fridge */}
      <rect x={250} y={0} width={0} height={0} fill="none" />
      {/* cabinet */}
      <rect x={640} y={150} width={340} height={230} fill="#8a6b4a" stroke="#4a3727" strokeWidth={4} />
      <path d="M 810 150 V 380" stroke="#4a3727" strokeWidth={4} />
      <circle cx={796} cy={270} r={6} fill="#d9c9a0" />
      <circle cx={824} cy={270} r={6} fill="#d9c9a0" />
      {/* night lamp */}
      {night && (
        <>
          <Glow x={470} y={260} r={560} c="#ffb766" o={0.4} id="fl-lamp" sy={0.9} />
          <Glow x={1520} y={420} r={420} c="#ffb766" o={0.28} id="fl-lamp2" />
        </>
      )}
      <path d="M 470 0 V 200" stroke="#222" strokeWidth={4} />
      <path d="M 430 250 L 450 200 H 490 L 510 250 Z" fill="#c98a45" />
      <ellipse cx={470} cy={250} rx={40} ry={8} fill="#ffdf9a" />
    </g>
  );
};

const FlatFront: React.FC<{ f: number; opt?: any }> = ({ opt }) => {
  const night = !!opt?.night;
  return (
    <g>
      {/* Naim's bed (left) */}
      <rect x={30} y={470} width={30} height={460} fill="#4a3727" />
      <rect x={60} y={700} width={560} height={180} rx={14} fill={night ? '#44566e' : '#6d86a3'} stroke="#2c3a4c" strokeWidth={4} />
      <rect x={60} y={698} width={560} height={30} rx={14} fill="#fff" opacity={0.12} />
      <path d="M 90 760 Q 200 740 320 770 T 600 760" stroke="#000" opacity={0.15} strokeWidth={5} fill="none" />
      <rect x={60} y={880} width={560} height={50} fill="#4a3727" />
      <rect x={70} y={640} width={120} height={70} rx={20} fill="#efe8da" stroke="#9b9486" strokeWidth={3} />
      {/* Anwar's bed (right) */}
      <rect x={1830} y={470} width={30} height={460} fill="#4a3727" />
      <rect x={1270} y={700} width={580} height={180} rx={14} fill={night ? '#6b5a4a' : '#9a7a57'} stroke="#3b2c1e" strokeWidth={4} />
      <rect x={1270} y={698} width={580} height={30} rx={14} fill="#fff" opacity={0.12} />
      <path d="M 1300 770 Q 1450 744 1600 774 T 1840 764" stroke="#000" opacity={0.15} strokeWidth={5} fill="none" />
      <rect x={1270} y={880} width={580} height={50} fill="#4a3727" />
      <rect x={1710} y={640} width={120} height={70} rx={20} fill="#efe8da" stroke="#9b9486" strokeWidth={3} />
      {/* table in the middle */}
      <rect x={640} y={740} width={300} height={22} rx={6} fill="#a8805a" stroke="#4a3727" strokeWidth={3} />
      <rect x={662} y={762} width={18} height={150} fill="#7f5e3f" />
      <rect x={900} y={762} width={18} height={150} fill="#7f5e3f" />
      <rect x={1000} y={760} width={100} height={150} fill="#000" opacity={0} />
    </g>
  );
};
export const flatSet: SetDef = {
  Back: FlatBack,
  Front: FlatFront,
  grade: { tint: '#ffe0b0', tintOp: 0.08, glow: '#ffcf8a', glowOp: 0.12, vig: 0.5 },
};
export const flatNightSet: SetDef = {
  Back: FlatBack,
  Front: FlatFront,
  grade: { tint: '#6c78b8', tintOp: 0.2, glow: '#ff9d45', glowOp: 0.14, vig: 0.62, bright: 0.95 },
};

// ═════════════════════════ BANGLADESH TEA STALL ═════════════════════════
const TeaBack: React.FC<{ f: number }> = ({ f }) => {
  const rickX = ((f * 3.1) % 3000) - 500;
  return (
    <g>
      <defs>
        <linearGradient id="t-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7ec3ea" />
          <stop offset="1" stopColor="#f6eccb" />
        </linearGradient>
      </defs>
      <rect x={-300} y={-200} width={2520} height={1300} fill="url(#t-sky)" />
      {[0, 1, 2].map((i) => (
        <g key={i} opacity={0.9}>
          <ellipse cx={300 + i * 600 + ((f * 0.2) % 200)} cy={140 + (i % 2) * 60} rx={150} ry={36} fill="#fff" />
          <ellipse cx={380 + i * 600 + ((f * 0.2) % 200)} cy={120 + (i % 2) * 60} rx={90} ry={34} fill="#fff" />
        </g>
      ))}
      {/* far trees */}
      <rect x={-300} y={480} width={2520} height={200} fill="#5d9a54" />
      {Array.from({ length: 14 }).map((_, i) => (
        <circle key={i} cx={-100 + i * 170} cy={470 + (i % 3) * 20} r={90 + (i % 4) * 14} fill={['#4c8a48', '#5a9a52', '#3f7a40'][i % 3]} />
      ))}
      {/* banana trees */}
      {[100, 1750].map((x) => (
        <g key={x}>
          <rect x={x - 10} y={430} width={20} height={330} fill="#78a85a" />
          {[-2, -1, 0, 1, 2].map((i) => (
            <path key={i} d={`M ${x} 440 Q ${x + i * 90} ${380 - Math.abs(i) * -20} ${x + i * 160} ${470 + Math.abs(i) * 30}`} stroke="#4a9a3f" strokeWidth={34} fill="none" strokeLinecap="round" transform={`rotate(${Math.sin(f * 0.04 + i) * 1.2} ${x} 440)`} />
          ))}
        </g>
      ))}
      {/* shops row */}
      {[
        { x: 1300, w: 330, c: '#b8956a' },
        { x: 1640, w: 300, c: '#9aa27a' },
      ].map((s, i) => (
        <g key={i}>
          <rect x={s.x} y={420} width={s.w} height={340} fill={s.c} />
          <path d={`M ${s.x - 24} 430 L ${s.x + s.w + 24} 430 L ${s.x + s.w} 380 L ${s.x} 380 Z`} fill="#8f5a3a" />
          <rect x={s.x + 30} y={500} width={s.w - 60} height={220} fill="#2e2a24" />
          {[0, 1, 2, 3].map((k) => (
            <rect key={k} x={s.x + 46 + k * 60} y={520 + (k % 2) * 30} width={44} height={60} fill={['#d94f3a', '#e8c04a', '#4a8fd9', '#6ab04a'][k]} />
          ))}
        </g>
      ))}
      {/* poles + wires */}
      <rect x={1230} y={200} width={14} height={600} fill="#4a4036" />
      <path d="M 1000 240 Q 1240 300 1500 230" stroke="#222" strokeWidth={3} fill="none" />
      <path d="M 1000 270 Q 1240 330 1500 260" stroke="#222" strokeWidth={3} fill="none" />
      {/* road + rickshaw */}
      <rect x={-300} y={760} width={2520} height={400} fill="#b99a6b" />
      <rect x={-300} y={760} width={2520} height={30} fill="#9a7d50" />
      <g transform={`translate(${rickX} 700)`}>
        <rect x={-10} y={-120} width={170} height={10} fill="#e8c04a" />
        <path d="M 0 -110 Q 80 -190 160 -110" fill="#d94f3a" stroke="#333" strokeWidth={3} />
        <rect x={10} y={-70} width={140} height={60} rx={10} fill="#e8c04a" stroke="#333" strokeWidth={3} />
        <rect x={30} y={-60} width={100} height={40} fill="#4a8fd9" />
        <circle cx={0} cy={30} r={44} fill="none" stroke="#222" strokeWidth={8} />
        <circle cx={160} cy={30} r={44} fill="none" stroke="#222" strokeWidth={8} />
        <path d="M 0 30 L 160 30 M 80 -10 L 160 30" stroke="#222" strokeWidth={6} />
        <BgPerson x={-80} y={-60} s={0.5} f={f} coat="#5a8a4a" seed={4} walk={false} />
        <path d={`M -80 100 l ${Math.sin(f * 0.3) * 12} 40`} stroke="#222" strokeWidth={0} />
      </g>
      <BgPerson x={2300 - ((f * 1.2) % 2800)} y={610} s={0.48} f={f} walk coat="#c0b08a" seed={9} />
      {/* tea stall (main) */}
      <path d="M 280 330 L 1180 330 L 1260 470 L 200 470 Z" fill="#8f4f2e" stroke="#4a2a18" strokeWidth={4} />
      {Array.from({ length: 16 }).map((_, i) => (
        <path key={i} d={`M ${280 + i * 56} 330 L ${200 + i * 66} 470`} stroke="#6f3a20" strokeWidth={4} opacity={0.65} />
      ))}
      <rect x={236} y={470} width={16} height={330} fill="#7a5a36" />
      <rect x={1200} y={470} width={16} height={330} fill="#7a5a36" />
      <rect x={252} y={470} width={948} height={330} fill="#3b2b1e" />
      <rect x={252} y={470} width={948} height={330} fill="#ffcf7a" opacity={0.12} />
      <rect x={470} y={346} width={500} height={90} rx={8} fill="#1f5a3a" stroke="#f1d58b" strokeWidth={5} />
      <text x={720} y={408} fontSize={56} textAnchor="middle" fill="#fff4cf" fontFamily="'Hind Siliguri', sans-serif" fontWeight={700}>
        আলাউদ্দিন টি স্টল
      </text>
      <path d="M 330 470 V 560 M 380 470 V 590" stroke="#4a3a2a" strokeWidth={3} />
      <path d="M 360 480 Q 380 560 350 620 Q 340 560 360 480" fill="#e8c04a" />
      {/* biscuit jars + kettles */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={300 + i * 70} y={620} width={52} height={80} rx={8} fill="#d8ecf2" stroke="#6a8a96" strokeWidth={3} opacity={0.9} />
          <rect x={304 + i * 70} y={660} width={44} height={36} fill={['#c98f4a', '#e8c04a', '#b8663a', '#d9a05a'][i]} />
          <rect x={296 + i * 70} y={612} width={60} height={12} rx={4} fill="#d94f3a" />
        </g>
      ))}
      <rect x={640} y={710} width={560} height={90} fill="#5d4733" />
      <path d="M 880 710 L 870 640 H 980 L 990 710 Z" fill="#9aa1a6" stroke="#333" strokeWidth={3} />
      <path d="M 980 660 Q 1030 640 1020 690" stroke="#333" strokeWidth={6} fill="none" />
      <rect x={1060} y={700} width={110} height={20} fill="#2a2a2a" />
      <ellipse cx={1115} cy={694} rx={40} ry={9} fill="#ff8a1f" opacity={0.9} />
      <Steam x={925} y={640} f={f} n={5} w={30} o={0.3} h={200} />
      <BgPerson x={1060} y={400} s={0.9} f={f} coat="#e8e0cf" seed={6} skin="#b88356" />
      <rect x={252} y={730} width={948} height={12} fill="#7a5a36" />
    </g>
  );
};
const TeaFront: React.FC<{ f: number }> = ({ f }) => (
  <g>
    {/* bench + table at front */}
    <rect x={430} y={780} width={880} height={26} rx={6} fill="#9a7650" stroke="#4a3320" strokeWidth={3} />
    <rect x={450} y={806} width={20} height={150} fill="#6f5036" />
    <rect x={1270} y={806} width={20} height={150} fill="#6f5036" />
    <rect x={430} y={840} width={880} height={170} fill="#9a7650" opacity={0} />
    {/* low table in front of them */}
    <rect x={380} y={880} width={980} height={26} rx={8} fill="#b08a5c" stroke="#4a3320" strokeWidth={3} />
    <rect x={410} y={906} width={22} height={180} fill="#7f5e3f" />
    <rect x={1310} y={906} width={22} height={180} fill="#7f5e3f" />
    {[560, 860, 1100].map((x, i) => (
      <g key={x}>
        <path d={`M ${x - 22} 840 L ${x - 16} 880 H ${x + 16} L ${x + 22} 840 Z`} fill="#e6f0f2" opacity={0.85} stroke="#6a8a96" strokeWidth={2} />
        <rect x={x - 19} y={856} width={38} height={20} fill="#b8672e" opacity={0.85} />
        {i < 2 && <Steam x={x} y={838} f={f + i * 20} n={2} w={8} o={0.2} h={50} />}
      </g>
    ))}
    <ellipse cx={720} cy={872} rx={44} ry={8} fill="#fff" opacity={0.0} />
  </g>
);
export const teaSet: SetDef = {
  Back: TeaBack,
  Front: TeaFront,
  grade: { glow: '#ffe7a6', glowOp: 0.22, vig: 0.38, sat: 1.1 },
};

// ═════════════════════════ VILLAGE ROOMS (Rafi / Mother) ═════════════════════════
const RoomBack: React.FC<{ f: number; opt?: any }> = ({ f, opt }) => {
  const maa = opt?.variant === 'maa';
  const eve = !!opt?.evening;
  const wall = maa ? '#d8c3a0' : '#a9c8b8';
  const wallD = maa ? '#b9a07a' : '#86ab9a';
  return (
    <g>
      <defs>
        <linearGradient id="r-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={wall} />
          <stop offset="1" stopColor={wallD} />
        </linearGradient>
        <linearGradient id="r-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={eve ? '#f4a95e' : '#8cc8ee'} />
          <stop offset="1" stopColor={eve ? '#ffe0a0' : '#e8f2d8'} />
        </linearGradient>
      </defs>
      <rect x={-300} y={-200} width={2520} height={1200} fill="url(#r-wall)" />
      <rect x={-300} y={640} width={2520} height={230} fill={maa ? '#a98a62' : '#6f9a88'} opacity={0.65} />
      <rect x={-300} y={632} width={2520} height={12} fill="#fff" opacity={0.25} />
      <rect x={-300} y={870} width={2520} height={300} fill="#8a7a66" />
      {Array.from({ length: 20 }).map((_, i) => (
        <path key={i} d={`M ${-300 + i * 130} 870 L ${-380 + i * 190} 1200`} stroke="#000" opacity={0.12} strokeWidth={3} />
      ))}
      {/* window with outdoor greens */}
      <rect x={1330} y={140} width={300} height={400} fill="#6a4a30" />
      <rect x={1346} y={156} width={268} height={368} fill="url(#r-sky)" />
      <circle cx={1450} cy={470} r={90} fill="#4f9248" />
      <circle cx={1540} cy={480} r={80} fill="#3f8040" />
      <rect x={1346} y={500} width={268} height={24} fill="#5aa04e" />
      <path d="M 1480 156 V 524 M 1346 340 H 1614" stroke="#6a4a30" strokeWidth={8} />
      <path d="M 1346 156 L 1346 524" stroke="#4a3320" strokeWidth={10} />
      <rect x={1310} y={150} width={36} height={380} fill="#7a5a3a" />
      <rect x={1614} y={150} width={36} height={380} fill="#7a5a3a" />
      <path d="M 1346 156 H 1614 L 1480 860 H 1100 Z" fill={eve ? '#ffcf7a' : '#fff6d6'} opacity={eve ? 0.22 : 0.18} />
      {/* ceiling fan */}
      <path d="M 700 -40 V 60" stroke="#333" strokeWidth={5} />
      <g transform={`translate(700 76)`}>
        <ellipse cx={0} cy={0} rx={22} ry={12} fill="#444" />
        <g transform={`rotate(${f * 16})`} opacity={0.88}>
          {[0, 120, 240].map((a) => (
            <ellipse key={a} cx={0} cy={0} rx={150} ry={12} fill="#c8c0b0" stroke="#555" strokeWidth={3} transform={`rotate(${a}) translate(120 0) scale(1 0.8)`} />
          ))}
        </g>
      </g>
      {/* bulb */}
      <path d="M 1000 -40 V 180" stroke="#333" strokeWidth={3} />
      <circle cx={1000} cy={196} r={22} fill="#fff3c0" />
      <Glow x={1000} y={200} r={520} c="#ffe4a0" o={eve ? 0.2 : 0.35} id="r-bulb" sy={0.9} />
      {/* wall items */}
      {maa ? (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <rect x={300 + i * 150} y={200 + (i % 2) * 40} width={110} height={140} fill="#5a4330" />
              <rect x={310 + i * 150} y={210 + (i % 2) * 40} width={90} height={120} fill="#e8dcc0" />
              <circle cx={355 + i * 150} cy={255 + (i % 2) * 40} r={20} fill="#b88356" />
              <rect x={332 + i * 150} y={278 + (i % 2) * 40} width={46} height={40} fill="#7a5a4a" />
            </g>
          ))}
          <rect x={560} y={480} width={200} height={20} fill="#5d4733" />
          <ellipse cx={660} cy={470} rx={22} ry={10} fill="#c98a45" />
          <path d="M 660 460 q -4 -26 0 -34 q 6 14 0 34" fill="#ffd77a" opacity={0.9 + Math.sin(f * 0.3) * 0.1} />
        </>
      ) : (
        <>
          <rect x={380} y={170} width={150} height={190} fill="#f4f0e2" stroke="#6a5a4a" strokeWidth={4} />
          <rect x={380} y={170} width={150} height={44} fill="#c94a3a" />
          <path d="M 395 240 H 515 M 395 270 H 515 M 395 300 H 515 M 395 330 H 515" stroke="#8a8a8a" strokeWidth={2} />
          <rect x={620} y={250} width={110} height={160} fill="#6a5a4a" />
          <rect x={632} y={262} width={86} height={136} fill="#b8d4e0" />
          <path d="M 20 210 H 300" stroke="#333" strokeWidth={3} />
          {[0, 1].map((i) => (
            <rect key={i} x={60 + i * 120} y={216} width={90} height={150} fill={['#d8d2c4', '#4f7a90'][i]} transform={`skewX(${Math.sin(f * 0.05 + i) * 2})`} />
          ))}
        </>
      )}
      {/* tin trunk */}
      <rect x={110} y={760} width={220} height={150} rx={10} fill="#6a7f8f" stroke="#2a3a46" strokeWidth={4} />
      <path d="M 110 820 H 330" stroke="#2a3a46" strokeWidth={3} />
      <rect x={200} y={800} width={40} height={26} rx={4} fill="#d9c96a" />
    </g>
  );
};
const RoomFront: React.FC<{ f: number; opt?: any }> = ({ opt }) => {
  const maa = opt?.variant === 'maa';
  const bag = !!opt?.bag;
  return (
    <g>
      {/* wooden bed with colourful sheet */}
      <rect x={560} y={760} width={1080} height={190} rx={12} fill={maa ? '#b3486a' : '#d99a3c'} stroke="#4a3320" strokeWidth={4} />
      <rect x={560} y={758} width={1080} height={34} rx={12} fill="#fff" opacity={0.14} />
      {Array.from({ length: 12 }).map((_, i) => (
        <g key={i} opacity={0.5}>
          <circle cx={600 + i * 90} cy={830} r={14} fill="#fff" />
          <circle cx={600 + i * 90} cy={830} r={6} fill={maa ? '#7a1f3a' : '#a85f1a'} />
          <circle cx={644 + i * 90} cy={890} r={14} fill="#fff" />
          <circle cx={644 + i * 90} cy={890} r={6} fill={maa ? '#7a1f3a' : '#a85f1a'} />
        </g>
      ))}
      <rect x={540} y={940} width={1120} height={36} fill="#6f4a2c" />
      <rect x={560} y={976} width={28} height={110} fill="#5a3a22" />
      <rect x={1612} y={976} width={28} height={110} fill="#5a3a22" />
      <rect x={1610} y={520} width={34} height={440} fill="#5a3a22" />
      <rect x={520} y={560} width={34} height={400} fill="#5a3a22" />
      <rect x={1560} y={700} width={110} height={80} rx={26} fill="#f2ead8" stroke="#9b9486" strokeWidth={3} />
      {bag && (
        <g>
          <path d="M 880 760 L 890 690 L 1080 690 L 1090 760 Z" fill="#2e4a6a" stroke="#1a2a3a" strokeWidth={4} />
          <rect x={870} y={750} width={230} height={30} rx={10} fill="#27405c" />
          <path d="M 910 690 q 70 -50 140 0" stroke="#1a2a3a" strokeWidth={8} fill="none" />
          <rect x={930} y={668} width={90} height={30} rx={6} fill="#e8e0cf" />
          <rect x={960} y={650} width={70} height={30} rx={6} fill="#c9594a" />
        </g>
      )}
      {/* small table */}
      {opt?.table && (
        <g>
          <rect x={160} y={840} width={300} height={22} rx={6} fill="#a8805a" />
          <rect x={180} y={862} width={16} height={120} fill="#7f5e3f" />
          <rect x={420} y={862} width={16} height={120} fill="#7f5e3f" />
        </g>
      )}
    </g>
  );
};
export const rafiRoomSet: SetDef = {
  Back: RoomBack,
  Front: RoomFront,
  grade: { glow: '#ffe2a0', glowOp: 0.18, vig: 0.45 },
};
export const maaRoomSet: SetDef = {
  Back: RoomBack,
  Front: RoomFront,
  grade: { tint: '#ffd6a0', tintOp: 0.16, glow: '#ffb060', glowOp: 0.2, vig: 0.55 },
};

// ═════════════════════════ VILLAGE HOUSE EXTERIOR (afternoon) ═════════════════════════
const HouseBack: React.FC<{ f: number }> = ({ f }) => (
  <g>
    <defs>
      <linearGradient id="h-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#74b4e2" />
        <stop offset="0.7" stopColor="#f8dca6" />
        <stop offset="1" stopColor="#f7c985" />
      </linearGradient>
    </defs>
    <rect x={-300} y={-200} width={2520} height={1300} fill="url(#h-sky)" />
    <Glow x={1500} y={300} r={500} c="#fff2c0" o={0.8} id="h-sun" />
    <rect x={-300} y={560} width={2520} height={160} fill="#5d9a50" />
    {Array.from({ length: 12 }).map((_, i) => (
      <circle key={i} cx={-100 + i * 190} cy={560 + (i % 3) * 14} r={100 + (i % 4) * 14} fill={['#4a8a44', '#5a9a50', '#3f7a3c'][i % 3]} />
    ))}
    {/* house */}
    <rect x={430} y={420} width={760} height={380} fill="#d9c29c" stroke="#7a6445" strokeWidth={4} />
    <path d="M 380 430 L 810 250 L 1240 430 Z" fill="#8c5a38" stroke="#4a2c18" strokeWidth={4} />
    {Array.from({ length: 14 }).map((_, i) => (
      <path key={i} d={`M ${810 + (i - 7) * 10} 262 L ${380 + i * 62} 430`} stroke="#6a3f24" strokeWidth={4} opacity={0.6} />
    ))}
    <rect x={500} y={520} width={150} height={150} fill="#5a3a22" />
    <rect x={512} y={532} width={126} height={126} fill="#87b5d0" />
    <path d="M 575 532 V 658 M 512 595 H 638" stroke="#5a3a22" strokeWidth={6} />
    <rect x={740} y={520} width={170} height={280} fill="#6a4a30" />
    <rect x={752} y={532} width={146} height={268} fill="#8a6a46" />
    <rect x={990} y={520} width={150} height={150} fill="#5a3a22" />
    <rect x={1002} y={532} width={126} height={126} fill="#87b5d0" />
    <path d="M 1065 532 V 658 M 1002 595 H 1128" stroke="#5a3a22" strokeWidth={6} />
    {/* kitchen hut + smoke */}
    <rect x={1280} y={560} width={260} height={240} fill="#c4a67c" />
    <path d="M 1250 570 L 1410 470 L 1570 570 Z" fill="#7a5030" />
    <rect x={1470} y={440} width={30} height={90} fill="#8a6a4a" />
    <Steam x={1485} y={440} f={f} n={5} w={30} o={0.3} c="#d8d2c8" h={260} />
    {/* tree */}
    <rect x={1700} y={420} width={40} height={380} fill="#6a4a2c" />
    <circle cx={1720} cy={360} r={150} fill="#3f8a3c" />
    <circle cx={1620} cy={420} r={100} fill="#4a9a46" />
    <circle cx={1820} cy={420} r={100} fill="#4a9a46" />
    {/* yard */}
    <rect x={-300} y={800} width={2520} height={400} fill="#c9a77a" />
    <rect x={-300} y={800} width={2520} height={20} fill="#b08c60" />
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(${300 + i * 90 + Math.sin(f * 0.04 + i * 2) * 60} ${900 + i * 40})`}>
        <ellipse cx={0} cy={0} rx={22} ry={16} fill={['#c0452f', '#e8e0cf', '#8a4a2a'][i]} />
        <circle cx={18} cy={-14} r={9} fill={['#c0452f', '#e8e0cf', '#8a4a2a'][i]} />
        <path d="M 26 -14 l 8 3 l -8 3 Z" fill="#e8b020" />
        <path d="M 12 -22 q 3 -8 6 0" stroke="#d11f2e" strokeWidth={4} fill="none" />
      </g>
    ))}
    {/* fence */}
    {Array.from({ length: 24 }).map((_, i) => (
      <rect key={i} x={-200 + i * 100} y={740} width={10} height={90} fill="#8a6a46" />
    ))}
    <path d="M -300 770 H 2200 M -300 810 H 2200" stroke="#8a6a46" strokeWidth={6} />
  </g>
);
export const houseSet: SetDef = {
  Back: HouseBack,
  grade: { glow: '#ffd28a', glowOp: 0.3, vig: 0.4, sat: 1.1 },
};

export const voidSet: SetDef = {
  Back: () => <rect x={-300} y={-300} width={2520} height={1700} fill="#0a0910" />,
  grade: { vig: 0.5 },
};
export { rand };
