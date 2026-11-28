#!/usr/bin/env node
/** cast_sheet.mjs — strip each character out of the film so identity can be checked
 *  line by line: <who>_<scene>_<outfit>.png at 0.35 scale, mid-line frame.
 *  TMPDIR=/home/user/repo/.tmpwork node tools/cast_sheet.mjs out/cast
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
process.env.TMPDIR = '/home/user/repo/.tmpwork';
const outDir = process.argv[2] || 'out/cast';
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const env = JSON.parse(fs.readFileSync('src/data/envelope.json', 'utf8'));
// pick one representative speaking frame per (who, scene-prefix)
const want = [];
const seen = new Set();
for (const s of tl.shots) {
  if (!s.lines.length) continue;
  const ln = s.lines[0];
  let best = Math.round(ln.start * 30), bv = -1;
  for (let f = Math.round(ln.start * 30); f <= Math.round(ln.end * 30); f++) {
    const v = env[Math.min(env.length - 1, f)]?.[0] ?? 0;
    if (v > bv) { bv = v; best = f; }
  }
  const key = `${s.id.slice(0, 2)}.${s.speaker}`;
  if (seen.has(key)) continue;
  seen.add(key);
  want.push({ id: s.id, who: s.speaker, f: best });
}
for (const w of want) {
  const file = path.join(outDir, `${w.id}_${w.who}.png`);
  if (fs.existsSync(file)) continue;
  await renderStill({ composition, serveUrl, output: file, frame: w.f, scale: 0.35, imageFormat: 'png', chromiumOptions: { gl: 'swangle' } });
  console.log('still', w.id, w.who);
}
console.log(want.length, 'frames');
