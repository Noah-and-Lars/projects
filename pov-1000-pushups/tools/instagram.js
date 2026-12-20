// Copies the approved video into the shared "instagram-ready" folder and saves a cover picture.
// Only run this after the video has been approved.   npm run instagram
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'out/final.mp4');
const dest = path.resolve(root, '../instagram-ready');
const name = 'pov-1000-pushups';
if (!fs.existsSync(src)) { console.error('No out/final.mp4 yet. Run "npm run final" first.'); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(src, path.join(dest, `${name}.mp4`));
// the cover is its own picture (you standing, seen from behind): node tools/render.js cover
execFileSync('node', [path.join(root, 'tools/render.js'), 'cover'], { stdio: 'inherit' });
fs.copyFileSync(path.join(root, 'out/cover.png'), path.join(dest, `${name}-cover.png`));
console.log(`copied to ${path.relative(root, dest)}/${name}.mp4 (+ cover)`);
