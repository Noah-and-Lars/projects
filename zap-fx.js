/* zap-fx.js (2027-01-02): the camera effects for Zap (zap.html). Finds the faces in a picture and bends them, live.
   - ArcadeFx.LENSES: the lenses in the carousel. To add one: an entry with an id, a name, an icon (SVG) and points(f).
   - ArcadeFx.load(): gets the face tracker ready (vendor/mediapipe, kept on this site, so nothing is sent anywhere: every
     picture is looked at on the player's own device and never leaves it until they send it). About 6 MB, once.
   - new ArcadeFx.Stage(canvas): draws a camera, video or picture into a canvas with the chosen lens (WebGL).
     stage.draw(src, { lens, mirror, zoom, still }). The canvas can be photographed or recorded (captureStream).
   How a lens works: points(f) gets the face's 478 landmarks in face units (0,0 = between the eyes, x = 1 at the side of the
   face, y = 1 at the chin, so it's the same for every face, size and tilt) and returns [from, to] pairs. A thin-plate spline
   makes one smooth bend that goes through every pair, and a grid over the face is drawn with it. Pairs with from = to
   hold a place still. */
(function () {
  'use strict';
  if (window.ArcadeFx) return;
  var me = document.currentScript && document.currentScript.src, BASE = (me ? me.replace(/zap-fx\.js(\?.*)?$/, '') : '') + 'vendor/mediapipe/';

  /* ---------- lenses ---------- */
  // Face units are wider than tall: a face is about 1.67 half-widths from the eyes to the chin. K turns measurements
  // taken in half-widths into face units.
  var K = 1 / 1.67;
  /* Happy: the whole face is twisted up into a V. Measured from the owner's example picture: the corners of the mouth go up to
     the nose and nearly out to the edge of the face, the middle of the mouth, the nose bridge and the inner ends of the
     eyes and brows are pulled down, the outer ends go up and out, the nose spreads, the cheeks puff out, the chin stays small. */
  function happy(f) {
    var P = [], L = f.p;
    function to(i, x, y) { P.push([L(i), [x, y * K]]); }                         // a landmark goes to a fixed place on the face
    function by(i, dx, dy) { var a = L(i); P.push([a, [a[0] + dx, a[1] + dy * K]]); } // a landmark moves by this much
    function hold(x, y) { P.push([[x, y * K], [x, y * K]]); }
    function push(x, y, dx, dy) { P.push([[x, y * K], [x + dx, (y + dy) * K]]); }
    var side = [[-1, 61, 33, 133, 159, 145, 70, 105, 107, 129, [39, 181, 81, 178]], [1, 291, 263, 362, 386, 374, 300, 334, 336, 358, [269, 405, 311, 402]]];
    side.forEach(function (S) {
      var s = S[0], c = L(S[1]), tx = s * 0.82, ty = 0.50 * K;
      P.push([c, [tx, ty]]);                                                       // the corner of the mouth
      var down = 0.16 * K, w = Math.max(0.12, Math.abs(c[0]));
      S[10].forEach(function (i) {                                                 // the lips between the middle and the corner (an open mouth stays open)
        var a = L(i), x = Math.min(1, Math.abs(a[0]) / w), t = (Math.sqrt(x * x + 0.1225) - 0.35) / 0.7095; // round at the bottom, then straight up
        P.push([a, [a[0] + (tx - c[0]) * x, a[1] + down * (1 - t) + (ty - c[1]) * t]]);
      });
      // the eye: its corners make a steep line; the lids keep their distance from that line, so blinking still works
      var o = L(S[2]), n = L(S[3]), ot = [s * 0.74, -0.14 * K], nt = [s * 0.28, 0.30 * K];
      P.push([o, ot], [n, nt]);
      [S[4], S[5]].forEach(function (i) {
        var a = L(i), t = Math.max(0, Math.min(1, (a[0] - n[0]) / ((o[0] - n[0]) || 1e-3))), off = a[1] - (n[1] + (o[1] - n[1]) * t);
        P.push([a, [nt[0] + (ot[0] - nt[0]) * t, nt[1] + (ot[1] - nt[1]) * t + off * 0.95]]);
      });
      to(S[6], s * 0.88, -0.27); by(S[7], s * 0.04, 0.15); by(S[8], s * 0.02, 0.38); // the brow: outer end, arch, inner end
      by(S[9], s * 0.09, 0);                                                       // the nostril
      push(s * 0.24, 0.26, s * 0.07, 0.24);                                        // beside the nose, under the inner eye
      push(s * 0.97, 0.50, s * 0.15, -0.05); push(s * 0.84, 1.05, s * 0.11, -0.04); push(s * 0.55, 1.42, s * 0.04, 0); // cheek, jaw, towards the chin
      // the cheek around the corner of the mouth goes up with it, so nothing folds (found by a search; less on a face that already smiles)
      var g = Math.max(0, Math.min(1.1, (c[1] - ty) / (0.54 * K)));
      [[0.65, 0.95, 0.30, -0.31], [0.74, 0.54, 0.12, -0.23], [0.53, 1.11, 0.23, -0.11]].forEach(function (q) { push(s * q[0], q[1], s * q[2] * g, q[3] * g); });
      hold(s * 1.12, -0.05); hold(s * 0.92, -0.75); hold(s * 0.45, -0.95); hold(s * 1.6, 0.5); hold(s * 1.5, -0.8); hold(s * 1.45, 1.5); hold(s * 0.7, 2.1);
    });
    by(0, 0, 0.08); by(13, 0, 0.16); by(14, 0, 0.17); by(17, 0, 0.13);              // the middle of the lips
    by(168, 0, 0.31); by(6, 0, 0.27); by(4, 0, 0.06); by(2, 0, 0.03); by(9, 0, 0.28);  // down the nose, between the brows
    by(152, 0, 0); by(10, 0, 0); hold(0, -1.5); hold(0, 2.3);                         // chin and the top of the forehead stay
    return P;
  }
  var LENSES = [
    { id: 'happy', name: 'Happy', points: happy,
      icon: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 44C15 44 4 30 4 19 4 9 13 4 24 4s20 5 20 15c0 11-11 25-20 25z" fill="#ffc93d"/><path d="M9 14l11 7M39 14l-11 7" stroke="#2a1400" stroke-width="3.2" stroke-linecap="round"/><path d="M12.500 19.500l6 4M35.500 19.500l-6 4" stroke="#2a1400" stroke-width="3.600" stroke-linecap="round"/><path d="M8.500 25C14 30 19 37 24 37s10-7 15.500-12" fill="none" stroke="#2a1400" stroke-width="3.200" stroke-linecap="round"/></svg>' }
  ];

  /* ---------- finding faces ---------- */
  var tracker = null, loading = null, mode = '';
  function load() {
    if (loading) return loading;
    loading = import(BASE + 'vision_bundle.mjs').then(function (m) {
      return m.FaceLandmarker.createFromOptions(
        { wasmLoaderPath: BASE + 'vision_wasm_internal.js', wasmBinaryPath: BASE + 'vision_wasm_internal.wasm' },
        { baseOptions: { modelAssetPath: BASE + 'face_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numFaces: 2, minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4, minTrackingConfidence: 0.4 });
    }).then(function (t) { tracker = t; mode = 'VIDEO'; return t; });
    loading.catch(function () { loading = null; }); // try again the next time a lens is picked
    return loading;
  }

  // A phone that was in the background can lose the tracker's graphics context; it then gives the same answer for ever. A real
  // camera never gives exactly the same answer twice, so 15 in a row means: start a new tracker (the old one serves until then).
  var sameN = 0, sameV = 0, renewed = 0;
  function stuck(r) {
    var l = r.faceLandmarks && r.faceLandmarks[0], v = l ? l[0].x + l[152].y * 3 : -1;
    sameN = v !== -1 && v === sameV ? sameN + 1 : 0; sameV = v;
    if (sameN < 15 || performance.now() - renewed < 20000) return;
    renewed = performance.now(); sameN = 0; loading = null;
    var old = tracker; load().then(function () { try { old.close(); } catch (e) {} }, function () {});
  }

  /* ---------- one face, in face units ---------- */
  function face(lm, w, h) { // lm: the tracker's landmarks (0 to 1), or smoothed [x, y] pairs in pixels
    var q = function (i) { var a = lm[i]; return a.length ? a : [a.x * w, a.y * h]; };
    var mid = function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    var eL = mid(q(33), q(133)), eR = mid(q(263), q(362)), c = mid(eL, eR), dx = eR[0] - eL[0], dy = eR[1] - eL[1], d = Math.hypot(dx, dy) || 1;
    var ux = dx / d, uy = dy / d, loc = function (a) { var x = a[0] - c[0], y = a[1] - c[1]; return [x * ux + y * uy, -x * uy + y * ux]; };
    var root = loc(q(168))[0], l = loc(q(234))[0], r = loc(q(454))[0], full = Math.max(10, (r - l) / 2), chin = loc(q(152));
    var sl = Math.max(full * 0.3, root - l), sr = Math.max(full * 0.3, r - root), sy = Math.max(full * 1.1, chin[1]);
    var lean = (chin[0] - root) / sy; // a turned or leaning head: the middle line isn't straight down from the eyes
    return {
      size: full,
      // how much of each side can be seen (1 = facing the camera): the far side of a turned head is bent less
      q: function (u) { var a = step(0.2, 0.8, (root - l) / full), b = step(0.2, 0.8, (r - root) / full); return 0.25 + 0.75 * (a + (b - a) * step(-0.35, 0.35, u)); },
      p: function (i) { var a = loc(q(i)), x = a[0] - root - lean * Math.max(0, a[1]); return [x / (x < 0 ? sl : sr), a[1] / sy]; },
      back: function (u, v) { var y = v * sy, x = u * (u < 0 ? sl : sr) + root + lean * Math.max(0, y); return [c[0] + x * ux - y * uy, c[1] + x * uy + y * ux]; }
    };
  }

  /* ---------- the bend: a thin-plate spline through every pair ---------- */
  function spline(P) {
    var n = P.length, N = n + 3, A = [], i, j, k, asp = 1 / K; // distances are measured in real proportions
    for (i = 0; i < N; i++) A.push(new Float64Array(N + 2));
    var U = function (x, y) { var r = x * x + y * y; return r < 1e-12 ? 0 : r * Math.log(r); };
    for (i = 0; i < n; i++) {
      var a = P[i][0], b = P[i][1];
      for (j = 0; j < n; j++) A[i][j] = U(a[0] - P[j][0][0], (a[1] - P[j][0][1]) * asp);
      A[i][i] += 0.004; // a little slack keeps it smooth where landmarks crowd together
      A[i][n] = A[n][i] = 1; A[i][n + 1] = A[n + 1][i] = a[0]; A[i][n + 2] = A[n + 2][i] = a[1] * asp;
      A[i][N] = b[0] - a[0]; A[i][N + 1] = b[1] - a[1];
    }
    for (i = 0; i < N; i++) { // solve
      var m = i; for (k = i + 1; k < N; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
      if (Math.abs(A[m][i]) < 1e-10) return null;
      var t = A[i]; A[i] = A[m]; A[m] = t;
      for (k = i + 1; k < N; k++) { var f = A[k][i] / A[i][i]; if (f) for (j = i; j < N + 2; j++) A[k][j] -= f * A[i][j]; }
    }
    var X = new Float64Array(N), Y = new Float64Array(N);
    for (i = N - 1; i >= 0; i--) { var sx = A[i][N], sy = A[i][N + 1]; for (j = i + 1; j < N; j++) { sx -= A[i][j] * X[j]; sy -= A[i][j] * Y[j]; } X[i] = sx / A[i][i]; Y[i] = sy / A[i][i]; }
    return function (u, v, out) {
      var y = v * asp, x1 = X[n] + X[n + 1] * u + X[n + 2] * y, y1 = Y[n] + Y[n + 1] * u + Y[n + 2] * y;
      for (var i = 0; i < n; i++) { var e = U(u - P[i][0][0], y - P[i][0][1] * asp); x1 += X[i] * e; y1 += Y[i] * e; }
      out[0] = x1; out[1] = y1;
    };
  }
  var GX = 44, GY = 52, X0 = -2.1, X1 = 2.1, Y0 = -1.15, Y1 = 1.55; // the grid over a face, in face units
  var step = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // grid points before (uv) and after (pos) the bend, in picture pixels. tr.lim: the most this face can be bent before the
  // picture would fold over itself (an unusual face, or one turned far away); it changes slowly so nothing pops.
  var D = new Float32Array((GX + 1) * (GY + 1) * 2);
  function foldLimit() {
    var du = (X1 - X0) / GX, dv = (Y1 - Y0) / GY, k = 1, w = GX + 1;
    for (var y = 0; y < GY; y++) for (var x = 0; x < GX; x++) {
      var i = (y * w + x) * 2, r = i + 2, d = i + w * 2, a = (D[r] - D[i]) / du, b = (D[d] - D[i]) / dv, c = (D[r + 1] - D[i + 1]) / du, e = (D[d + 1] - D[i + 1]) / dv;
      while (k > 0.1 && (1 + k * a) * (1 + k * e) - k * k * b * c < 0.06) k -= 0.04;
    }
    return k;
  }
  function bend(f, lens, amount, uv, pos, tr) {
    var S = spline(lens.points(f)), o = [0, 0], i = 0, gx, gy, u, v;
    if (!S) return false;
    for (gy = 0; gy <= GY; gy++) for (gx = 0; gx <= GX; gx++) {
      u = X0 + (X1 - X0) * gx / GX; v = Y0 + (Y1 - Y0) * gy / GY;
      S(u, v, o);
      var k = f.q(u) * step(2.1, 1.45, Math.abs(u)) * step(-1.15, -0.75, v) * step(1.55, 1.15, v);
      D[i++] = o[0] * k; D[i++] = o[1] * k;
    }
    var lim = foldLimit();
    tr.lim = tr.lim == null || lim < tr.lim ? lim : Math.min(lim, tr.lim + 0.03); amount *= tr.lim; i = 0;
    for (gy = 0; gy <= GY; gy++) for (gx = 0; gx <= GX; gx++) {
      u = X0 + (X1 - X0) * gx / GX; v = Y0 + (Y1 - Y0) * gy / GY;
      var a = f.back(u, v), b = f.back(u + D[i] * amount, v + D[i + 1] * amount);
      uv[i] = a[0]; uv[i + 1] = a[1]; pos[i] = b[0]; pos[i + 1] = b[1]; i += 2;
    }
    return true;
  }

  /* ---------- drawing ---------- */
  var VS = 'attribute vec2 p,t;uniform vec4 c;uniform vec2 s;varying vec2 v;void main(){v=t/s;gl_Position=vec4(p*c.xy+c.zw,0.,1.);}';
  var FS = 'precision mediump float;varying vec2 v;uniform sampler2D i;void main(){gl_FragColor=vec4(texture2D(i,v).rgb,1.);}';
  function Stage(canvas) {
    var gl = canvas.getContext('webgl', { alpha: false, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl');
    var sh = function (ty, src) { var s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    var pr, U, tex, bp, bt, bi, nIdx;
    function init() {
      pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      U = { c: gl.getUniformLocation(pr, 'c'), s: gl.getUniformLocation(pr, 's'), p: gl.getAttribLocation(pr, 'p'), t: gl.getAttribLocation(pr, 't') };
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      bp = gl.createBuffer(); bt = gl.createBuffer(); bi = gl.createBuffer();
      var ix = []; for (var y = 0; y < GY; y++) for (var x = 0; x < GX; x++) { var a = y * (GX + 1) + x, b = a + 1, c = a + GX + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      nIdx = ix.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(U.p); gl.enableVertexAttribArray(U.t);
    }
    init();
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', init);
    function put(buf, at, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); }

    var small = document.createElement('canvas'), sg = small.getContext('2d', { willReadFrequently: true });
    var uv = new Float32Array((GX + 1) * (GY + 1) * 2), pos = new Float32Array(uv.length), quad = new Float32Array(8);
    var tracks = [], lastTs = 0, lastDetect = 0, cost = 0, skip = 0;
    this.faces = 0;
    // landmarks wobble a little from frame to frame: still faces are smoothed a lot, moving ones hardly at all
    function smooth(tr, lm, w, h, now) {
      var dt = Math.max(1, now - tr.at) / 1000, s = tr.size || 100;
      for (var i = 0; i < lm.length; i++) {
        var x = lm[i].x * w, y = lm[i].y * h, o = tr.lm[i];
        if (!o) { tr.lm[i] = [x, y]; continue; }
        var sp = Math.hypot(x - o[0], y - o[1]) / s / dt, a = 1 - Math.exp(-dt * (9 + 90 * sp));
        o[0] += (x - o[0]) * a; o[1] += (y - o[1]) * a;
      }
      tr.at = now;
    }
    function detect(src, w, h, now, still) {
      var k = Math.min(1, (still ? 960 : 512) / Math.max(w, h)), sw = Math.round(w * k), sh = Math.round(h * k), want = still ? 'IMAGE' : 'VIDEO';
      if (small.width !== sw || small.height !== sh) { small.width = sw; small.height = sh; }
      sg.drawImage(src, 0, 0, sw, sh);
      if (mode !== want) { tracker.setOptions({ runningMode: want }); mode = want; }
      var t0 = performance.now(), r;
      if (still) r = tracker.detect(small); else { lastTs = Math.max(lastTs + 1, Math.round(now)); r = tracker.detectForVideo(small, lastTs); stuck(r); }
      cost = cost * 0.9 + (performance.now() - t0) * 0.1;
      var used = [];
      (r.faceLandmarks || []).forEach(function (lm) {
        var nx = lm[168].x * w, ny = lm[168].y * h, best = null;
        tracks.forEach(function (tr) { if (used.indexOf(tr) < 0 && Math.hypot(tr.lm[168][0] - nx, tr.lm[168][1] - ny) < tr.size * 1.5) best = best || tr; });
        if (!best) { best = { lm: [], at: now, k: 0, size: Math.hypot((lm[454].x - lm[234].x) * w, (lm[454].y - lm[234].y) * h) / 2 }; tracks.push(best); }
        if (still) { best.lm = []; best.lim = null; }
        smooth(best, lm, w, h, now); best.size = face(best.lm).size; best.seen = now; used.push(best);
      });
    }
    this.reset = function () { tracks = []; };
    this.draw = function (src, o) {
      var w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height, now = performance.now();
      if (!w || !h || gl.isContextLost()) return false;
      var W = canvas.width, H = canvas.height, sc = (o.contain ? Math.min(W / w, H / h) : Math.max(W / w, H / h)) * (o.zoom || 1), m = o.mirror ? -1 : 1;
      gl.viewport(0, 0, W, H); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); } catch (e) { return false; }
      // the frame on screen is the frame the face was found in, so the lens never trails behind a moving head. On slow
      // devices the tracker looks at every second frame.
      if (o.lens && tracker) { if (o.still || cost < 30 || !(skip = (skip + 1) % 2)) try { detect(src, w, h, now, o.still); } catch (e) { if (!this.err) console.warn('zap-fx', e); this.err = e; } }
      var dt = Math.min(0.1, (now - (lastDetect || now)) / 1000); lastDetect = now;
      var cx = 2 * sc / W * m, cy = -2 * sc / H;
      gl.useProgram(pr); gl.uniform2f(U.s, w, h); gl.uniform4f(U.c, cx, cy, -cx * w / 2, -cy * h / 2);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      quad.set([0, 0, w, 0, 0, h, w, h]); put(bp, U.p, quad); put(bt, U.t, quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      var n = 0;
      tracks = tracks.filter(function (tr) { // eases in when a face is found, and out when it's lost
        var on = o.lens && now - tr.seen < 250; tr.k = o.still ? 1 : Math.max(0, Math.min(1, tr.k + (on ? dt / 0.18 : -dt / 0.15)));
        if (on) n++;
        return on || tr.k > 0;
      });
      this.faces = n;
      var lens = o.lens || this.last; if (o.lens) this.last = o.lens;
      if (lens) tracks.forEach(function (tr) {
        if (!tr.k || !bend(face(tr.lm), lens, tr.k * tr.k * (3 - 2 * tr.k), uv, pos, tr)) return;
        put(bp, U.p, pos); put(bt, U.t, uv); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
      });
      return true;
    };
    this.cost = function () { return cost; }; this.tracks = function () { return tracks; };
  }

  window.ArcadeFx = { LENSES: LENSES, load: load, ready: function () { return !!tracker; }, Stage: Stage, _test: { face: face, bend: bend, spline: spline, GX: GX, GY: GY } };
})();
