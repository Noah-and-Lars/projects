const fs = require('fs'), zlib = require('zlib');
const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8ffff3f0005fe02fea7d6a4c90000000049454e44ae426082', 'hex');
fs.writeFileSync('assets/logo.png', png); fs.writeFileSync('assets/bg.png', png); fs.writeFileSync('assets/late.png', png); fs.writeFileSync('assets/abs.png', png);
// wav
const wav = Buffer.alloc(44 + 8); wav.write('RIFF', 0); wav.writeUInt32LE(44, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(8, 40);
fs.writeFileSync('assets/sfx.wav', wav);
// GLB with embedded png
const json = { asset: { version: '2.0', generator: 'fixture' }, buffers: [{ byteLength: 68 }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: png.length }], images: [{ bufferView: 0, mimeType: 'image/png', name: 'skin' }], textures: [{ source: 0 }], meshes: [], nodes: [{}] };
let j = Buffer.from(JSON.stringify(json)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
let bin = png; while (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(1)]);
const glb = Buffer.alloc(12 + 8 + j.length + 8 + bin.length);
glb.writeUInt32LE(0x46546c67, 0); glb.writeUInt32LE(2, 4); glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(j.length, 12); glb.writeUInt32LE(0x4e4f534a, 16); j.copy(glb, 20);
const o = 20 + j.length; glb.writeUInt32LE(bin.length, o); glb.writeUInt32LE(0x004e4942, o + 4); bin.copy(glb, o + 8);
fs.writeFileSync('models/hero.glb', glb);
// UnityWebData bundle, gzipped, served without Content-Encoding
const ents = [['data.unity3d', Buffer.from('UnityFS....fake')], ['Il2CppData/Metadata/global-metadata.dat', Buffer.from('META')]];
let hdr = 20; for (const [n] of ents) hdr += 12 + Buffer.byteLength(n);
const parts = [], body = []; let off = hdr;
const h = Buffer.alloc(20); h.write('UnityWebData1.0\0', 0, 'latin1'); h.writeUInt32LE(hdr, 16); parts.push(h);
for (const [n, d] of ents) { const e = Buffer.alloc(12); e.writeUInt32LE(off, 0); e.writeUInt32LE(d.length, 4); e.writeUInt32LE(Buffer.byteLength(n), 8); parts.push(e, Buffer.from(n)); body.push(d); off += d.length; }
fs.writeFileSync('Build/g.data.gz', zlib.gzipSync(Buffer.concat([...parts, ...body])));
fs.writeFileSync('Build/g.framework.js', 'window.fwLoaded = "</script>";\n');
fs.writeFileSync('Build/g.wasm', Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
fs.writeFileSync('Build/g.loader.js', `window.createUnityInstance = async (c, cfg) => {
  const t = async u => await (await fetch(u)).arrayBuffer();
  const s = document.createElement('script'); s.src = cfg.frameworkUrl; await new Promise(r => { s.onload = r; document.body.appendChild(s); });
  const data = new Uint8Array(await t(cfg.dataUrl)); const wasm = await WebAssembly.compile(await t(cfg.codeUrl));
  window.unityResult = { fw: window.fwLoaded, dataMagic: String.fromCharCode(...data.subarray(0, 15)), wasm: !!wasm };
};`);
// Emscripten package
fs.writeFileSync('emc/pkg.data', 'HELLOWORLD');
fs.writeFileSync('emc/pkg.js', `var REMOTE_PACKAGE_BASE = 'pkg.data';\nfunction loadPackage(m){}\nloadPackage({"files": [{"filename": "/a.txt", "start": 0, "end": 5}, {"filename": "/dir/b.txt", "start": 5, "end": 10}], "remote_package_size": 10});\n`);
