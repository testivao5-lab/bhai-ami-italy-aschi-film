#!/usr/bin/env node
/** dlg_sheet.mjs — one still per *spoken* line, taken from the loudest 0.15 s of that line,
 *  cropped to the faces. Grouped in runs so each contact sheet stays readable.
 *
 *  TMPDIR=/home/user/repo/.tmpwork node tools/dlg_sheet.mjs out/dlg [from to]
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

process.env.TMPDIR = '/home/user/repo/.tmpwork';
const outDir = process.argv[2] || 'out/dlg';
const LO = Number(process.argv[3] ?? 0), HI = Number(process.argv[4] ?? 1e9);
fs.mkdirSync(outDir, { recursive: true });

const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const env = JSON.parse(fs.readFileSync('src/data/envelope.json', 'utf8'));
const items = [];
for (const s of tl.shots) {
  if (!s.lines.length) continue;
  for (const ln of s.lines) {
    // loudest frame inside the line = mouth at its widest
    let best = Math.round(ln.start * 30), bestV = -1;
    for (let f = Math.round(ln.start * 30); f <= Math.round(ln.end * 30); f++) {
      const v = env[Math.min(env.length - 1, f)]?.[0] ?? 0;
      if (v > bestV) { bestV = v; best = f; }
    }
    items.push({ id: s.id, who: s.speaker || 'narr', f: best });
  }
}
const chosen = items.slice(LO, HI);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
let n = 0;
for (const it of chosen) {
  const file = path.join(outDir, `${it.id}_${it.f}.png`);
  if (fs.existsSync(file)) { n++; continue; }
  await renderStill({ composition, serveUrl, output: file, frame: it.f, scale: 0.25, imageFormat: 'png', chromiumOptions: { gl: 'swangle' } });
  fs.appendFileSync(path.join(outDir, 'index.jsonl'), JSON.stringify(it) + '\n');
  n++;
  if (n % 10 === 0) console.log(`${n}/${chosen.length}`);
}
console.log(`stills: ${n} (lines ${LO}..${LO + chosen.length - 1} of ${items.length})`);
