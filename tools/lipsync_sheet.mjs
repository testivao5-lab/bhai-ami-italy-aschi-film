// QA sheet: for one shot, tile consecutive frames of the speaker's mouth so a lip-sync
// problem is visible at a glance (no single-frame guessing).
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
process.env.TMPDIR = '/home/user/repo/.tmpwork';
const [,, shotId = '02.17', out = 'out/lip', step = '2', count = '8'] = process.argv;
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
const shot = tl.shots.find((s) => s.id === shotId);
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
const dir = `${out}_${shotId.replace('.', '_')}`;
fs.mkdirSync(dir, { recursive: true });
const start = shot.lines.length ? Math.floor(shot.lines[0].start * 30) : shot.from + 10;
for (let i = 0; i < Number(count); i++) {
  const f = start + i * Number(step);
  await renderStill({ composition, serveUrl, output: `${dir}/f${String(i).padStart(2, '0')}.png`, frame: f, scale: 0.5, imageFormat: 'png', chromiumOptions: { gl: 'swangle' }, crop: { x: 860, y: 300, width: 700, height: 420 } });
}
console.log(dir);
