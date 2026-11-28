// Render specific global frames.  node tools/at.mjs outDir scale f1 f2 f3 ...
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
const [outDir, scale, ...frames] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), webpackOverride: (c) => c });
const comp = await selectComposition({ serveUrl, id: 'Main' });
for (const f of frames) await renderStill({ composition: comp, serveUrl, frame: +f, output: path.join(outDir, `f${String(f).padStart(6, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: +scale });
