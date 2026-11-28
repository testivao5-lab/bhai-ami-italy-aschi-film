// Framing gate for dialogue: the person whose line is playing must be IN FRAME and
// must not be dominated by a silent listener sitting in the middle of the picture.
// (Pass 9 — "ekjoner dialogue arekjon bole jacche": the mouth is right, the framing was not.)
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const W = 1920, H = 1080;
const NAME = { 'রাফি': 'rafi', 'আনোয়ার': 'anwar', 'সোহেল': 'sohel', 'মা': 'maa', 'নাইম': 'naim', 'ম্যানেজার': 'manager', 'বাবা': 'baba', 'চাচা': 'chacha', 'রুমি': 'rumi' };

const build = await esbuild.build({ entryPoints: ['src/shots.tsx'], bundle: true, format: 'esm', write: false, jsx: 'automatic', loader: { '.json': 'json' }, logLevel: 'silent', external: ['react', 'react-dom'] });
fs.mkdirSync('.tmpwork', { recursive: true });
const tmp = path.resolve('.tmpwork/audit_frame.mjs');
fs.writeFileSync(tmp, build.outputFiles[0].text);
const { SHOTS } = await import(tmp);
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));

// head sits this far above the actor's ground point, with this radius (Character.tsx geometry)
const HEAD_UP = 0, HEAD_R = 112;
const project = (a, cam) => {
  const s = a.s ?? 1, z = cam.z ?? 1;
  return { x: W / 2 + z * (a.x - cam.x), y: H / 2 + z * ((a.y ?? 430) - HEAD_UP * s - cam.y), r: HEAD_R * s * z, who: a.who };
};

let bad = 0;
for (const shot of tl.shots) {
  const who = NAME[(shot.speaker || '').trim()] || '';
  const segs = SHOTS[shot.id];
  if (!segs) { console.log(`MISSING   ${shot.id} has no segments`); bad++; continue; }
  segs.forEach((seg, i) => {
    const actors = seg.actors ?? [];
    const spk = who && actors.find((a) => a.who === who);
    if (!spk) return; // narrator lines / single-actor shots are covered by audit_cast.mjs
    const faces = actors.map((a) => project(a, seg.cam ?? { x: 0, y: 0, z: 1 }));
    const me = faces.find((f) => f.who === who);
    const others = faces.filter((f) => f.who !== who);
    const onScreen = (f) => f.x > f.r * 0.5 && f.x < W - f.r * 0.5 && f.y > -f.r * 0.2 && f.y < H + f.r * 0.2;
    const mostlyOn = (f) => f.x > f.r * 0.55 && f.x < W - f.r * 0.55 && f.y > f.r * 0.2 && f.y < H - f.r * 0.1;
    const centre = (f) => Math.hypot(f.x - W / 2, f.y - H * 0.46);
    const problems = [];
    if (!mostlyOn(me)) problems.push('SPEAKER CUT OFF');
    for (const o of others) {
      if (!onScreen(o)) continue;
      if (o.r > me.r * 1.02) problems.push(`LISTENER ${o.who} BIGGER (${(o.r / me.r).toFixed(2)}x)`);
      // a silent face parked on the axis while the speaker is pushed to the edge
      if (centre(o) < centre(me) - 120 && o.r > me.r * 0.85) problems.push(`LISTENER ${o.who} CENTRED, SPEAKER OFF-AXIS`);
    }
    if (problems.length) { bad++; console.log(`FRAMING   ${shot.id} seg${i} [${who}] ${problems.join('; ')}`); }
  });
}
// ── how big is the talking mouth on screen? (mid-segment, camera eased to its end value) ──
const small = [];
for (const shot of tl.shots) {
  const who = NAME[(shot.speaker || '').trim()] || '';
  if (!who) continue;
  for (const [i, seg] of (SHOTS[shot.id] ?? []).entries()) {
    const spk = (seg.actors ?? []).find((a) => a.who === who);
    if (!spk) continue;
    const cam2 = { x: seg.cam.x1 ?? seg.cam.x, y: seg.cam.y1 ?? seg.cam.y, z: seg.cam.z1 ?? seg.cam.z };
    const f = project(spk, cam2);
    if (f.r < 58) small.push(`${shot.id} seg${i} [${who}] head radius ${f.r.toFixed(0)}px`);
  }
}
if (small.length) { console.log('\nfar-away speaking mouths (audience cannot see the lips):'); small.forEach((x) => console.log('  TINY  ' + x)); }

if (bad) { console.log(`\n${bad} framing problem(s) — the person talking is not the person the camera is on.`); process.exit(1); }
console.log('OK every speaking face is framed as the speaker.');
