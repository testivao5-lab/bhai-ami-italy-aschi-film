#!/usr/bin/env node
/**
 * audit_cast.mjs — who is *supposed* to be talking, and who is actually drawn talking?
 *
 * The film has one recording for every character, so the picture has to carry speaker
 * identity: the person whose line is playing must be on screen and must be the only one
 * whose mouth is working. This walks the real shot table (src/shots.tsx) with the same
 * segment timing as src/Video.tsx and the same mouth rule as src/art/Stage.tsx, then
 * reports, per shot:
 *
 *   MISSING  the line's speaker is not in the frame at all  → wrong face over the voice
 *   SHUT     the speaker is in the frame but his mouth is held (speak:false)
 *   DOUBLE   two actors mouth at once                        → the "double lips" complaint
 *   WRONG    somebody other than the speaker mouths
 *
 * Exit code 1 if anything fails, so it can gate a render.
 */
import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const out = await esbuild.build({
  entryPoints: ['src/shots.tsx'], bundle: true, format: 'esm', write: false,
  jsx: 'automatic', loader: { '.json': 'json' }, logLevel: 'silent',
  external: ['react', 'react-dom'],
});
const bundlePath = path.join('.tmpwork', 'cast.bundle.mjs');
fs.mkdirSync('.tmpwork', { recursive: true });
fs.writeFileSync(bundlePath, out.outputFiles[0].text);
const { SHOTS } = await import(path.resolve(bundlePath));

const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const speech = JSON.parse(fs.readFileSync('src/data/speech.json', 'utf8'));
const FPS = 30;

// Stage.tsx: speakerAtFrame
const speakerAt = (f) => {
  for (const l of speech) if (f >= l.a - 1 && f <= l.b + 2) return l.who || null;
  return null;
};
// Video.tsx: which segment is on screen at this point of the shot
const segAt = (segs, p) => {
  let idx = 0, prev = 0;
  for (let i = 0; i < segs.length; i++) {
    const u = i === segs.length - 1 ? 1.01 : (segs[i].until ?? 1);
    if (p < u) { idx = i; break; }
    prev = u; idx = i;
  }
  return segs[idx];
};
const READ = new Set(['read', 'manager']);
// does the PIP inset on this segment contain `who`? (the pip segs are built from actor specs)
const pipShows = (who, seg) => {
  if (typeof seg?.screen !== 'function') return false;
  const src = seg.screen.toString();
  if (!/pip/i.test(src)) return false;
  return new RegExp(`who: *'${who}'`).test(src);
};
const speakers = [];   // voice from off-screen: no mouth to match

const problems = [];
for (const shot of tl.shots) {
  const segs = SHOTS[shot.id] || [];
  if (!segs.length) { problems.push({ shot: shot.id, kind: 'NO-SEGS' }); continue; }
  for (let f = shot.from; f < shot.from + shot.dur; f += 3) {
    const who = speakerAt(f);
    if (!who || READ.has(who)) continue;
    const seg = segAt(segs, (f - shot.from) / shot.dur);
    // a segment that only carries a picture-in-picture of the other caller still counts as
    // "the speaker is on screen" — that is how video calls are shot
    const actors = (seg?.actors || []).filter((a) => a && a.who);
    const mouthing = actors.filter((a) => (a.speak === false ? false : (a.speak === true || a.who === who)));
    const onScreenSpeaker = actors.some((a) => a.who === who) || pipShows(who, seg);
    const others = mouthing.filter((a) => a.who !== who);
    const kind = !onScreenSpeaker ? 'MISSING'
      : others.length ? 'WRONG'
      : mouthing.length === 0 ? 'SHUT'
      : mouthing.length > 1 ? 'DOUBLE' : null;
    if (kind && kind === 'SHUT' && seg.screen && pipShows(who, seg)) continue;
    if (kind) {
      problems.push({ shot: shot.id, kind, f, who,
        cast: actors.map((a) => `${a.who}${a.speak === false ? '(held)' : a.speak === true ? '(forced)' : ''}`).join(',') || '(empty)' });
    }
  }
}

const strict = process.argv.includes('--strict');
if (!problems.length) { console.log(`OK every line is mouthed by its own speaker, alone${strict ? '' : ''}`); process.exit(0); }

const byShot = new Map();
for (const p of problems) {
  const k = p.shot;
  if (!byShot.has(k)) byShot.set(k, []);
  byShot.get(k).push(p);
}
console.log(`FAIL ${byShot.size} shot(s) with a speaker/mouth mismatch\n`);
for (const [shot, list] of [...byShot].sort()) {
  const kinds = [...new Set(list.map((p) => p.kind))].join('+');
  const p0 = list[0];
  console.log(`  ${shot}  ${kinds.padEnd(12)} line=${p0.who || 'narrator'} (n=${list.length})  cast=${p0.cast}`);
}
process.exit(1);
