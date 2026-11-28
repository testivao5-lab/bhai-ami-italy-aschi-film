// One still per speaking shot, taken mid-line, so "who is talking and who is on screen"
// can be reviewed for the whole film at once.
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';
process.env.TMPDIR = '/home/user/repo/.tmpwork';
const dir = process.argv[2] || 'out/speakers';
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const composition = await selectComposition({ serveUrl, id: 'Main' });
const tl = JSON.parse(fs.readFileSync('src/data/timeline.json', 'utf8'));
fs.mkdirSync(dir, { recursive: true });
const rows = [];
for (const s of tl.shots) {
  if (!s.lines?.length) continue;
  const l = s.lines[s.lines.length - 1];
  const f = Math.round(((l.start + l.end) / 2) * 30);
  const name = `${s.id.replace('.', '_')}`;
  await renderStill({ composition, serveUrl, output: `${dir}/${name}.png`, frame: f, scale: 0.25, imageFormat: 'png', chromiumOptions: { gl: 'swangle' } });
  rows.push({ id: s.id, who: s.speaker || 'narrator', f });
}
fs.writeFileSync(`${dir}/index.json`, JSON.stringify(rows, null, 1));
console.log('stills:', rows.length);
