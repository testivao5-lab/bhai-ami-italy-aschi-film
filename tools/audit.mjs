// Structural audit: who is on screen vs. who is speaking.  node tools/audit.mjs
import { build } from 'esbuild';
import fs from 'node:fs';
await build({ entryPoints: ['src/shots.tsx'], bundle: true, platform: 'node', format: 'esm', outfile: '.audit.bundle.mjs', loader: { '.json': 'json' }, logLevel: 'error', external: ['react', 'remotion'] });
const { SHOTS } = await import(new URL('../.audit.bundle.mjs', import.meta.url));
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const map = { 'আনোয়ার': 'anwar', 'রাফি': 'rafi', 'মা': 'maa', 'নাঈম': 'naim', 'সোহেল': 'sohel', 'ম্যানেজার': 'manager' };
for (const s of tl.shots) {
  const segs = SHOTS[s.id];
  const sp = map[s.speaker] ?? null;
  const desc = (segs ?? []).map((g) => (g.actors ?? []).map((a) => a.who + (a.speak === false ? '(mute)' : a.speak ? '(SPEAK)' : '')).join('+') || '-').join(' | ');
  const flag = sp && !(segs ?? []).some((g) => (g.actors ?? []).some((a) => a.who === sp && a.speak !== false)) ? '  <<< SPEAKER NOT VISIBLE' : '';
  const first = s.lines.length > 1 ? ` [${s.lines.length} lines]` : '';
  console.log(`${s.id} ${(s.dur / 30).toFixed(1)}s sp=${s.speaker || '-'}${first} :: ${desc}${flag}`);
}
