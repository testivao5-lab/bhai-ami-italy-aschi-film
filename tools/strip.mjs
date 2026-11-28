// Motion / lip-sync strip: render N consecutive frames of one moment, then tile them.
//   node tools/strip.mjs out_dir startFrame step count [scale]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';

const [outDir, startF, stepS, countS, scaleS] = process.argv.slice(2);
const start = parseInt(startF);
const step = parseInt(stepS || '2');
const count = parseInt(countS || '8');
const scale = parseFloat(scaleS || '0.28');
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride: (c) => c });
const comp = await selectComposition({ serveUrl, id: 'Main' });
for (let i = 0; i < count; i++) {
  const frame = start + i * step;
  await renderStill({ composition: comp, serveUrl, frame, output: path.join(outDir, `f${String(i).padStart(2, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 82, scale });
}
console.log('strip', outDir, start, count);
