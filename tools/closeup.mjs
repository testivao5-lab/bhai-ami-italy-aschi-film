#!/usr/bin/env node
/** closeup.mjs — mid-line stills cropped to the face. One per speaking shot.
 *  TMPDIR=/home/user/repo/.tmpwork node tools/closeup.mjs out/cu
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
process.env.TMPDIR = '/home/user/repo/.tmpwork';
const outDir = process.argv[2] || 'out/cu';
const LO = Number(process.argv[3] ?? 0), HI = Number(process.argv[4] ?? 1e9);
fs.mkdirSync(outDir, { recursive: true });
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const env = JSON.parse(fs.readFileSync('src/data/envelope.json', 'utf8'));
const items = [];
for (const s of tl.shots) {
  if (!s.lines.length) continue;
  const ln = s.lines[0];
  let best = Math.round(ln.start * 30), bestV = -1;
  for (let f = Math.round(ln.start * 30); f <= Math.round(ln.end * 30); f++) {
    const v = env[Math.min(env.length - 1, f)]?.[0] ?? 0;
    if (v > bestV) { bestV = v; best = f; }
  }
  items.push({ id: s.id, who: s.speaker || 'narr', f: best, text: ln.text });
}
fs.writeFileSync(path.join(outDir, 'items.json'), JSON.stringify(items, null, 1));
const chosen = items.slice(LO, HI);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
let n = 0;
for (const it of chosen) {
  const file = path.join(outDir, `${it.id}.png`);
  if (fs.existsSync(file)) { n++; continue; }
  await renderStill({ composition, serveUrl, output: file, frame: it.f, scale: 0.5, imageFormat: 'png', chromiumOptions: { gl: 'swangle' } });
  n++;
}
console.log('stills:', n, `(${LO}..${LO + chosen.length - 1})`);
