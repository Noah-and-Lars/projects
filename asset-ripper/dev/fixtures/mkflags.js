// Builds site9: a fake game ("Pixel Racer" by "Starlight Games") with flags hidden everywhere.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const OUT = process.argv[2]; fs.rmSync(OUT, { recursive: true, force: true });
const w = (p, d) => { fs.mkdirSync(path.dirname(path.join(OUT, p)), { recursive: true }); fs.writeFileSync(path.join(OUT, p), d); };
const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const png = (texts) => {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), ...texts.map(([k, v, z]) => z ? chunk('zTXt', Buffer.concat([Buffer.from(k + '\0\0'), zlib.deflateSync(Buffer.from(v))])) : chunk('tEXt', Buffer.from(k + '\0' + v))),
    chunk('IDAT', zlib.deflateSync(Buffer.from([0, 0, 0, 0, 0]))), chunk('IEND', Buffer.alloc(0))]);
};
w('img/logo.png', png([['Copyright', 'Starlight Games 2024'], ['Software', 'Aseprite'], ['Author', 'J. Rivera', true]]));
// JPEG with EXIF Copyright + XMP rights
const tiff = (() => { const s = 'Starlight Games\0'; const b = Buffer.alloc(8 + 2 + 12 + 4 + s.length); b.write('II', 0); b.writeUInt16LE(42, 2); b.writeUInt32LE(8, 4); b.writeUInt16LE(1, 8);
  b.writeUInt16LE(0x8298, 10); b.writeUInt16LE(2, 12); b.writeUInt32LE(s.length, 14); b.writeUInt32LE(26, 18); b.writeUInt32LE(0, 22); b.write(s, 26, 'latin1'); return b; })();
