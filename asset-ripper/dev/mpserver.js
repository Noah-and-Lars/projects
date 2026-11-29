const http = require('http'), crypto = require('crypto'), fs = require('fs'), path = require('path');
const ROOT = process.argv[2];
// tiny msgpack encoder for the fixture
const mp = (v) => {
  if (v === null) return Buffer.from([0xc0]);
  if (typeof v === 'number') { if (Number.isInteger(v) && v >= 0 && v < 128) return Buffer.from([v]); const b = Buffer.alloc(9); b[0] = 0xcb; b.writeDoubleBE(v, 1); return b; }
  if (typeof v === 'string') { const s = Buffer.from(v); return Buffer.concat([Buffer.from([0xa0 | s.length]), s]); }
  if (Array.isArray(v)) return Buffer.concat([Buffer.from([0x90 | v.length]), ...v.map(mp)]);
  const ks = Object.keys(v); return Buffer.concat([Buffer.from([0x80 | ks.length]), ...ks.flatMap((k) => [mp(k), mp(v[k])])]);
};
const frame = (data, bin) => { const p = Buffer.isBuffer(data) ? data : Buffer.from(data); const h = p.length < 126 ? Buffer.from([bin ? 0x82 : 0x81, p.length]) : Buffer.from([bin ? 0x82 : 0x81, 126, p.length >> 8, p.length & 255]); return Buffer.concat([h, p]); };
const parse = (buf) => { const len = buf[1] & 127; let off = 2, n = len; if (len === 126) { n = buf.readUInt16BE(2); off = 4; } const mask = buf.subarray(off, off + 4); const d = Buffer.from(buf.subarray(off + 4, off + 4 + n)); for (let i = 0; i < d.length; i++) d[i] ^= mask[i % 4]; return d.toString(); };
const srv = http.createServer((req, res) => {
  if (req.url === '/api/players') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ players: [{ userId: 7, username: 'Dave', status: 'online', page: 'home' }] })); }
  if (req.url === '/sse') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    setTimeout(() => res.write('event: chat\ndata: {"user":{"id":9,"name":"Zed","room":"lobby"},"msg":"hi all"}\n\n'), 1500);
    return;
  }
  if (req.url.startsWith('/deny')) { res.setHeader('x-frame-options', 'DENY'); }
  const f = path.join(ROOT, req.url === '/' || req.url.startsWith('/game') || req.url.startsWith('/lobby') || req.url.startsWith('/deny') ? 'index.html' : req.url.split('?')[0]);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); res.end(d); });
});
srv.on('upgrade', (req, sock) => {
  const key = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + key + '\r\n\r\n');
  const send = (d, bin) => { try { sock.write(frame(d, bin)); } catch {} };
  send('0{"sid":"abc","pingInterval":500}'); send('40');
  const ping = setInterval(() => send('2'), 400);
  sock.on('data', (b) => {
    if ((b[0] & 0x0f) === 8) return sock.end();
    const msg = parse(b);
    if (msg !== '42["start"]') return;
    const seq = [
      () => send('42["playerJoined",{"id":"p1","name":"Alice","room":"lobby"}]'),
      () => send('42["playerJoined",{"id":"p2","name":"Bob","room":"lobby"}]'),
      () => { for (let i = 0; i < 50; i++) send('42["pos",{"id":"p1","name":"Alice","room":"lobby","x":' + i + ',"y":' + i * 2 + '}]'); },
      () => send('42["playerMoved",{"id":"p1","name":"Alice","room":"game"}]'),
      () => send(mp({ type: 'state', players: { p3: { name: 'Carol', scene: 'menu', x: 1.5, y: 2 } } }), true),
      () => send(mp({ type: 'state', players: { p3: { name: 'Carol', scene: 'game', x: 4.5, y: 7 } } }), true),
      () => send('42["playerLeft",{"id":"p2","name":"Bob"}]'),
      () => send('42["chat",{"from":"Alice","text":"gg"}]'),
    ];
    seq.forEach((fn, i) => setTimeout(fn, 150 * (i + 1)));
  });
  sock.on('close', () => clearInterval(ping)); sock.on('error', () => clearInterval(ping));
});
srv.listen(8770, () => console.log('mp server on 8770'));
