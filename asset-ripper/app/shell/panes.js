// Asset Ripper cockpit — swappable pane slots + IMG / MDL / AUD / FNT viewers.
// Loaded after cockpit.js (shares its globals: S, $, esc, fmtB, say, call, fitCanvas, overlay …).
"use strict";

// ───────────────────────────── slots & layouts ─────────────────────────────
// Slots 1–3 = the bottom row of the centre column, 4–7 = the right column (top → bottom).
const SLOT_DEFAULT = ["hx", "ent", "dep", "net", "pkt", "reg", "map"];
const PANE_EL = { hx: "pHx", ent: "pEnt", dep: "pDep", net: "pWf", pkt: "pPkt", reg: "pReg", map: "pMap", img: "pImg", mdl: "pMdl", aud: "pAud", fnt: "pFnt" };
S.slots = SLOT_DEFAULT.slice();
S.layouts = {};
const placed = (t) => S.slots.includes(t);

function applySlots() {
  const sub = document.querySelector(".col.sub"), right = document.querySelector(".col.right"), hold = $("paneHold");
  for (const id of Object.values(PANE_EL)) hold.appendChild($(id));
  S.slots.forEach((t, i) => (i < 3 ? sub : right).appendChild($(PANE_EL[t])));
  if (!placed(S.focus) && !["ast", "hm", "q", "ctr"].includes(S.focus)) S.focus = "ast";
  requestAnimationFrame(() => { renderAll(); renderHx(); renderEnt(); renderSpec(); renderDep(); renderPanes(); renderFocus(); });
}
function saveSlots() { AR.ckStore({ slots: S.slots, layouts: S.layouts }).catch(() => {}); }
function setPane(slot, type) {
  if (!(slot >= 1 && slot <= 7)) return say(":pane <1-7> <" + Object.keys(PANE_EL).join("|") + ">", "err");
  if (!PANE_EL[type]) return say("E475 pane type? " + Object.keys(PANE_EL).join(" "), "err");
  const i = slot - 1, j = S.slots.indexOf(type);
  if (j >= 0) S.slots[j] = S.slots[i]; // already shown elsewhere: swap
  S.slots[i] = type;
  applySlots(); saveSlots();
  say("▦ " + slotsText());
}
const slotsText = () => S.slots.map((t, i) => (i + 1) + ":" + t).join(" ");

function cmdPane(a) {
  if (!a.length) return say("▦ " + slotsText() + " · :pane <slot> <type>");
  if (a[0] === "reset") { S.slots = SLOT_DEFAULT.slice(); applySlots(); saveSlots(); return say("▦ reset · " + slotsText()); }
  return setPane(+a[0], String(a[1] || "").toLowerCase());
}
function cmdLayout(a) {
  const op = a[0], name = a[1];
  if (op === "save" && name) { S.layouts[name] = S.slots.slice(); saveSlots(); return say("▦ saved '" + name + "' · " + slotsText(), "ok"); }
  if (op === "load" && name) {
    const l = S.layouts[name];
    if (!l) return say("E486 no layout '" + name + "' · " + (Object.keys(S.layouts).join(" ") || "none saved"), "err");
    S.slots = l.slice(); applySlots(); saveSlots(); return say("▦ '" + name + "' · " + slotsText(), "ok");
  }
  if ((op === "rm" || op === "del") && name) { delete S.layouts[name]; saveSlots(); return say("▦ removed '" + name + "'"); }
  if (op === "ls" || !op) return overlay("LAYOUTS", ["now  " + slotsText(), ""].concat(Object.entries(S.layouts).map(([k, v]) => k.padEnd(12) + v.map((t, i) => (i + 1) + ":" + t).join(" "))).join("\n") || "—");
  return say(":layout save|load|rm <name> · :layout ls", "err");
}
function saveRegs() { AR.ckStore({ regs: S.regs }).catch(() => {}); }

// ───────────────────────────── per-file hand-off from loadFile ─────────────────────────────
// Called by cockpit.js after the bytes of the selected file arrive.
function panesOnFile(it, bytes, path) {
  if (!it) return;
  if (it.t === "tex" || /\.(png|jpe?g|gif|webp|avif|bmp|ico|svg)$/i.test(path)) imgLoad(bytes, path);
  if (it.t === "mdl" && /\.(glb|gltf|vrm)$/i.test(path)) mdlLoad(bytes, path);
  if (it.t === "fnt" || /\.(ttf|otf|woff2?|ttc)$/i.test(path)) fntLoad(bytes, path);
}
function panesOnAudio(buf, path) { auSet(buf, path); }
function renderPanes() { if (placed("img")) renderImg(); if (placed("aud")) renderAud(); if (placed("fnt")) renderFnt(); if (placed("mdl")) renderMdl(); }
window.addEventListener("resize", () => requestAnimationFrame(renderPanes));

