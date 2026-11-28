// node tools/strip.mjs outDir startFrame step count [scale]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const [outDir, start, step, count, scale = '0.3'] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride: (c) => c });
const comp = await selectComposition({ serveUrl, id: 'Main' });
for (let i = 0; i < +count; i++) {
  const frame = +start + i * +step;
  await renderStill({ composition: comp, serveUrl, frame, output: path.join(outDir, `f${String(frame).padStart(6, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 78, scale: parseFloat(scale) });
}
