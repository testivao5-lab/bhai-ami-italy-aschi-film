// Render review frames. usage: node tools/frames.mjs outDir [scale] [mode] [ids...]
// mode: speech (middle of first spoken line) | mid | start | end
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const [outDir, scaleArg = '0.34', mode = 'speech', ...ids] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride: (c) => c });
const comp = await selectComposition({ serveUrl, id: 'Main' });
const list = tl.shots.filter((s) => !ids.length || ids.includes(s.id));
for (const s of list) {
  let frame;
  if (mode === 'speech' && s.lines.length) {
    const l = s.lines[0];
    frame = Math.round(((l.start + l.end) / 2) * 30);
  } else if (mode === 'start') frame = s.from + 6;
  else if (mode === 'end') frame = s.from + s.dur - 6;
  else if (/^\d/.test(mode)) frame = s.from + Math.floor(s.dur * parseFloat(mode));
  else frame = s.from + Math.floor(s.dur / 2);
  frame = Math.max(s.from, Math.min(s.from + s.dur - 1, frame));
  await renderStill({ composition: comp, serveUrl, frame, output: path.join(outDir, `${s.id}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: parseFloat(scaleArg) });
  console.log(s.id, frame);
}
