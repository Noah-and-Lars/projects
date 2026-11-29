const http2 = require('http2'), fs = require('fs'), path = require('path'); const [ROOT, DELAY, DIR] = [process.argv[2], +process.argv[3], process.argv[4]];
const srv = http2.createSecureServer({ key: fs.readFileSync(DIR + '/h2.key'), cert: fs.readFileSync(DIR + '/h2.crt'), allowHTTP1: true });
srv.on('request', (req, res) => setTimeout(() => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  fs.stat(f, (e, st) => {
    if (e || st.isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', 'content-length': st.size });
    if (req.method === 'HEAD') return res.end(); fs.createReadStream(f).pipe(res);
  });
}, DELAY));
srv.listen(8773);
