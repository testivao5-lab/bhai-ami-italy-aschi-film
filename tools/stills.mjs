// Render preview stills quickly: node tools/stills.mjs out_dir 01.02:0.6 02.10:0.5 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

const [outDir, ...specs] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const entry = path.resolve('src/index.ts');
const serveUrl = await bundle({ entryPoint: entry, webpackOverride: (c) => c });
const comp = await selectComposition({ serveUrl, id: 'Main' });
let list = specs;
if (list.length === 1 && list[0] === 'all') list = tl.shots.map((s) => `${s.id}:0.55`);
for (const sp of list) {
  const [id, pct = '0.5'] = sp.split(':');
  const s = tl.shots.find((x) => x.id === id);
  if (!s) continue;
  const frame = Math.min(tl.total - 1, s.from + Math.floor(s.dur * parseFloat(pct)));
  await renderStill({ composition: comp, serveUrl, frame, output: path.join(outDir, `${id.replace('.', '_')}_${pct}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: 0.5 });
  console.log('still', id, frame);
}
