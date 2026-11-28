import React from 'react';
import { loadFont } from '@remotion/google-fonts/HindSiliguri';
import { Character, EMO } from './Character';
import { restFrontSet } from './sets1';
import { kitchenSet } from './sets1';
import { clamp, easeOut, noise, rand, smooth } from './util';

const { fontFamily } = loadFont('normal', { weights: ['400', '500', '600', '700'], ignoreTooManyRequestsWarning: true });
export const FONT = `${fontFamily}, 'Noto Sans Bengali', sans-serif`;

export const graphemes = (s: string): string[] => {
  try {
    const seg = new (Intl as any).Segmenter('bn', { granularity: 'grapheme' });
    return Array.from(seg.segment(s) as Iterable<{ segment: string }>).map((x) => x.segment);
  } catch {
    return Array.from(s);
  }
};

export const wrapText = (text: string, max: number): string[] => {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > max && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
};

/** soft bokeh backdrop for insert shots */
export const Bokeh: React.FC<{ f: number; colors?: string[]; base?: string }> = ({ f, colors = ['#ffb35c', '#ff8a5c', '#5c8aff'], base = '#120f18' }) => (
  <g>
    <rect x={-400} y={-400} width={2800} height={1900} fill={base} />
    <g style={{ filter: 'blur(26px)' }}>
      {Array.from({ length: 14 }).map((_, i) => (
        <circle key={i} cx={rand(i, 1) * 2000 - 40 + noise(f / 120 + i, i) * 40} cy={rand(i, 2) * 1100 + noise(f / 140 + i, i + 5) * 30} r={50 + rand(i, 3) * 90} fill={colors[i % colors.length]} opacity={0.12 + rand(i, 4) * 0.2} />
      ))}
    </g>
  </g>
);

// ───────── nested mini scene (photo / camera preview) ─────────
export const MiniScene: React.FC<{ w: number; h: number; id: string; kind: 'rest' | 'kitchen'; f: number; outfit?: 'clean' | 'default'; smile?: boolean; zoom?: number }> = ({ w, h, id, kind, f, outfit = 'clean', smile = true, zoom = 1 }) => {
  const set = kind === 'rest' ? restFrontSet : kitchenSet;
  const k = (w / 1920) * 1.0 * zoom;
  return (
    <g>
      <clipPath id={`${id}-c`}>
        <rect x={0} y={0} width={w} height={h} />
      </clipPath>
      <g clipPath={`url(#${id}-c)`}>
        <g transform={`translate(${w / 2} ${h / 2}) scale(${k * 1.55}) translate(${-(kind === 'rest' ? 900 : 880)} ${-(kind === 'rest' ? 600 : 560)})`}>
          <set.Back f={f} />
          <g transform={`translate(${kind === 'rest' ? 900 : 880} ${kind === 'rest' ? 560 : 480}) scale(1.05)`}>
            <Character who="anwar" uid={`${id}-ch`} f={f} emo={smile ? EMO.happy : EMO.tired} mouth={{ open: 0, wide: 0.5 }} outfit={outfit} turn={0} noArms={false} hands={{ l: { x: -150, y: 330, grip: 'rest' }, r: { x: 150, y: 330, grip: 'rest' } }} />
          </g>
          {set.Front && <set.Front f={f} />}
        </g>
      </g>
    </g>
  );
};

// ───────── phone body ─────────
export const Phone: React.FC<{ x: number; y: number; s?: number; rot?: number; children: React.ReactNode; id: string; light?: string }> = ({ x, y, s = 1, rot = 0, children, id, light = '#9fd0ff' }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <ellipse cx={0} cy={30} rx={420} ry={500} fill={light} opacity={0.08} style={{ filter: 'blur(40px)' }} />
    <rect x={-236} y={-486} width={472} height={972} rx={64} fill="#0b0c10" stroke="#3a3d48" strokeWidth={6} />
    <rect x={-222} y={-472} width={444} height={944} rx={52} fill="#000" />
    <clipPath id={`${id}-scr`}>
      <rect x={-216} y={-466} width={432} height={932} rx={46} />
    </clipPath>
    <g clipPath={`url(#${id}-scr)`}>
      <g transform="translate(-216 -466)">{children}</g>
    </g>
    <rect x={-52} y={-460} width={104} height={26} rx={13} fill="#000" />
    <circle cx={30} cy={-447} r={5} fill="#111a2a" />
    <rect x={-84} y={448} width={168} height={6} rx={3} fill="#fff" opacity={0.55} />
  </g>
);
const SW = 432;
const SH = 932;

