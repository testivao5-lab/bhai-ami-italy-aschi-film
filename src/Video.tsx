import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import timeline from './data/timeline.json';
import { SHOTS } from './shots';
import { Ctx, Seg, StageView, speakerOf } from './art/Stage';
import { FONT } from './art/ui';
import { clamp } from './art/util';

type Shot = (typeof timeline.shots)[number];

const ShotView: React.FC<{ shot: Shot }> = ({ shot }) => {
  const lf = useCurrentFrame();
  const segs: Seg[] = SHOTS[shot.id];
  if (!segs) return <AbsoluteFill style={{ background: '#400' }} />;
  const p = lf / Math.max(1, shot.dur);
  let idx = 0;
  let prev = 0;
  for (let i = 0; i < segs.length; i++) {
    const u = i === segs.length - 1 ? 1.01 : segs[i].until ?? 1;
    if (p < u) {
      idx = i;
      break;
    }
    prev = u;
    idx = i;
  }
  const seg = segs[idx];
  const until = idx === segs.length - 1 ? 1 : seg.until ?? 1;
  const startF = Math.round(prev * shot.dur);
  const durF = Math.max(1, Math.round(until * shot.dur) - startF);
  const ctx: Ctx = { f: shot.from + lf, lf: lf - startF, dur: durF, p: clamp((lf - startF) / durF), speaker: speakerOf(shot.speaker) };
  return (
    <AbsoluteFill>
      <StageView seg={seg} ctx={ctx} uid={`s${idx}`} />
    </AbsoluteFill>
  );
};

// ───────────── captions ─────────────
interface Cap {
  from: number;
  to: number;
  text: string;
  label: string;
}
const splitPhrases = (t: string): string[] => {
  const raw = t.split(/(?<=[।?!])\s+/).filter(Boolean);
  const out: string[] = [];
  for (const r of raw) {
    if (r.length <= 46) out.push(r);
    else {
      const parts = r.split(/(?<=,)\s+/);
      let cur = '';
      for (const p of parts) {
        if ((cur + ' ' + p).trim().length > 46 && cur) {
          out.push(cur);
          cur = p;
        } else cur = (cur + ' ' + p).trim();
      }
      if (cur) out.push(cur);
    }
  }
  return out.flatMap((s) => {
    if (s.length <= 62) return [s];
    const w = s.split(' ');
    const half = Math.ceil(w.length / 2);
    return [w.slice(0, half).join(' '), w.slice(half).join(' ')];
  });
};
const CAPS: Cap[] = [];
timeline.shots.forEach((s) => {
  s.lines.forEach((l) => {
    const ph = splitPhrases(l.text);
    const total = ph.reduce((a, p) => a + p.length, 0) || 1;
    let t = l.start;
    ph.forEach((p, i) => {
      const d = ((l.end - l.start) * p.length) / total;
      const end = i === ph.length - 1 ? l.end + 0.35 : t + d;
      CAPS.push({ from: Math.round(t * 30), to: Math.round(end * 30), text: p, label: s.speaker });
      t += d;
    });
  });
});
CAPS.sort((a, b) => a.from - b.from);

const Captions: React.FC = () => {
  const f = useCurrentFrame();
  let cap: Cap | null = null;
  for (const c of CAPS) if (f >= c.from && f < c.to) cap = c;
  if (!cap) return null;
  const a = clamp((f - cap.from) / 4) * clamp((cap.to - f) / 4);
  const dialogue = !!cap.label;
  const italic = /[A-Za-z]/.test(cap.text);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54, opacity: a }}>
      {dialogue && (
        <div style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: '#2b1a0b', background: '#ffcf7a', borderRadius: 14, padding: '2px 18px', marginBottom: 8, letterSpacing: 1 }}>{cap.label}</div>
      )}
      <div
        style={{
          fontFamily: FONT,
          fontSize: 48,
          fontWeight: dialogue ? 600 : 500,
          fontStyle: italic ? 'italic' : 'normal',
          color: dialogue ? '#fff3c4' : '#ffffff',
          background: 'rgba(8,8,12,0.55)',
          padding: '8px 34px 12px',
          borderRadius: 18,
          textShadow: '0 2px 8px rgba(0,0,0,0.85)',
          maxWidth: 1560,
          textAlign: 'center',
          lineHeight: 1.3,
        }}
      >
        {cap.text}
      </div>
    </AbsoluteFill>
  );
};

// ───────────── scene fades ─────────────
const Fades: React.FC = () => {
  const f = useCurrentFrame();
  let o = 0;
  const shots = timeline.shots;
  shots.forEach((s, i) => {
    const prevScene = i > 0 ? shots[i - 1].scene : 0;
    const nextScene = i < shots.length - 1 ? shots[i + 1].scene : 99;
    if (s.scene !== prevScene) {
      const k = clamp((f - s.from) / 16);
      if (f >= s.from && f < s.from + 16) o = Math.max(o, 1 - k);
    }
    if (s.scene !== nextScene && s.id !== '08.19') {
      const end = s.from + s.dur;
      if (f >= end - 12 && f < end) o = Math.max(o, clamp((f - (end - 12)) / 12));
    }
    if (s.id === '08.18') {
      const end = s.from + s.dur;
      if (f >= end - 30) o = Math.max(o, clamp((f - (end - 30)) / 30));
    }
  });
  return <AbsoluteFill style={{ background: '#000', opacity: o, pointerEvents: 'none' }} />;
};

export const Main: React.FC = () => (
  <AbsoluteFill style={{ background: '#000' }}>
    <Audio src={staticFile('audio.wav')} />
    {timeline.shots.map((s) => (
      <Sequence key={s.id} from={s.from} durationInFrames={Math.max(1, s.dur)} layout="none">
        <ShotView shot={s} />
      </Sequence>
    ))}
    <Captions />
    <Fades />
  </AbsoluteFill>
);
