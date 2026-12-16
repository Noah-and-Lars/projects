// Copies the finished video into the shared "instagram-ready" folder next to this project, saves a cover
// picture from the title moment and adds a line to that folder's README. Run only after the person approves.
//   npm run instagram
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'out/final.mp4'), sfx = path.join(root, 'out/final-no-music.mp4');
const dest = path.resolve(root, '../instagram-ready');
const name = 'a-giant-galaxy-is-heading-for-us';
if (!fs.existsSync(src)) { console.error('No out/final.mp4 yet. Run "npm run all" first.'); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(src, path.join(dest, `${name}.mp4`));
if (fs.existsSync(sfx)) fs.copyFileSync(sfx, path.join(dest, `${name}-no-music.mp4`));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.3', '-i', src, '-frames:v', '1', path.join(dest, `${name}-cover.png`)]);
const readme = path.join(dest, 'README.md');
if (fs.existsSync(readme)) {
  const txt = fs.readFileSync(readme, 'utf8');
  if (!txt.includes(`${name}.mp4`)) {
    const row = `| \`${name}.mp4\` (+ \`-no-music.mp4\`) | 25 s | \`${name}-cover.png\` |`;
    const lines = txt.split('\n'), last = lines.map((l) => l.startsWith('| `')).lastIndexOf(true);
    lines.splice(last + 1, 0, row);
    fs.writeFileSync(readme, lines.join('\n'));
  }
}
console.log(`copied to ${path.relative(root, dest)}/${name}.mp4 (+ no-music copy, cover, README line)`);