// ───────── incoming call ─────────
export const CallScreen: React.FC<{ f: number; name: string; sub?: string; who?: 'rafi' | 'anwar' | 'maa'; id: string; accepted?: boolean }> = ({ f, name, sub = 'incoming call…', who = 'rafi', id, accepted }) => (
  <g>
    <defs>
      <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1d2540" />
        <stop offset="1" stopColor="#0b0e1a" />
      </linearGradient>
    </defs>
    <rect width={SW} height={SH} fill={`url(#${id}-bg)`} />
    {[0, 1, 2].map((i) => {
      const t = ((f * 0.02 + i / 3) % 1);
      return <circle key={i} cx={SW / 2} cy={330} r={90 + t * 150} fill="none" stroke="#7fb4ff" strokeWidth={4} opacity={(1 - t) * 0.45} />;
    })}
    <circle cx={SW / 2} cy={330} r={92} fill="#2a3358" />
    <clipPath id={`${id}-av`}>
      <circle cx={SW / 2} cy={330} r={88} />
    </clipPath>
    <g clipPath={`url(#${id}-av)`}>
      <rect x={0} y={200} width={SW} height={260} fill="#3b6f8a" />
      <g transform={`translate(${SW / 2} ${352}) scale(0.62)`}>
        <Character who={who} uid={`${id}-face`} f={0} emo={EMO.happy} mouth={{ open: 0, wide: 0.5 }} noArms />
      </g>
    </g>
    <text x={SW / 2} y={500} fontSize={52} fontWeight={700} fill="#fff" textAnchor="middle" fontFamily={FONT} letterSpacing={3}>
      {name}
    </text>
    <text x={SW / 2} y={548} fontSize={24} fill="#aab6d8" textAnchor="middle" fontFamily={FONT}>
      {accepted ? '00:03' : sub}
    </text>
    <g transform={`translate(${SW / 2 - 100} 790)`}>
      <circle r={42} fill="#e5483f" />
      <path d="M -16 6 Q 0 -10 16 6" stroke="#fff" strokeWidth={7} fill="none" strokeLinecap="round" transform="rotate(180) translate(0 8)" />
    </g>
    <g transform={`translate(${SW / 2 + 100} ${790 + Math.sin(f * 0.5) * 4})`}>
      <circle r={42} fill="#39c36b" />
      <path d="M -14 -14 q -4 24 20 28 l 8 -10 l -12 -8 l -6 6 q -8 -4 -10 -12 l 6 -6 l -8 -12 Z" fill="#fff" />
    </g>
  </g>
);