const app = (m, d) => { const h = Buffer.alloc(4); h[0] = 0xff; h[1] = m; h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); };
const xmp = '<x:xmpmeta><rdf:RDF><rdf:Description><dc:rights><rdf:Alt><rdf:li>© 2024 Starlight Games</rdf:li></rdf:Alt></dc:rights><dc:creator><rdf:Seq><rdf:li>Studio Kite</rdf:li></rdf:Seq></dc:creator></rdf:Description></rdf:RDF></x:xmpmeta>';
w('img/photo.jpg', Buffer.concat([Buffer.from([0xff, 0xd8]), app(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), tiff])), app(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0' + xmp)), app(0xfe, Buffer.from('Made with love')), Buffer.from([0xff, 0xda, 0, 2, 0xff, 0xd9])]));
// GIF with a comment
w('img/anim.gif', Buffer.concat([Buffer.from('GIF89a'), Buffer.from([1, 0, 1, 0, 0, 0, 0]), Buffer.from([0x21, 0xfe, 24]), Buffer.from('Copyright Starlight Game'), Buffer.from([0]), Buffer.from([0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0, 0x3b])]));
// OGG Vorbis comment header in one page
const vc = (vendor, list) => { const parts = [Buffer.from('\x03vorbis', 'latin1')]; const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  parts.push(u32(vendor.length), Buffer.from(vendor), u32(list.length)); for (const s of list) { const b = Buffer.from(s); parts.push(u32(b.length), b); } return Buffer.concat(parts); };
const oggPage = (payload) => { const segs = []; let n = payload.length; while (n >= 255) { segs.push(255); n -= 255; } segs.push(n);
  const h = Buffer.alloc(27); h.write('OggS'); h[26] = segs.length; return Buffer.concat([h, Buffer.from(segs), payload]); };
w('audio/theme.ogg', Buffer.concat([oggPage(Buffer.from('\x01vorbis' + '\0'.repeat(23), 'latin1')), oggPage(vc('Xiph.Org libVorbis', ['TITLE=Pixel Racer Theme', 'ARTIST=J. Rivera', 'LICENSE=CC-BY 4.0', 'COPYRIGHT=2024 Starlight Games']))]));
// MP3 with ID3v2.3
const frame = (id, text) => { const d = Buffer.concat([Buffer.from([0]), Buffer.from(text, 'latin1')]); const h = Buffer.alloc(10); h.write(id); h.writeUInt32BE(d.length, 4); return Buffer.concat([h, d]); };
const frames = Buffer.concat([frame('TIT2', 'Crash'), frame('TPE1', 'J. Rivera'), frame('TCOP', '2024 Starlight Games'), frame('TPUB', 'Starlight Games')]);
const ss = (n) => Buffer.from([(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127]);
w('audio/hit.mp3', Buffer.concat([Buffer.from('ID3'), Buffer.from([3, 0, 0]), ss(frames.length), frames, Buffer.from([0xff, 0xfb, 0x90, 0x00]), Buffer.alloc(64)]));
// WAV with LIST/INFO
const sub = (id, s) => { const d = Buffer.from(s + '\0'); const h = Buffer.alloc(8); h.write(id); h.writeUInt32LE(d.length, 4); return Buffer.concat([h, d, d.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
const info = Buffer.concat([Buffer.from('INFO'), sub('ICOP', 'Copyright 2024 Starlight Games'), sub('IART', 'J. Rivera'), sub('ISFT', 'Audacity')]);
const list = Buffer.concat([Buffer.from('LIST'), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(info.length); return b; })(), info]);
const fmt = Buffer.alloc(24); fmt.write('fmt '); fmt.writeUInt32LE(16, 4); fmt.writeUInt16LE(1, 8); fmt.writeUInt16LE(1, 10); fmt.writeUInt32LE(8000, 12); fmt.writeUInt32LE(8000, 16); fmt.writeUInt16LE(1, 20); fmt.writeUInt16LE(8, 22);
const wavBody = Buffer.concat([Buffer.from('WAVE'), fmt, list, Buffer.from('data'), Buffer.from([4, 0, 0, 0, 128, 128, 128, 128])]);
w('audio/sfx.wav', Buffer.concat([Buffer.from('RIFF'), (() => { const b = Buffer.alloc(4); b.writeUInt32LE(wavBody.length); return b; })(), wavBody]));
// TTF with a name table (and a WOFF with it zlib-compressed)
const nameTable = (() => { const recs = [[0, 'Copyright (c) 2024 Starlight Games'], [1, 'Racer Display'], [7, 'Pixel Racer is a trademark of Starlight Games'], [9, 'Studio Kite'], [13, 'This Font Software is licensed under the SIL Open Font License, Version 1.1']];
  const strs = recs.map(([, s]) => Buffer.from(s, 'utf16le').swap16()); const hdr = Buffer.alloc(6 + recs.length * 12); hdr.writeUInt16BE(0, 0); hdr.writeUInt16BE(recs.length, 2); hdr.writeUInt16BE(hdr.length, 4);
  let off = 0; recs.forEach(([id], k) => { const r = 6 + k * 12; hdr.writeUInt16BE(3, r); hdr.writeUInt16BE(1, r + 2); hdr.writeUInt16BE(0x409, r + 4); hdr.writeUInt16BE(id, r + 6); hdr.writeUInt16BE(strs[k].length, r + 8); hdr.writeUInt16BE(off, r + 10); off += strs[k].length; });
  return Buffer.concat([hdr, ...strs]); })();
const ttf = (() => { const h = Buffer.alloc(12 + 16); h.writeUInt32BE(0x00010000, 0); h.writeUInt16BE(1, 4); h.write('name', 12); h.writeUInt32BE(28, 20); h.writeUInt32BE(nameTable.length, 24); return Buffer.concat([h, nameTable]); })();
w('fonts/racer.ttf', ttf);
const woff = (() => { const comp = zlib.deflateSync(nameTable); const h = Buffer.alloc(44 + 20); h.write('wOFF'); h.writeUInt32BE(0x00010000, 4); h.writeUInt16BE(1, 12); h.write('name', 44); h.writeUInt32BE(64, 48); h.writeUInt32BE(comp.length, 52); h.writeUInt32BE(nameTable.length, 56); return Buffer.concat([h, comp]); })();
w('fonts/racer.woff', woff);
// GLB with asset.copyright and an embedded PNG that has its own text chunk
const inner = png([['Comment', 'texture by Studio Kite']]);
let bin = inner; while (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(1)]);
let json = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: 'Blender glTF exporter', copyright: '2024 Starlight Games' }, buffers: [{ byteLength: bin.length }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: inner.length }], images: [{ bufferView: 0, mimeType: 'image/png', name: 'paint' }] }));
while (json.length % 4) json = Buffer.concat([json, Buffer.from(' ')]);
const glb = Buffer.alloc(12 + 8 + json.length + 8 + bin.length); glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(json.length, 12); glb.writeUInt32LE(0x4e4f534a, 16); json.copy(glb, 20); const o = 20 + json.length; glb.writeUInt32LE(bin.length, o); glb.writeUInt32LE(0x004e4942, o + 4); bin.copy(glb, o + 8);
w('models/car.glb', glb);
// a stored (uncompressed) zip with two files inside
const zip = (files) => { const parts = [], cd = []; let off = 0;
  for (const [name, data] of files) { const d = Buffer.from(data), n = Buffer.from(name), c = crc(d); const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt32LE(c, 14); lh.writeUInt32LE(d.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(n.length, 26);
    parts.push(lh, n, d); const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt32LE(c, 16); ch.writeUInt32LE(d.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42); cd.push(ch, n); off += 30 + n.length + d.length; }
  const cdb = Buffer.concat(cd); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16); return Buffer.concat([...parts, cdb, e]); };
