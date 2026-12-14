// Copies the finished videos into the shared "instagram-ready" folder next to this project,
// and saves a cover picture. Only run this after the video has been approved.
//   npm run instagram
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The one to post is the copy with only the sound effects: the song is added in Instagram.
const src = path.join(root, 'out/final-no-music.mp4');
const dest = path.resolve(root, '../instagram-ready');
const name = 'machines-at-full-power-2-race-car';
if (!fs.existsSync(src)) { console.error('No out/final-no-music.mp4 yet. Run "npm run all" first.'); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(src, path.join(dest, `${name}.mp4`));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-vf', 'select=eq(n\\,15)', '-frames:v', '1', path.join(dest, `${name}-cover.png`)]);
console.log(`copied to ${path.relative(root, dest)}/${name}.mp4 (+ cover)`);
