// Copies a finished part into the shared "instagram-ready" folder next to this project,
// and saves a cover picture from the title moment.
//   npm run instagram            (part 1, song B: the approved one)
//   node tools/instagram.js part=2 song=a
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const part = arg('part', '1'), song = arg('song', 'b');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, `out/part${part}/final${song === 'a' ? '' : '-' + song}.mp4`);
const dest = path.resolve(root, '../instagram-ready');
const name = `chernobyl-today-part-${part}`;
if (!fs.existsSync(src)) { console.error(`No ${path.relative(root, src)} yet. Make the part first (see the README).`); process.exit(1); }
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(src, path.join(dest, `${name}.mp4`));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '2.0', '-i', src, '-frames:v', '1', path.join(dest, `${name}-cover.png`)]);
console.log(`copied to ${path.relative(root, dest)}/${name}.mp4 (+ cover)`);