w('data/levels.zip', zip([['level1.json', '{"name":"Pixel Racer — Desert Run","tiles":[1,2,3]}'], ['credits.txt', 'Level art by Studio Kite\nThanks for playing!']]));
w('img/pixel-racer-logo.png', png([]));
w('img/secret.png', Buffer.concat([png([]), Buffer.from('tEXtCopyright 2023 Hidden Studio\0'), zip([['notes.txt', 'Pixel Racer prototype - made by Hidden Studio']])]));
// a real sound: 1.5 s sine sweep 200 Hz → 4 kHz, 16-bit mono 22.05 kHz
{ const sr = 22050, n = Math.floor(sr * 1.5), pcm = Buffer.alloc(n * 2); let ph = 0;
  for (let i = 0; i < n; i++) { const f = 200 + (3800 * i) / n; ph += (2 * Math.PI * f) / sr; pcm.writeInt16LE(Math.round(Math.sin(ph) * 12000), i * 2); }
  const h = Buffer.alloc(44); h.write('RIFF'); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  w('audio/sweep.wav', Buffer.concat([h, pcm])); }
w('data/strings_en.json', JSON.stringify({ title: 'Pixel Racer', subtitle: 'retro-racer edition', credits: 'Music by J. Rivera', company: 'Starlight Games', support: 'help@starlightgames.io' }, null, 1));
w('manifest.json', JSON.stringify({ name: 'Pixel Racer', short_name: 'PixelRacer', author: 'Starlight Games', start_url: '.' }));
w('js/vendor/howler.min.js', '/*! howler.js v2.2.4 | (c) 2013-2020, James Simpson of GoldFire Studios | MIT License | howlerjs.com */\n!function(){var e=function(){this.init()};window.Howl=e}();');
const b64 = Buffer.from('Developed by Starlight Games for Pixel Racer fans everywhere').toString('base64');
w('js/game.min.js', '/*! © 2024 Starlight Games. All rights reserved. */\n' +
  '!function(e){var t={title:"Pixel Racer",version:"2.1.0",saveKey:"pixelracer_save_v2",msg:"Pixel "+"Racer",esc:"\\u0050\\u0069\\u0078\\u0065\\u006c\\u0020\\u0052\\u0061\\u0063\\u0065\\u0072",' +
  'blob:"' + b64 + '",rev:"recaRlexiP",slope:1};fetch("https://api.starlightgames.io/scores");var g="https://www.google-analytics.com/analytics.js";' +
  'console.log("Thanks for playing Pixel Racer!");var c="music by J. Rivera";var copyright=null;}(window);');
const dataPng = png([['Author', 'Studio Kite']]).toString('base64');
w('css/style.css', 'body{background:#111 url(data:image/png;base64,' + dataPng + ')}\n@font-face{font-family:r;src:url(../fonts/racer.woff) format("woff"),url(../fonts/racer.ttf)}\n/* Theme by Studio Kite, see starlightgames.io/press */');
w('index.html', `<!doctype html><html><head><meta charset="utf-8"><title>Pixel Racer — Play free</title>
<meta name="author" content="Starlight Games"><meta name="copyright" content="© 2024 Starlight Games">
<link rel="manifest" href="manifest.json"><link rel="stylesheet" href="css/style.css">
<link rel="preload" href="fonts/racer.ttf" as="font"><link rel="preload" href="models/car.glb" as="fetch">
<link rel="preload" href="data/strings_en.json" as="fetch"><link rel="preload" href="data/levels.zip" as="fetch">
<script src="js/vendor/howler.min.js"></script><script src="js/game.min.js"></script></head><body>
<img src="img/logo.png"><img id="lg" src="img/pixel-racer-logo.png" alt="Pixel Racer logo"><img src="img/secret.png"><img src="img/photo.jpg"><img src="img/anim.gif">
<audio src="audio/theme.ogg" preload="auto"></audio><audio src="audio/hit.mp3" preload="auto"></audio><audio src="audio/sfx.wav" preload="auto"></audio><audio src="audio/sweep.wav" preload="auto"></audio>
<h1>Pixel Racer</h1><p>Contact: press@starlightgames.io · Follow us on https://twitter.com/starlightgames</p>
<footer>© 2024 Starlight Games. Pixel Racer™ is a trademark of Starlight Games.</footer></body></html>`);
console.log('ok', fs.readdirSync(OUT));