// ───────────────────────────── IMG ─────────────────────────────
const IMG = { src: null, w: 0, h: 0, z: 1, ox: 0, oy: 0, fit: true, path: "", err: "", hover: "", pix: null };
async function imgLoad(bytes, path) {
  IMG.path = path; IMG.err = ""; IMG.src = null; IMG.pix = null;
  try {
    let src;
    if (/\.svg$/i.test(path) || (bytes[0] === 0x3c)) {
      src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error("svg")); im.src = "data:image/svg+xml;base64," + btoa(String.fromCharCode(...bytes.subarray(0, 4e6))); });
    } else src = await createImageBitmap(new Blob([bytes]));
    if (IMG.path !== path) return;
    IMG.src = src; IMG.w = src.width; IMG.h = src.height; IMG.fit = true;
    const oc = new OffscreenCanvas(IMG.w, IMG.h); const ox = oc.getContext("2d"); ox.drawImage(src, 0, 0); IMG.pix = ox;
  } catch (e) { IMG.err = "can't decode (" + (e.message || e) + ")"; }
  renderImg();
}
function renderImg() {
  const c = $("img"); if (!c.offsetParent) return;
  const [x, W, H] = fitCanvas(c);
  // checkerboard = transparent pixels
  for (let yy = 0; yy < H; yy += 8) for (let xx = 0; xx < W; xx += 8) { x.fillStyle = ((xx + yy) / 8) % 2 ? "#161b1f" : "#0e1215"; x.fillRect(xx, yy, 8, 8); }
  const name = IMG.path.split("/").pop();
  if (!IMG.src) { $("imgH").innerHTML = "IMG"; $("imgH2").textContent = IMG.err || (IMG.path ? "…" : "select an image"); return; }
  if (IMG.fit) { IMG.z = Math.min(W / IMG.w, H / IMG.h); if (IMG.z > 1) IMG.z = Math.min(Math.floor(IMG.z), 16); IMG.ox = (W - IMG.w * IMG.z) / 2; IMG.oy = (H - IMG.h * IMG.z) / 2; }
  x.imageSmoothingEnabled = IMG.z < 1;
  x.drawImage(IMG.src, IMG.ox, IMG.oy, IMG.w * IMG.z, IMG.h * IMG.z);
  x.strokeStyle = "#2a3540"; x.strokeRect(IMG.ox - 0.5, IMG.oy - 0.5, IMG.w * IMG.z + 1, IMG.h * IMG.z + 1);
  $("imgH").innerHTML = "IMG <b>" + IMG.w + "×" + IMG.h + "</b> " + esc(name);
  $("imgH2").textContent = "z×" + (IMG.z >= 10 ? IMG.z.toFixed(0) : IMG.z.toFixed(2)) + (IMG.hover ? " · " + IMG.hover : "");
}
function imgZoom(f, mx, my) {
  const c = $("img"), r = c.getBoundingClientRect();
  if (mx == null) { mx = r.width / 2; my = r.height / 2; }
  const z2 = Math.max(0.02, Math.min(64, IMG.z * f));
  IMG.ox = mx - (mx - IMG.ox) * (z2 / IMG.z); IMG.oy = my - (my - IMG.oy) * (z2 / IMG.z); IMG.z = z2; IMG.fit = false; renderImg();
}
function imgSet(z) { const c = $("img").getBoundingClientRect(); IMG.fit = false; IMG.z = z; IMG.ox = (c.width - IMG.w * z) / 2; IMG.oy = (c.height - IMG.h * z) / 2; renderImg(); }
(() => {
  const c = $("img"); let drag = null;
  c.addEventListener("wheel", (e) => { e.preventDefault(); const r = c.getBoundingClientRect(); imgZoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  c.addEventListener("mousedown", (e) => { drag = { x: e.clientX, y: e.clientY, ox: IMG.ox, oy: IMG.oy }; });
  window.addEventListener("mouseup", () => { drag = null; });
  c.addEventListener("mousemove", (e) => {
    const r = c.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (drag) { IMG.fit = false; IMG.ox = drag.ox + e.clientX - drag.x; IMG.oy = drag.oy + e.clientY - drag.y; }
    const px = Math.floor((mx - IMG.ox) / IMG.z), py = Math.floor((my - IMG.oy) / IMG.z);
    if (IMG.pix && px >= 0 && py >= 0 && px < IMG.w && py < IMG.h) { const d = IMG.pix.getImageData(px, py, 1, 1).data; IMG.hover = px + "," + py + " #" + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("") + " α" + d[3]; }
    else IMG.hover = "";
    renderImg();
  });
  c.addEventListener("dblclick", () => { IMG.fit = true; renderImg(); });
})();

// ───────────────────────────── AUD: waveform + transport ─────────────────────────────
const AU = { buf: null, path: "", ctx: null, src: null, t0: 0, off: 0, playing: false, peaks: null, raf: 0 };
function auSet(buf, path) {
  if (AU.buf && path === AU.path && Math.abs(AU.buf.duration - buf.duration) < 1e-3) return; // same file loaded again: keep playing
  auStop(); AU.buf = buf; AU.path = path; AU.off = 0; AU.peaks = null; renderAud(); }
const auDur = () => (AU.buf ? AU.buf.duration : 0);
const auPos = () => (AU.playing ? Math.min(auDur(), AU.ctx.currentTime - AU.t0) : AU.off);
function auPlay() {
  if (!AU.buf) return say("AUD · select an audio file", "err");
  if (AU.playing) return;
  AU.ctx = AU.ctx || new AudioContext();
  if (AU.off >= auDur() - 0.01) AU.off = 0;
  const s = AU.ctx.createBufferSource(); s.buffer = AU.buf; s.connect(AU.ctx.destination); s.start(0, AU.off);
  AU.src = s; AU.t0 = AU.ctx.currentTime - AU.off; AU.playing = true;
  s.onended = () => { if (AU.src === s) { AU.playing = false; AU.src = null; AU.off = auDur(); renderAud(); } };
  const tick = () => { renderAud(); if (AU.playing) AU.raf = requestAnimationFrame(tick); };
  tick();
}
function auPause() { if (!AU.playing) return; AU.off = auPos(); const s = AU.src; AU.src = null; AU.playing = false; try { s.stop(); } catch {} renderAud(); }
function auStop() { auPause(); AU.off = 0; }
function auSeek(t) { const was = AU.playing; auPause(); AU.off = Math.max(0, Math.min(auDur(), t)); if (was) auPlay(); else renderAud(); }
function renderAud() {
  const c = $("aud"); if (!c.offsetParent) return;
  const [x, W, H] = fitCanvas(c);
  x.fillStyle = "#07090a"; x.fillRect(0, 0, W, H);
  const fmtT = (t) => Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
  if (!AU.buf) { $("audH").innerHTML = "AUD"; $("audH2").textContent = "select an audio file"; return; }
  const cols = Math.max(1, Math.floor(W));
  if (!AU.peaks || AU.peaks.length !== cols) {
    const d = AU.buf.getChannelData(0), step = d.length / cols, pk = new Float32Array(cols * 2);
    for (let i = 0; i < cols; i++) { let mn = 1, mx = -1; const a = Math.floor(i * step), b = Math.min(d.length, Math.floor((i + 1) * step)); for (let j = a; j < b; j++) { const v = d[j]; if (v < mn) mn = v; if (v > mx) mx = v; } pk[i * 2] = b > a ? mn : 0; pk[i * 2 + 1] = b > a ? mx : 0; }
    AU.peaks = pk;
  }
  const mid = H / 2, pos = auPos() / (auDur() || 1) * W;
  for (let i = 0; i < cols; i++) { x.fillStyle = i < pos ? "#d7af5f" : "#5f7f6a"; const y0 = mid - AU.peaks[i * 2 + 1] * (mid - 2), y1 = mid - AU.peaks[i * 2] * (mid - 2); x.fillRect(i, y0, 1, Math.max(1, y1 - y0)); }
  x.fillStyle = "#3e454b"; x.fillRect(0, mid, W, 1);
  x.fillStyle = "#d9dee3"; x.fillRect(Math.round(pos), 0, 1, H);
  $("audH").innerHTML = "AUD " + (AU.playing ? '<b class="g">▶</b>' : "<b>‖</b>") + " " + esc(AU.path.split("/").pop());
  $("audH2").textContent = fmtT(auPos()) + "/" + fmtT(auDur()) + " · " + AU.buf.numberOfChannels + "ch " + AU.buf.sampleRate + "Hz";
}
$("aud").addEventListener("mousedown", (e) => { const r = $("aud").getBoundingClientRect(); auSeek((e.clientX - r.left) / r.width * auDur()); });
function cmdAu(a) {
  const v = a[0];
  if (!v || v === "p" || v === "play" || v === "pause") { if (AU.playing && v !== "play") auPause(); else auPlay(); return; }
  if (v === "stop") { auStop(); return renderAud(); }
  if (/^[+-]?\d+(\.\d+)?$/.test(v)) return auSeek(/^[+-]/.test(v) ? auPos() + +v : +v);
  say(":au [p|stop|<sec>|+n|-n]", "err");
}

// ───────────────────────────── FNT ─────────────────────────────
const FNT = { path: "", fam: "", names: null, info: "", err: "", n: 0, sample: "The quick brown fox jumps over the lazy dog 0123456789" };
const NAME_IDS = { 0: "©", 1: "family", 2: "style", 4: "full", 5: "version", 6: "ps", 7: "™", 8: "maker", 9: "designer", 11: "vendor url", 13: "license", 14: "license url" };
async function inflate(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()); }
async function sfntTables(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  const sig = tag(0), T = {};
  if (sig === "wOF2") return { kind: "woff2", T: null };
  if (sig === "wOFF") {
    const n = dv.getUint16(12);
    for (let i = 0; i < n; i++) { const o = 44 + i * 20, t = tag(o), off = dv.getUint32(o + 4), cl = dv.getUint32(o + 8), ol = dv.getUint32(o + 12); const raw = b.subarray(off, off + cl); T[t] = cl < ol ? await inflate(raw) : raw; }
    return { kind: "woff", T };
  }
  let base = 0, kind = sig === "OTTO" ? "otf" : "ttf";
  if (sig === "ttcf") { base = dv.getUint32(12); kind = "ttc"; }
  const n = dv.getUint16(base + 4);
  for (let i = 0; i < n; i++) { const o = base + 12 + i * 16, off = dv.getUint32(o + 8), len = dv.getUint32(o + 12); T[tag(o)] = b.subarray(off, off + len); }
  return { kind, T };
}
function nameTable(t) {
  if (!t) return {};
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength), n = dv.getUint16(2), so = dv.getUint16(4), out = {}, rank = {};
  for (let i = 0; i < n; i++) {
    const o = 6 + i * 12, pid = dv.getUint16(o), lang = dv.getUint16(o + 4), id = dv.getUint16(o + 6), len = dv.getUint16(o + 8), off = so + dv.getUint16(o + 10);
    const s = t.subarray(off, off + len); let str = "";
    if (pid === 3 || pid === 0) for (let k = 0; k + 1 < s.length; k += 2) str += String.fromCharCode((s[k] << 8) | s[k + 1]);
    else str = String.fromCharCode(...s);
    const r = pid === 3 && lang === 0x409 ? 3 : pid === 3 ? 2 : 1;
    if (!(id in out) || r > rank[id]) { out[id] = str; rank[id] = r; }
  }
  return out;
}
async function fntLoad(bytes, path) {
  FNT.path = path; FNT.err = ""; FNT.names = null; FNT.info = ""; FNT.fam = "";
  try {
    const { kind, T } = await sfntTables(bytes);
    FNT.names = T ? nameTable(T.name) : null;
    const glyphs = T && T.maxp ? new DataView(T.maxp.buffer, T.maxp.byteOffset).getUint16(4) : null;
    FNT.info = kind + (glyphs != null ? " · " + glyphs + " glyphs" : "") + (T ? " · " + Object.keys(T).length + " tables" : " · name table n/a (brotli)");
  } catch (e) { FNT.info = "can't read tables"; }
  try {
    const fam = "arF" + (++FNT.n), ff = new FontFace(fam, bytes.slice().buffer);
    await ff.load(); document.fonts.add(ff);
    if (FNT.path === path) FNT.fam = fam;
  } catch (e) { FNT.err = "browser can't load it (" + (e.message || e).toString().slice(0, 60) + ")"; }
  renderFnt();
}
function renderFnt() {
  const el = $("fnt"); if (!el.offsetParent) return;
  if (!FNT.path) { $("fntH").innerHTML = "FNT"; $("fntH2").textContent = "select a font"; el.innerHTML = ""; return; }
  const N = FNT.names || {};
  $("fntH").innerHTML = "FNT <b>" + esc(N[4] || N[1] || FNT.path.split("/").pop()) + "</b>";
  $("fntH2").textContent = FNT.info;
  const rows = Object.keys(NAME_IDS).filter((k) => N[k]).map((k) => '<div class="nm"><span class="dd">' + esc(NAME_IDS[k].padEnd(9)) + "</span>" + esc(String(N[k]).slice(0, 160)) + "</div>");
  const sample = FNT.fam ? [11, 16, 24, 36].map((px) => '<div class="smp" style="font-family:\'' + FNT.fam + '\';font-size:' + px + 'px">' + esc(FNT.sample) + "</div>").join("") +
    '<div class="smp" style="font-family:\'' + FNT.fam + '\';font-size:16px">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz</div>' : '<div class="r">' + esc(FNT.err || "…") + "</div>";
  el.innerHTML = rows.join("") + sample;
}

