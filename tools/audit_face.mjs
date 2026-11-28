#!/usr/bin/env node
/**
 * audit_face.mjs — frame-by-frame: while a voice is on the track, whose face is the
 * audience actually looking at?
 *
 * The mouth can be right and the film still reads as "someone else is saying my line"
 * when the shot is parked on the *listener* (or on a phone insert, or on a wide two-shot
 * where the listening brother is the big face near the lens). This walks every frame of
 * the real shot table with Video.tsx's segment timing, the eased camera of Stage.tsx and
 * the actor offsets, projects each head into screen space and reports:
 *
 *   LISTENER-LEADS   voice active, a silent face is bigger / more central than the speaker's
 *   SPEAKER-OFF      voice active, the speaker's head is not on screen at all
 *   PIP-ONLY         the speaker is only present inside a small inset
 *   OCCLUDED         the speaker's head is behind a set-front / overlay plate
 *
 * Exit 1 if anything fails.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const W = 1920, H = 1080;
const NAME = { 'রাফি': 'rafi', 'আনোয়ার': 'anwar', 'সোহেল': 'sohel', 'মা': 'maa', 'নাইম': 'naim', 'নাঈম': 'naim', 'ম্যানেজার': 'manager' };
const b = await esbuild.build({ entryPoints: ['src/shots.tsx'], bundle: true, format: 'esm', write: false, jsx: 'automatic', loader: { '.json': 'json' }, logLevel: 'silent', external: ['react', 'react-dom'] });
fs.mkdirSync('.tmpwork', { recursive: true });
fs.writeFileSync('.tmpwork/face.mjs', b.outputFiles[0].text);
const { SHOTS } = await import(path.resolve('.tmpwork/face.mjs'));
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const speech = JSON.parse(fs.readFileSync('src/data/speech.json', 'utf8'));

const speakerAt = (f) => { for (const l of speech) if (f >= l.a - 1 && f <= l.b + 2) return l.who || null; return null; };
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const camAt = (cam, p) => {
  const k = cam.ease === 'lin' ? p : ease(p);
  return { x: cam.x + ((cam.x1 ?? cam.x) - cam.x) * k, y: cam.y + ((cam.y1 ?? cam.y) - cam.y) * k, z: cam.z + ((cam.z1 ?? cam.z) - cam.z) * k };
};
const segAt = (segs, p) => { let idx = 0; for (let i = 0; i < segs.length; i++) { const u = i === segs.length - 1 ? 1.01 : (segs[i].until ?? 1); if (p < u) { idx = i; break; } idx = i; } return [segs[idx], idx]; };
const HR = 112; // head half-width in local units
// Character.tsx draws each face at its own width — the gate has to use the real one
const HEADW = { rafi: 0.9, anwar: 1.0, maa: 0.97, naim: 1.14, sohel: 1.04, manager: 1.07 };
const project = (a, cam) => {
  const s = a.s ?? 1;
  return { who: a.who, x: W / 2 + cam.z * (a.x - cam.x), y: H / 2 + cam.z * ((a.y ?? 430) - cam.y), r: HR * s * cam.z * (HEADW[a.who] ?? 1) };
};
const pipWho = (seg) => {
  const src = typeof seg?.screen === 'function' ? seg.screen.toString() : '';
  const names = [...src.matchAll(/who: *'(rafi|anwar|maa|naim|sohel|manager)'/g)].map((m) => m[1]);
  return names;
};

const seen = new Map(); // shot -> Map(kind -> count)
let frames = 0;
for (const shot of tl.shots) {
  const segs = SHOTS[shot.id] || [];
  if (!segs.length) continue;
  for (let f = shot.from; f < shot.from + shot.dur; f += 3) {
    const whoRaw = speakerAt(f);
    const who = /^[a-z]+$/.test(whoRaw) ? whoRaw : (NAME[whoRaw] || '');
    // the phone-screen lines ('read') are handled below; the rest map to a character
    const isRead = whoRaw === 'read';
    if (!whoRaw || (!isRead && !(NAME[whoRaw] || /^[a-z]+$/.test(whoRaw)))) continue;
    frames++;
    const p = (f - shot.from) / shot.dur;
    const [seg] = segAt(segs, p);
    const cam = camAt(seg.cam, Math.min(1, Math.max(0, p * 1)));
    const faces = (seg.actors ?? []).filter((a) => a && a.who).map((a) => project(a, cam));
    const maySpeak = (a) => a.speak !== false;
    const spk = faces.find((x) => x.who === who);
    const pips = pipWho(seg);
    const on = (x) => x.x > x.r * 0.4 && x.x < W - x.r * 0.4 && x.y > -x.r * 0.1 && x.y < H + x.r * 0.1;
    const centreness = (x) => Math.hypot((x.x - W / 2) / W, (x.y - H * 0.46) / H);
    let kind = null;
    // speech.json credits the message-reading lines to 'read' (a phone screen, not a face)
    const textSpeaker = isRead;
    if (!spk) {
      // a text message is filmed as the message: the words on the screen ARE the speaker
      const onScreenText = textSpeaker && (typeof seg.screen === 'function' || typeof seg.over === 'function');
      kind = onScreenText ? null : pips.includes(who) ? 'PIP-ONLY' : 'SPEAKER-OFF';
    } else if (!on(spk)) {
      kind = 'SPEAKER-OFF';
    } else {
      for (const o of faces) {
        if (o.who === who || !on(o)) continue;
        // strict: a listener may sit in the frame, but must clearly be the smaller, more off-axis face
        if (o.r > spk.r * 0.97) { kind = 'LISTENER-BIGGER'; break; }
        if (centreness(o) < centreness(spk) - 0.03 && o.r > spk.r * 0.86) { kind = 'LISTENER-CENTRED'; break; }
      }
    }
    // a big set-front / plate drawn after the actors can bury the face
    if (!kind && seg.top) {
      const t = seg.top.toString().length > 0;
      if (t && /w=19|width=\{?1920|full/i.test(seg.top.toString())) kind = 'OCCLUDED';
    }
    if (process.env.DBG) console.log('dbg', shot.id, f, kind, whoRaw, 'over?', typeof seg.over, 'until', seg.until);
    if (kind) {
      if (!seen.has(shot.id)) seen.set(shot.id, new Map());
      const m = seen.get(shot.id);
      m.set(kind, (m.get(kind) || 0) + 1);
    }
  }
}

const rows = [...seen].sort();
console.log(`checked ${frames} voiced frames across ${tl.shots.length} shots`);
if (!rows.length) { console.log('OK every voiced frame is carried by the face of the person talking.'); process.exit(0); }
console.log(`\nFAIL ${rows.length} shot(s): the voice and the face do not agree\n`);
for (const [id, m] of rows) {
  const shot = tl.shots.find((s) => s.id === id);
  console.log(`  ${id}  ${[...m].map(([k, v]) => `${k}×${v}`).join(' ').padEnd(34)} line=${shot.speaker}`);
}
process.exit(1);
