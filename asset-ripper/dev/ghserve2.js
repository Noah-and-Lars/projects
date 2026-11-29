const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2], PORT = +process.argv[3], RATE = +(process.argv[4] || 0);
let win = Date.now(), count = 0, throttled = 0;
http.createServer((req, res) => setTimeout(() => {
  if (RATE) { if (Date.now() - win > 1000) { win = Date.now(); count = 0; } if (++count > RATE) { throttled++; res.writeHead(429, { 'retry-after': '1', 'content-type': 'text/html' }); return res.end('<h1>Rate limit exceeded</h1>'); } }
  if (req.url === '/__stats') { res.writeHead(200); return res.end(String(throttled)); }
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end('404'); }
  const st = fs.statSync(f), ext = f.split('.').pop();
  res.writeHead(200, { 'content-type': { html: 'text/html', json: 'application/json', js: 'text/javascript', css: 'text/css' }[ext] || 'application/octet-stream', 'content-length': st.size });
  if (req.method === 'HEAD') return res.end(); fs.createReadStream(f).pipe(res);
}, 15)).listen(PORT);
