// Copies the finished video into the shared "instagram-ready" folder next to
// this project, and saves a cover picture from the title moment.
//   npm run instagram
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'out/final.mp4'), fx = path.join(root, 'out/final-no-music.mp4');
const dest = path.resolve(root, '../instagram-ready');
const name = 'a-giant-galaxy-is-heading-for-us';
if (!fs.existsSync(src)) { console.error('No out/final.mp4 yet. Run "npm run all" first.'); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(src, path.join(dest, `${name}.mp4`));
if (fs.existsSync(fx)) fs.copyFileSync(fx, path.join(dest, `${name}-no-music.mp4`));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1.3', '-i', src, '-frames:v', '1', path.join(dest, `${name}-cover.png`)]);
console.log(`copied to ${path.relative(root, dest)}/${name}.mp4 (+ no-music copy and cover)`);