// ───────── social feed ─────────
export const FeedScreen: React.FC<{ f: number; id: string; caption: string; revealT?: number }> = ({ f, id, caption }) => {
  const lines = wrapText(caption, 22);
  const scroll = Math.min(40, f * 0.9);
  return (
    <g>
      <rect width={SW} height={SH} fill="#f0f2f5" />
      <g transform={`translate(0 ${-scroll})`}>
        <rect width={SW} height={110} fill="#fff" />
        <g transform="translate(30 120)">
          <circle cx={36} cy={36} r={34} fill="#cfd8dc" />
          <clipPath id={`${id}-pa`}>
            <circle cx={36} cy={36} r={34} />
          </clipPath>
          <g clipPath={`url(#${id}-pa)`}>
            <rect width={80} height={80} fill="#7aa6c8" />
            <g transform="translate(36 56) scale(0.3)">
              <Character who="anwar" uid={`${id}-p`} f={0} emo={EMO.happy} mouth={{ open: 0, wide: 0.5 }} outfit="clean" noArms />
            </g>
          </g>
          <text x={88} y={34} fontSize={26} fontWeight={700} fill="#1c1e21" fontFamily={FONT}>
            আনোয়ার
          </text>
          <text x={88} y={62} fontSize={19} fill="#65676b" fontFamily={FONT}>
            নেপলস, ইতালি · ২ ঘণ্টা আগে
          </text>
        </g>
        <rect y={110} width={SW} height={760} fill="#fff" />
        {lines.map((l, i) => (
          <text key={i} x={30} y={236 + i * 36} fontSize={27} fill="#1c1e21" fontFamily={FONT} fontWeight={500}>
            {l}
          </text>
        ))}
        <g transform={`translate(0 ${236 + lines.length * 36 + 10})`}>
          <MiniScene w={SW} h={420} id={`${id}-ph`} kind="rest" f={f} />
        </g>
        <g transform={`translate(30 ${236 + lines.length * 36 + 450})`}>
          <circle cx={14} cy={14} r={13} fill="#1877f2" />
          <text x={36} y={22} fontSize={21} fill="#65676b" fontFamily={FONT}>
            ১২৪ জন · ৩৮টি মন্তব্য
          </text>
        </g>
      </g>
      <rect width={SW} height={92} fill="#1877f2" />
      <text x={26} y={62} fontSize={44} fontWeight={700} fill="#fff" fontFamily="Arial, sans-serif" letterSpacing={-1}>
        facebook
      </text>
    </g>
  );
};

// ───────── chat ─────────
export interface Msg {
  side: 'in' | 'out';
  text?: string;
  at: number; // frame when it appears
  photo?: 'work';
  type?: boolean;
}
export const ChatScreen: React.FC<{ f: number; id: string; title: string; who: 'rafi' | 'anwar' | 'maa' | 'agent'; msgs: Msg[]; typeSpeed?: number }> = ({ f, id, title, who, msgs, typeSpeed = 0.55 }) => {
  let y = 160;
  const out: React.ReactNode[] = [];
  msgs.forEach((m, i) => {
    if (f < m.at) return;
    const age = f - m.at;
    const pop = easeOut(age / 8);
    const text = m.text ?? '';
    const g = graphemes(text);
    const shown = m.type ? g.slice(0, Math.floor(age * typeSpeed * 3)).join('') : text;
    const lines = wrapText(shown.length ? shown : text, 20);
    const full = wrapText(text, 20);
    const h = m.photo ? 250 : full.length * 34 + 28;
    const w = m.photo ? 290 : Math.min(340, Math.max(...full.map((l) => l.length)) * 17 + 40);
    const x = m.side === 'out' ? SW - 24 - w : 24;
    out.push(
      <g key={i} transform={`translate(${x} ${y + (1 - pop) * 20})`} opacity={pop}>
        <rect width={w} height={h} rx={22} fill={m.side === 'out' ? '#0a84ff' : '#e9ebef'} />
        {m.photo ? (
          <g transform="translate(8 8)">
            <clipPath id={`${id}-pc${i}`}>
              <rect width={w - 16} height={h - 16} rx={16} />
            </clipPath>
            <g clipPath={`url(#${id}-pc${i})`}>
              <MiniScene w={w - 16} h={h - 16} id={`${id}-pm${i}`} kind="kitchen" f={f} outfit="default" smile={false} zoom={1.3} />
            </g>
          </g>
        ) : (
          lines.map((l, k) => (
            <text key={k} x={20} y={38 + k * 34} fontSize={26} fill={m.side === 'out' ? '#fff' : '#111'} fontFamily={FONT} fontWeight={500}>
              {l}
            </text>
          ))
        )}
      </g>
    );
    y += h + 18;
  });
  return (
    <g>
      <rect width={SW} height={SH} fill="#fff" />
      <rect width={SW} height={130} fill="#f6f7f9" />
      <path d="M 0 130 H 432" stroke="#dcdfe4" strokeWidth={2} />
      <circle cx={92} cy={82} r={30} fill="#9bb8d3" />
      <clipPath id={`${id}-hd`}>
        <circle cx={92} cy={82} r={30} />
      </clipPath>
      <g clipPath={`url(#${id}-hd)`}>
        {who !== 'agent' ? (
          <g transform="translate(92 98) scale(0.24)">
            <Character who={who} uid={`${id}-hf`} f={0} emo={EMO.neutral} mouth={{ open: 0, wide: 0.5 }} noArms />
          </g>
        ) : (
          <>
            <circle cx={92} cy={74} r={12} fill="#fff" />
            <path d="M 70 112 Q 92 80 114 112 Z" fill="#fff" />
          </>
        )}
      </g>
      <text x={140} y={92} fontSize={30} fontWeight={700} fill="#111" fontFamily={FONT}>
        {title}
      </text>
      <path d="M 30 80 L 50 62 M 30 80 L 50 98" stroke="#0a84ff" strokeWidth={5} strokeLinecap="round" />
      {out}
      <rect x={20} y={SH - 96} width={SW - 40} height={58} rx={29} fill="#f0f1f4" />
    </g>
  );
};

