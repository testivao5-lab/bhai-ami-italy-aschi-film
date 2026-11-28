import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
const [,, frames, out] = process.argv;   // frames: comma list
process.env.TMPDIR = '/home/user/repo/.tmpwork';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
for (const f of frames.split(',')) {
  await renderStill({ composition, serveUrl, output: `${out}_${f}.png`, frame: Number(f), scale: 1, imageFormat: 'png', chromiumOptions: { gl: 'swangle' } });
  console.log('frame', f);
}
