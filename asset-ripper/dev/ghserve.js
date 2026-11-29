// GitHub-Pages-like: 25 ms latency, "/x" serves "x.html", "/dir/" serves index.html
const http = require('http'), fs = require('fs'), path = require('path'); const ROOT = process.argv[2];
const types = { html: 'text/html', json: 'application/json', js: 'text/javascript', png: 'image/png', mp3: 'audio/mpeg' };
http.createServer((req, res) => setTimeout(() => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) { res.writeHead(404, { 'content-type': 'text/html' }); return res.end('<h1>404</h1>'); }
  const st = fs.statSync(f); res.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'application/octet-stream', 'content-length': st.size });
  if (req.method === 'HEAD') return res.end(); fs.createReadStream(f).pipe(res);
}, 25)).listen(8774);