// ───────── camera viewfinder ─────────
export const CameraScreen: React.FC<{ f: number; id: string; flashAt?: number }> = ({ f, id, flashAt = 9999 }) => {
  const fl = f >= flashAt ? 1 - clamp((f - flashAt) / 8) : 0;
  return (
    <g>
      <rect width={SW} height={SH} fill="#000" />
      <g transform="translate(0 110)">
        <MiniScene w={SW} h={640} id={`${id}-cam`} kind="kitchen" f={f} outfit="default" smile={false} zoom={1.5} />
      </g>
      <path d="M 144 110 V 750 M 288 110 V 750 M 0 323 H 432 M 0 537 H 432" stroke="#fff" strokeWidth={1.5} opacity={0.35} />
      <rect x={150} y={330} width={132} height={160} fill="none" stroke="#ffd60a" strokeWidth={3} rx={6} />
      <circle cx={SW / 2} cy={840} r={44} fill="none" stroke="#fff" strokeWidth={6} />
      <circle cx={SW / 2} cy={840} r={34} fill="#fff" />
      <rect width={SW} height={SH} fill="#fff" opacity={fl} />
    </g>
  );
};

// ───────── phone notification ─────────
export const NotifScreen: React.FC<{ f: number; text: string }> = ({ f, text }) => {
  const t = easeOut(f / 10);
  return (
    <g>
      <defs>
        <linearGradient id="nt-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#233045" />
          <stop offset="1" stopColor="#0c1018" />
        </linearGradient>
      </defs>
      <rect width={SW} height={SH} fill="url(#nt-bg)" />
      <text x={SW / 2} y={190} fontSize={110} fill="#fff" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight={300}>
        11:42
      </text>
      <g transform={`translate(24 ${300 - (1 - t) * 60})`} opacity={t}>
        <rect width={SW - 48} height={118} rx={26} fill="#fff" opacity={0.92} />
        <circle cx={52} cy={59} r={28} fill="#bd8458" />
        <text x={96} y={48} fontSize={26} fontWeight={700} fill="#111" fontFamily={FONT}>
          মা
        </text>
        <text x={96} y={86} fontSize={24} fill="#333" fontFamily={FONT}>
          {text}
        </text>
      </g>
    </g>
  );
};