// ───────────────────────────── MDL (three.js, ./pane3d.js) ─────────────────────────────
const MDLS = { path: "", stats: null, err: "", wire: false };
async function mdlLoad(bytes, path) {
  MDLS.path = path; MDLS.stats = null; MDLS.err = "";
  renderMdl();
  if (!window.MDL) { for (let i = 0; i < 50 && !window.MDL; i++) await new Promise((r) => setTimeout(r, 100)); }
  if (!window.MDL) { MDLS.err = "3d viewer not loaded"; return renderMdl(); }
  const resolve = async (uri) => { // external .bin / textures next to a .gltf
    const want = new URL(uri, "http://x/" + path).pathname.slice(1);
    const r = await call("bytes", decodeURIComponent(want), 64e6);
    return r && r.b64 ? b64u(r.b64) : null;
  };
  try { const st = await MDL.show($("mdl"), bytes, path, resolve); if (MDLS.path === path) MDLS.stats = st; MDL.wire(MDLS.wire); }
  catch (e) { if (MDLS.path === path) MDLS.err = String(e && e.message || e).slice(0, 90); }
  renderMdl();
}
function renderMdl() {
  if (!$("pMdl").offsetParent) return;
  const s = MDLS.stats;
  $("mdlH").innerHTML = "MDL" + (MDLS.path ? " <b>" + esc(MDLS.path.split("/").pop()) + "</b>" : "");
  $("mdlH2").textContent = MDLS.err ? MDLS.err : s ? "▲" + s.tris + " v" + s.verts + " me" + s.meshes + " mt" + s.materials + " tx" + s.textures + (MDLS.wire ? " · wire" : "") : MDLS.path ? "…" : "select a glb/gltf";
  if (window.MDL) MDL.kick();
}
function cmdMdl(a) {
  if (a[0] === "wire" || a[0] === "w") { MDLS.wire = !MDLS.wire; if (window.MDL) MDL.wire(MDLS.wire); return renderMdl(); }
  if (a[0] === "reset" || a[0] === "f") { if (window.MDL) MDL.reset(); return; }
  say(":mdl wire|reset", "err");
}

// ───────────────────────────── keys inside a focused viewer pane ─────────────────────────────
// Returns true when the key was used (cockpit.js checks this before its own bindings).
function paneKey(k, e) {
  if (S.focus === "img" && IMG.src) {
    if (k === "+" || k === "=") { imgZoom(1.25); return true; }
    if (k === "-") { imgZoom(0.8); return true; }
    if (k === "0") { IMG.fit = true; renderImg(); return true; }
    if (k === "1") { imgSet(1); return true; }
  }
  if (S.focus === "aud" && AU.buf) {
    if (k === " ") { cmdAu([]); return true; }
    if (k === "h" || k === "ArrowLeft") { auSeek(auPos() - 5); return true; }
    if (k === "l" || k === "ArrowRight") { auSeek(auPos() + 5); return true; }
  }
  if (S.focus === "mdl") {
    if (k === "w") { cmdMdl(["wire"]); return true; }
    if (k === "f") { cmdMdl(["reset"]); return true; }
  }
  return false;
}

// restore slots / layouts / macro registers saved by the app
AR.ckStore().then((ck) => {
  if (!ck) return;
  if (Array.isArray(ck.slots) && ck.slots.length === 7 && ck.slots.every((t) => PANE_EL[t]) && new Set(ck.slots).size === 7) S.slots = ck.slots.slice();
  S.layouts = ck.layouts && typeof ck.layouts === "object" ? ck.layouts : {};
  if (ck.regs) for (const r of ["q", "w", "e"]) if (Array.isArray(ck.regs[r])) S.regs[r] = ck.regs[r].slice(0, 200);
  applySlots(); renderReg();
}).catch(() => applySlots());