// ───────── ledger paper ─────────
export const Ledger: React.FC<{ f: number; rows: [string, string][]; point?: number }> = ({ f, rows, point = 0 }) => {
  const ink = '#1f3a8a';
  return (
    <g transform="translate(960 560) rotate(-4)">
      <rect x={-380} y={-330} width={760} height={660} fill="#000" opacity={0.3} transform="translate(14 18)" />
      <rect x={-380} y={-330} width={760} height={660} fill="#f3ecd8" stroke="#bdb392" strokeWidth={3} />
      {Array.from({ length: 12 }).map((_, i) => (
        <path key={i} d={`M -380 ${-230 + i * 52} H 380`} stroke="#9fb4d4" strokeWidth={2} opacity={0.7} />
      ))}
      <path d="M -300 -330 V 330" stroke="#d98a8a" strokeWidth={3} />
      <text x={-250} y={-262} fontSize={46} fontWeight={700} fill={ink} fontFamily={FONT}>
        ধারের হিসাব
      </text>
      {rows.map((r, i) => (
        <g key={i} opacity={clamp((f - 4 - i * 5) / 8)}>
          <text x={-250} y={-184 + i * 52} fontSize={34} fill={ink} fontFamily={FONT} fontWeight={i === rows.length - 1 ? 700 : 500}>
            {r[0]}
          </text>
          <text x={330} y={-184 + i * 52} fontSize={34} fill={ink} fontFamily={FONT} textAnchor="end" fontWeight={i === rows.length - 1 ? 700 : 500}>
            {r[1]}
          </text>
        </g>
      ))}
      <path d={`M -260 ${-180 + (rows.length - 1) * 52 - 34} H 340`} stroke={ink} strokeWidth={3} opacity={clamp((f - 30) / 6)} />
      {/* pen */}
      <g transform={`translate(${200 + Math.sin(f * 0.1) * 6} ${-60 + point * 52})`}>
        <rect x={0} y={-6} width={260} height={14} rx={7} fill="#1a1a1a" transform="rotate(-30)" />
        <path d="M -6 0 L 0 -6 L 0 6 Z" fill="#c9a94a" transform="rotate(-30)" />
      </g>
    </g>
  );
};

// ───────── old photo ─────────
export const OldPhoto: React.FC<{ f: number }> = ({ f }) => (
  <g transform={`translate(960 540) rotate(${-3 + Math.sin(f * 0.03) * 0.5})`}>
    <rect x={-480} y={-340} width={960} height={680} fill="#000" opacity={0.35} transform="translate(18 22)" />
    <rect x={-480} y={-340} width={960} height={680} fill="#efe6d0" stroke="#c9bd9c" strokeWidth={3} />
    <clipPath id="op-c">
      <rect x={-430} y={-295} width={860} height={540} />
    </clipPath>
    <g clipPath="url(#op-c)" style={{ filter: 'sepia(0.55) saturate(0.85) contrast(0.95)' }}>
      <rect x={-430} y={-295} width={860} height={540} fill="#9bb7c8" />
      <rect x={-430} y={30} width={860} height={250} fill="#9a8a6a" />
      <path d="M -430 30 L -200 -110 L 0 10 L 200 -150 L 430 20 L 430 40 L -430 40 Z" fill="#6d8f6a" opacity={0.8} />
      <circle cx={330} cy={-190} r={40} fill="#fff4cf" opacity={0.9} />
      <g transform="translate(-130 70) scale(0.78)">
        <Character who="anwar" uid="op-a" f={f} emo={EMO.happy} mouth={{ open: 0, wide: 0.6 }} child outfit="clean" noArms sway={0} />
      </g>
      <g transform="translate(130 100) scale(0.72)">
        <Character who="rafi" uid="op-r" f={f} emo={EMO.happy} mouth={{ open: 0, wide: 0.6 }} child noArms sway={0} seed={5} />
      </g>
      <rect x={-430} y={-295} width={860} height={540} fill="#c9a86a" opacity={0.18} />
    </g>
    <rect x={-430} y={-295} width={860} height={540} fill="none" stroke="#000" strokeOpacity={0.15} strokeWidth={4} />
    <rect x={-60} y={-370} width={120} height={50} fill="#e9dfa8" opacity={0.75} transform="rotate(-3)" />
  </g>
);
export { smooth };
