// Asset Ripper — cockpit. A modal, keyboard-driven console around the ripper running inside the site.
// Data: polls the page's api.snap() ~every 600 ms. Actions: typed commands (":dp", ":pk s30" …) and keys.
"use strict";
const AR = window.ar;
const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const fmtB = (b) => b == null || b < 0 ? "?" : b < 1024 ? b + "B" : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + "K" : b < 1073741824 ? (b / 1048576).toFixed(1) + "M" : (b / 1073741824).toFixed(2) + "G";
const pad = (s, n) => { s = String(s); return s.length >= n ? s.slice(0, n) : s + " ".repeat(n - s.length); };
const lpad = (s, n) => { s = String(s); return s.length >= n ? s.slice(-n) : " ".repeat(n - s.length) + s; };
// sources of virtual files (unpacked / decoded / captured: not plain downloads)
const VIRT = new Set(["aa", "unity", "unpack", "rpgm", "frame", "pck", "c3", "srcmap", "gpu", "runtime", "wayback"]);
const SRC = { xframe: "xf", pc: "pc", aa: "aa", unity: "un", unpack: "up", rpgm: "rp", frame: "fr", pck: "gd", c3: "c3", srcmap: "sm", gpu: "gp", runtime: "rt", wayback: "wb", page: "pg", dom: "dm", live: "lv", blob: "bl", cache: "ch", deep: "dp", manifest: "mf", chunk: "ck", rpgmaker: "rp", spine: "sp", atlas: "at", variant: "vr", guess: "gs", sw: "sw", idb: "db", listing: "ls", explore: "ex" };
const CATS = "CTNOKLBUM", CATC = ["#e0605f", "#d6895a", "#d7af5f", "#b38fd6", "#5fc4c0", "#5f9fd7", "#596168", "#7fbf5f", "#a89a6a"];
const TCOL = { mdl: "#b38fd6", tex: "#7fbf5f", aud: "#d7af5f", vid: "#e0605f", fnt: "#5fc4c0", bin: "#d6895a", js: "#5f9fd7", web: "#c9cdd1", dat: "#5fc4c0", "---": "#596168" };
const S = {
  site: false, url: "", loading: false, snap: null, items: [], sig: "", feed: [], feedSeq: 0, logs: [], logN: 0,
  sel: 0, top: 0, sort: "scr", filter: "", rx: null, view: [], cur: null, mode: "NORMAL", center: "ops", focus: "ast",
  regs: { q: [], w: [], e: [] }, rec: null, hist: [], histI: -1, pend: "", bytes: null, bytesPath: "", hxOff: 0, spec: null, specPath: "",
  refs: null, refsSig: "", refsAt: 0, recent: [], msg: "", msgKind: "", ovl: false, downloads: "", pkt: null, t0: Date.now(),
};
const svg = (el, tag, a, txt) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (txt != null) n.textContent = txt; el.appendChild(n); return n; };
const say = (text, kind = "") => { S.msg = String(text || ""); S.msgKind = kind; renderCl(); };
const call = async (m, ...a) => { const r = await AR.call(m, ...a).catch((e) => ({ error: e.message })); return r; };
const run = async (tool, input) => {
  if (!S.site) { say("no target · :o <url>", "err"); return null; }
  const quick = /^(get_status|list_files|get_flags|set_option|set_rename|select_files|show_files|read_file)$/.test(tool);
  if (!quick) { // one task at a time in the page: wait for the current one instead of failing
    for (let i = 0; i < 600 && S.snap && S.snap.busy; i++) { if (i === 0) say("⧗ " + tool + " queued — waiting for: " + clip(S.snap.task, 60)); await new Promise((r) => setTimeout(r, 300)); await poll(); }
  }
  say("» " + tool + " " + JSON.stringify(input || {}).slice(0, 80) + " …");
  const r = await call("run", tool, input || {});
  if (r && (r.noRipper || r.noSite)) { say("ripper not running on this page (:set rip)", "err"); return null; }
  const text = typeof r === "string" ? r : JSON.stringify(r);
  const lines = text.split("\n").filter((l) => l.trim());
  const last = (lines.filter((l) => l.startsWith("log: ")).pop() || lines[0] || "done").replace(/^log: /, "");
  say("« " + tool + " · " + last, /^error|declined/i.test(text) ? "err" : "ok");
  return text;
};

// ───────────────────────────── data ─────────────────────────────
function applySnap(r) {
  if (r.feedSeq < S.feedSeq) { S.feed = []; S.feedSeq = 0; }
  if (r.logN < S.logN) { S.logs = []; S.logN = 0; }
  S.snap = r;
  if (r.items) {
    S.items = r.items.map((a) => ({ path: a[0], t: a[1], size: a[2], src: a[3], fc: a[4], score: a[5], ck: a[6], tag: a[7], type: a[8] }));
    S.sig = r.sig;
    rebuildView();
  }
  if (r.feed && r.feed.length) {
    for (const e of r.feed) { const i = S.feed.findIndex((x) => x.seq === e.seq); if (i >= 0) S.feed[i] = e; else S.feed.push(e); }
    if (S.feed.length > 800) S.feed.splice(0, S.feed.length - 800);
    S.feedSeq = r.feedSeq;
    const lastWs = [...r.feed].reverse().find((e) => e.kind === "ws" || e.kind === "sse");
    if (lastWs) S.pkt = lastWs;
  } else S.feedSeq = Math.max(S.feedSeq, r.feedSeq);
  if (r.log && r.log.length) { S.logs.push(...r.log); if (S.logs.length > 400) S.logs.splice(0, S.logs.length - 400); const l = r.log[r.log.length - 1]; if (!S.msgSticky) say(l.msg, l.kind === "err" ? "err" : l.kind === "ok" ? "ok" : ""); }
  S.logN = r.logN;
  if (S.refsSig !== S.sig && Date.now() - S.refsAt > 8000 && S.items.length) loadRefs();
}
let polling = false;
async function poll() {
  if (polling) return;
  polling = true;
  try {
    if (S.site) {
      const r = await call("snap", S.feedSeq, S.logN, S.sig);
      if (r && !r.noSite && !r.noRipper && !r.error) { applySnap(r); renderAll(); }
      else if (r && r.noRipper) { S.snap = null; renderTop(); renderMl(); }
    }
  } finally { polling = false; }
}
setInterval(poll, 600);
setInterval(() => { renderTop(); if (S.center === "ops") renderGraph(); }, 1000);
async function loadRefs() {
  S.refsAt = Date.now();
  const sig = S.sig;
  const r = await call("refs");
  if (Array.isArray(r)) { S.refs = r; S.refsSig = sig; renderDep(); }
}
const b64u = (b) => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
let loadTok = 0;
async function loadFile(path) {
  if (!path || !S.site) return;
  const tok = ++loadTok;
  S.cur = path; S.hxOff = 0;
  const it = S.items.find((x) => x.path === path);
  const audio = it && it.t === "aud", whole = it && /^(tex|mdl|fnt)$/.test(it.t);
  $("hxH2").textContent = "…";
  const r = await call("bytes", path, audio ? 12e6 : whole ? 64e6 : 2e6);
  if (tok !== loadTok || !r || !r.b64) { if (tok === loadTok) { S.bytes = null; renderHx(); renderEnt(); } return; }
  S.bytes = b64u(r.b64); S.bytesPath = path; S.bytesSize = r.size;
  renderHx(); renderEnt(); renderDep();
  S.spec = null; S.specPath = path; renderSpec();
  if (typeof panesOnFile === "function") panesOnFile(it, S.bytes, path);
  if (audio) {
    try {
      const ctx = new OfflineAudioContext(1, 44100, 44100);
      const buf = await ctx.decodeAudioData(S.bytes.slice(0).buffer);
      if (tok === loadTok) { S.spec = spectrogram(buf); renderSpec(); if (typeof panesOnAudio === "function") panesOnAudio(buf, path); }
    } catch (e) { if (tok === loadTok) { S.spec = { err: "can't decode: " + e.message }; renderSpec(); } }
  }
}

// ───────────────────────────── list ─────────────────────────────
function rebuildView() {
  let v = S.items.slice();
  if (S.rx) v = v.filter((it) => S.rx.test(it.path) || S.rx.test(it.path + " " + it.t + " " + it.fc + " " + it.tag + " " + it.src));
  const by = { scr: (a, b) => b.score - a.score || a.path.localeCompare(b.path), path: (a, b) => a.path.localeCompare(b.path), size: (a, b) => b.size - a.size, type: (a, b) => a.t.localeCompare(b.t) || a.path.localeCompare(b.path), src: (a, b) => a.src.localeCompare(b.src) };
  v.sort(by[S.sort] || by.scr);
  S.view = v;
  if (S.cur) { const i = v.findIndex((x) => x.path === S.cur); if (i >= 0) S.sel = i; }
  S.sel = Math.max(0, Math.min(S.sel, v.length - 1));
}
const curItem = () => S.view[S.sel];
let moveTimer = 0;
function move(d, abs) {
  if (!S.view.length) return;
  S.sel = abs != null ? abs : Math.max(0, Math.min(S.view.length - 1, S.sel + d));
  S.cur = S.view[S.sel].path;
  renderAst(); renderHm(); renderMl();
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => loadFile(S.cur), 220);
}

// ───────────────────────────── render ─────────────────────────────
function renderAll() { renderTop(); renderAst(); renderHm(); renderQ(); renderCenter(); renderWf(); renderPkt(); renderReg(); renderMap(); renderMl(); renderCl(); }
function renderTop() {
  const s = S.snap, t = new Date();
  const clock = t.toTimeString().slice(0, 8) + "." + String(t.getMilliseconds()).padStart(3, "0");
  const host = S.url ? S.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "— no target —";
  const tabs = ["0:" + (s ? (s.host || "site").split(".")[0].slice(0, 8) : "∅") + "*", "1:ops", "2:net", "3:Φ", "4:hx", "5:ai", "6:pk", "7:tr"];
  $("top").innerHTML = "<b>AR</b>" + tabs.map((x, i) => "<span" + (i === 0 ? ' class="y"' : "") + ">" + esc(x) + "</span>").join("") +
    '<span class="d">│</span><span>⌂ ' + esc(host) + "</span>" + (s && s.engines.length ? '<span class="c">' + esc(s.engines.join(" · ")) + "</span>" : "") +
    (S.loading ? '<span class="y">⟳ loading</span>' : "") + (S.mobile ? '<span class="m">📱 ' + esc(S.mobile.name) + (S.mobile.orient === "landscape" ? " ⟲" : "") + "</span>" : "") + '<span class="sp"></span>' +
    (s ? (s.live ? '<span class="g">● LV</span>' : '<span class="d">○ LV</span>') + "<span>⇅ " + s.rate.toFixed(1) + "/s</span><span>q " + (s.agents && s.agents.active ? s.agents.lanes.filter(Boolean).length : 0) + "/" + (s.agents ? s.agents.lanes.length : s.set.agents) + "</span>" +
      "<span>θ " + s.throttle.limit + "·" + s.throttle.gap + "ms" + (s.throttle.paused ? ' <i class="r">⏸</i>' : "") + "</span><span>Σ " + S.items.length + "·" + fmtB(s.bytes) + "</span>" +
      (s.flags ? '<span class="r">Φ ' + s.flags.flagged + "</span>" : '<span class="d">Φ –</span>') + "<span>$ " + (s.ai.spent || 0).toFixed(3) + "</span>" : "") + "<span>" + clock + "</span>";
}
function renderFk() {
  const F = [["F1", "?"], ["F2", "ast"], ["F3", "net"], ["F4", "Φ"], ["F5", "xpl"], ["F6", "dp"], ["F7", "ρn"], ["F8", "pk"], ["F9", "tr"], ["F10", "ai"], ["F11", "vw"], ["F12", "^c"]];
  const K = [["^`", "fx"], ["hjkl", "mv"], ["x", "tk"], ["q", "rec"], ["@", "play"], [":", "ex"], ["/", "rx"], ["g?", "keys"]];
  $("fk").innerHTML = F.map(([k, v]) => '<span data-k="' + k + '"><i>' + k + "</i>" + v + "</span>").join("") + '<span class="d">│</span>' + K.map(([k, v]) => "<span><i>" + esc(k) + "</i>" + v + "</span>").join("");
  $("fk").onclick = (e) => { const sp = e.target.closest("[data-k]"); if (sp) fkey(sp.dataset.k); };
}
const rowsFit = (el) => Math.max(1, Math.floor((el.clientHeight - 4) / 13));
function renderAst() {
  const el = $("ast"), n = rowsFit(el) - 2;
  $("astH").innerHTML = "AST <b>" + esc(S.snap ? new URL(S.snap.url).pathname : "/") + "</b> σ" + ({ scr: "↓scr", path: "↑path", size: "↓sz", type: "↑t", src: "↑src" })[S.sort];
  $("astH2").textContent = S.view.length + (S.view.length !== S.items.length ? "/" + S.items.length : "") + (S.filter ? " · /" + S.filter.slice(0, 14) + "/" : "");
  if (S.sel < S.top) S.top = S.sel;
  if (S.sel >= S.top + n) S.top = S.sel - n + 1;
  const out = ['<div class="rw d"> #   t   path' + " ".repeat(22) + "sz   s  Φ</div>"];
  for (let i = S.top; i < Math.min(S.view.length, S.top + n); i++) {
    const it = S.view[i], cur = i === S.sel;
    const p = it.path.length > 26 ? "…" + it.path.slice(-25) : it.path;
    out.push('<div class="rw' + (cur ? " cur" : "") + (it.ck ? "" : " off") + '" data-i="' + i + '">' + (cur ? "▸" : " ") + lpad(i + 1, 3) + ' <span style="color:' + (cur ? "" : TCOL[it.t] || "") + '">' + pad(it.t, 3) + "</span> " +
      esc(pad(p, 26)) + " " + lpad(fmtB(it.size), 5) + " " + pad(SRC[it.src] || it.src.slice(0, 2), 2) + " " + (it.fc ? '<span class="r">' + esc(it.fc.split("").join("")) + "</span>" : '<span class="d">·</span>') + "</div>");
  }
  if (!S.view.length) out.push('<div class="rw d">' + (S.site ? (S.items.length ? "  ∅ no match for /" + esc(S.filter) + "/" : "  ⟳ scanning…") : "  ∅ no target · :o <url>") + "</div>");
  out.push('<div class="rw d"> ⋮ ' + Math.max(0, S.view.length - S.top - n) + ' ▾  <span class="k">x</span>✓ <span class="k">/</span>rx <span class="k">gg</span>/<span class="k">G</span> <span class="k">n</span>Φ <span class="k">⏎</span>hx</div>');
  el.innerHTML = out.join("");
}
function renderHm() {
  const s = S.snap;
  $("hmH").textContent = s && s.flags && s.flags.owners.length ? "ω " + s.flags.owners[0][0].slice(0, 18) : s && s.flags ? "ω ?" : "Φ –";
  const top = S.items.filter((x) => x.fc).sort((a, b) => b.score - a.score).slice(0, Math.max(4, rowsFit($("hm")) - 1));
  if (!top.length) { $("hm").innerHTML = '<pre class="d">  no flag scan · F4</pre>'; return; }
  $("hm").innerHTML = '<div class="hr d"><span class="l"></span>' + CATS.split("").map((c) => '<span class="hc">' + c + "</span>").join("") + '<span class="sc">s</span></div>' + top.map((it) => '<div class="hr"><span class="l">' + esc(pad(it.path.split("/").pop(), 15)) + "</span>" +
    CATS.split("").map((c, k) => '<i style="background:' + (it.fc.includes(c) ? CATC[k] : "#12171a") + ";opacity:" + (it.fc.includes(c) ? (0.45 + Math.min(1, it.score / 100) * 0.55).toFixed(2) : 1) + '"></i>').join("") + '<span class="sc">' + it.score + "</span></div>").join("");
}
function renderQ() {
  const a = S.snap && S.snap.agents;
  $("qH").innerHTML = "Q <b>" + (a ? (a.kind === "explore" ? "frames" : "agents") : "agents") + "</b> " + (a ? a.lanes.filter(Boolean).length + "/" + a.lanes.length : "0/0");
  $("qH2").textContent = a ? "τ" + (a.ms / 1000).toFixed(1) + "s" + (a.active ? " ⟳" : " ✓") : "idle";
  if (!a) { $("q").innerHTML = '<span class="d">no crawl yet · F6 dp · F5 xpl</span>'; return; }
  const n = rowsFit($("q")) - 2, L = [];
  a.lanes.forEach((l, i) => { if (l && L.length < n) L.push('<span class="g">' + (a.kind === "explore" ? "f" : "a") + String(i + 1).padStart(2, "0") + "</span> " + esc(String(l).slice(0, 40))); });
  const idle = a.lanes.filter((l) => !l).length;
  if (idle) L.push('<span class="d">' + idle + " idle</span>");
  const st = a.stats || {};
  L.push('<span class="d">' + Object.entries(st).filter(([, v]) => typeof v === "number").slice(0, 6).map(([k, v]) => k.slice(0, 5) + " " + v).join(" · ") + "</span>");
  $("q").innerHTML = L.join("\n");
}
// ── centre: operator graph / live site / no target ──
const NODES = [
  ["src", 0.06, 0.04, "SRC url1", () => (S.snap ? S.snap.host : "∅"), () => (S.site ? 1 : 0), ":r"],
  ["lv", 0.06, 0.2, "LIVE hk0", () => "ws·xhr·blob", (c) => c.live + c.blob + c.cache, ":set live"],
  ["dom", 0.22, 0.2, "DOM d1", () => "ld·ns·svg", (c) => c.dom, ":s"],
  ["pg", 0.38, 0.2, "PAGE p1", () => "rt·css·url()", (c) => c.page, ":s"],
  ["sw", 0.68, 0.2, "SW sw1", () => "cache", (c) => c.sw, null],
  ["idb", 0.84, 0.2, "IDB db1", () => "indexeddb", (c) => c.idb, null],
  ["rpg", 0.06, 0.36, "RPGM rp1", () => "data/*.json", (c) => c.rpgmaker, null],
  ["crw", 0.22, 0.36, "CRAWL cr1", () => (S.snap ? "a" + S.snap.set.agents + " θ" + S.snap.throttle.limit : "a24"), (c) => c.deep + c.guess + c.listing, ":dp"],
  ["chk", 0.38, 0.36, "CHUNK wp1", () => "webpack map", (c) => c.chunk + c.manifest, null],
  ["spn", 0.53, 0.36, "SPINE sp1", () => "atlas·skel", (c) => c.spine + c.atlas, null],
  ["xpl", 0.68, 0.36, "XPLR x1", () => "p" + (S.snap ? S.snap.set.exMax : 25) + " ▶play", (c) => c.explore, ":xpl"],
  ["var", 0.84, 0.36, "VAR vr1", () => "fmt learn", (c) => c.variant, null],
  ["mrg", 0.38, 0.52, "MERGE m1", () => S.items.length + " pts", () => S.items.length, ":ls"],
  ["unp", 0.58, 0.52, "UNPK u1", () => "unity·rpgm·atlas·pck", () => S.items.filter((x) => VIRT.has(x.src)).length, ":unpack"],
  ["dd", 0.78, 0.52, "DEDUP dd1", () => "sha·url", () => S.items.length, null],
  ["phi", 0.38, 0.68, "Φ phi1", () => CATS, () => (S.snap && S.snap.flags ? S.snap.flags.flagged : 0), ":Φ"],
  ["meta", 0.58, 0.68, "META mt1", () => "png·id3·ttf", () => S.items.filter((x) => x.fc.includes("M")).length, null],
  ["ai", 0.84, 0.68, "AI " + "h55", () => (S.snap ? "$" + (S.snap.ai.spent || 0).toFixed(3) : "$0"), () => 0, ":ai "],
  ["rn", 0.22, 0.84, "ρN rn1", () => (S.snap && S.snap.set.rn ? clip(S.snap.set.rn, 10) + "→" + clip(S.snap.set.rnTo, 8) : "off"), () => 0, ":ρn "],
  ["str", 0.4, 0.84, "STRIP st1", () => (S.snap && S.snap.set.strip ? "links→ph" : "bypass"), () => 0, ":set strip"],
  ["flt", 0.58, 0.84, "FILT f1", () => "@checked", () => (S.snap ? S.snap.sel : 0), ":sel "],
  ["pk", 0.4, 0.96, "PACK pk1", () => (S.snap ? "zip" + (S.snap.set.split ? " s" + S.snap.set.splitMB : "") + (S.snap.set.offline ? " offl" : "") : "zip"), () => 0, ":pk"],
  ["tr", 0.62, 0.96, "TREE tr1", () => (S.snap ? S.snap.set.treeFmt : "formal"), () => 0, ":tr"],
];
const WIRES = [["src", "lv"], ["src", "dom"], ["dom", "pg"], ["lv", "crw"], ["dom", "crw"], ["pg", "crw"], ["lv", "rpg"], ["crw", "chk"], ["crw", "spn"], ["src", "sw"], ["sw", "idb"], ["src", "xpl"], ["xpl", "var"],
  ["rpg", "mrg"], ["crw", "mrg"], ["chk", "mrg"], ["spn", "mrg"], ["xpl", "mrg"], ["var", "mrg"], ["idb", "mrg"], ["mrg", "unp"], ["unp", "dd"], ["mrg", "phi"], ["unp", "meta"], ["meta", "phi"], ["dd", "phi"],
  ["phi", "rn"], ["phi", "str"], ["phi", "flt"], ["rn", "pk"], ["str", "pk"], ["flt", "pk"], ["flt", "tr"], ["ai", "phi"], ["ai", "rn"], ["ai", "pk"]];
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + "…" : String(s));
function busyNodes() {
  const s = S.snap;
  if (!s || !s.busy) return new Set();
  const t = s.task || "", set = new Set();
  if (/crawl|agent|deep/i.test(t) || (s.agents && s.agents.active && s.agents.kind === "crawl")) set.add("crw");
  if (/explor/i.test(t) || (s.agents && s.agents.active && s.agents.kind === "explore")) set.add("xpl");
  if (/flag/i.test(t)) set.add("phi");
  if (/zip|part|saving|pack|download/i.test(t)) set.add("pk");
  if (/mapping|tree/i.test(t)) set.add("tr");
  if (/scan/i.test(t)) { set.add("dom"); set.add("pg"); }
  if (/AI|tag/i.test(t)) set.add("ai");
  if (!set.size) set.add("mrg");
  return set;
}
function renderGraph() {
  const g = $("graph"), W = g.clientWidth, H = g.clientHeight;
  if (!W || !H) return;
  g.setAttribute("viewBox", "0 0 " + W + " " + H);
  g.replaceChildren();
  const cs = {}; for (const k of Object.keys(SRC)) cs[k] = 0; for (const it of S.items) cs[it.src] = (cs[it.src] || 0) + 1;
  for (let x = 0; x < W; x += 22) svg(g, "line", { x1: x, y1: 0, x2: x, y2: H, stroke: "#0d1113" });
  for (let y = 0; y < H; y += 22) svg(g, "line", { x1: 0, y1: y, x2: W, y2: y, stroke: "#0d1113" });
  const nw = Math.min(118, Math.max(84, W * 0.12)), nh = 32, pos = {}, busy = busyNodes();
  for (const n of NODES) pos[n[0]] = [n[1] * (W - nw - 20) + 10, n[2] * (H - nh - 30) + 6];
  const val = {}; for (const n of NODES) val[n[0]] = n[5](cs);
  for (const [a, b] of WIRES) {
    const A = pos[a], B = pos[b], x1 = A[0] + nw / 2, y1 = A[1] + nh, x2 = B[0] + nw / 2, y2 = B[1];
    const hot = val[a] > 0 && a !== "ai", flow = busy.has(b) || busy.has(a);
    svg(g, "path", { d: "M" + x1 + " " + y1 + " C" + x1 + " " + (y1 + 26) + " " + x2 + " " + (y2 - 26) + " " + x2 + " " + y2, class: "wire" + (a === "ai" ? " ai" : hot ? " hot" : "") + (flow ? " flow" : "") });
    if (a !== "ai" && val[a]) svg(g, "text", { x: (x1 + x2) / 2 + 3, y: (y1 + y2) / 2, class: "cnt" }, String(val[a]));
  }
  for (const n of NODES) {
    const [id, , , label, sub, , cmd] = n, [x, y] = pos[id];
    const st = busy.has(id) ? "on" : id === "pk" && S.snap && S.snap.busy && busy.has("pk") ? "on" : id === "phi" && val.phi ? "wr" : id === "str" && !(S.snap && S.snap.set.strip) ? "by" : id === "rn" && !(S.snap && S.snap.set.rn) ? "by" : "";
    const grp = svg(g, "g", { class: "node " + st });
    svg(grp, "rect", { x, y, width: nw, height: nh, rx: 2, class: "b" });
    svg(grp, "rect", { x, y, width: 6, height: nh, fill: "#2a333a" });
    svg(grp, "rect", { x: x + nw - 6, y, width: 6, height: nh, fill: st === "on" ? "#5f9fd7" : val[id] ? "#2f4a2a" : "#2a333a" });
    svg(grp, "text", { x: x + 11, y: y + 13 }, label + (val[id] && !/src|ai|rn|str|pk|tr/.test(id) ? "  " + val[id] : ""));
    svg(grp, "text", { x: x + 11, y: y + 26, class: "s" }, clip(sub(), Math.floor((nw - 18) / 5.2)));
    svg(grp, "circle", { cx: x + nw / 2, cy: y, r: 2.4, fill: "#4b5862" });
    svg(grp, "circle", { cx: x + nw / 2, cy: y + nh, r: 2.4, fill: "#4b5862" });
    if (cmd) grp.addEventListener("click", () => (/ $/.test(cmd) ? openCmd(cmd) : exec(cmd)));
    svg(grp, "title", {}, label + (cmd ? "  ·  " + cmd.trim() : ""));
  }
  svg(g, "text", { x: 8, y: H - 6, "font-size": 8.5, fill: "#3e454b" }, "⟂ " + NODES.length + " ops · " + WIRES.length + " wires · " + busy.size + " cooking · click an op to cook it · v: live view");
  $("ctrH").innerHTML = "OPS <b>/obj/" + esc(S.snap ? S.snap.host.split(".")[0] : "∅") + "</b> · " + NODES.length + " ops · " + WIRES.length + " wires";
  $("ctrH2").textContent = (S.snap && S.snap.busy ? "cook " + Math.round(S.snap.progress) + "% · " : "idle · ") + "v ⇄ vw";
}
function renderHome() {
  const L = ["<pre class=\"logo\">" + esc([
    " █████╗ ███████╗███████╗███████╗████████╗  ██╗  ██╗██████╗ ██╗██████╗ ██████╗ ███████╗██████╗ ",
    "██╔══██╗██╔════╝██╔════╝██╔════╝╚══██╔══╝ ██╔╝ ██╔╝██╔══██╗██║██╔══██╗██╔══██╗██╔════╝██╔══██╗",
    "███████║███████╗███████╗█████╗     ██║   ██╔╝ ██╔╝ ██████╔╝██║██████╔╝██████╔╝█████╗  ██████╔╝",
    "██╔══██║╚════██║╚════██║██╔══╝     ██║  ██╔╝ ██╔╝  ██╔══██╗██║██╔═══╝ ██╔═══╝ ██╔══╝  ██╔══██╗",
    "██║  ██║███████║███████║███████╗   ██║ ██╔╝ ██╔╝   ██║  ██║██║██║     ██║     ███████╗██║  ██║",
    "╚═╝  ╚═╝╚══════╝╚══════╝╚══════╝   ╚═╝ ╚═╝  ╚═╝    ╚═╝  ╚═╝╚═╝╚═╝     ╚═╝     ╚══════╝╚═╝  ╚═╝"].join("\n")) + "</pre>",
    '<div class="t">∅ NO TARGET</div><div>:o &lt;url&gt;  ·  :o &lt;n&gt;  ·  o</div><div class="t">RECENT</div>'];
  S.recent.forEach((r, i) => L.push('<div class="rc" data-u="' + esc(r.url) + '"><span class="y">[' + (i + 1) + "]</span> " + esc(r.url.replace(/^https?:\/\//, "")) + "</div>"));
  if (!S.recent.length) L.push('<div class="d">—</div>');
  L.push('<div class="t">KEYS</div><div>: ex · / rx · j k mv · x tk · v vw · F1 ?</div>');
  $("home").innerHTML = L.join("");
  $("home").onclick = (e) => { const r = e.target.closest("[data-u]"); if (r) AR.go(r.dataset.u); };
}
function renderCenter() {
  const showView = S.site && S.center === "view";
  $("home").hidden = S.site;
  $("graph").style.display = S.site && S.center === "ops" ? "" : "none";
  $("viewSlot").hidden = !showView;
  if (!S.site) { renderHome(); $("ctrH").innerHTML = "∅ <b>no target</b>"; $("ctrH2").textContent = ":o <url>"; }
  else if (showView) { $("ctrH").innerHTML = "VW <b>" + esc(S.url.slice(0, 80)) + "</b>"; $("ctrH2").textContent = "^` / F-key ⇄ console · v ⇄ ops"; }
  else renderGraph();
  sendBounds();
}
function sendBounds() {
  const r = $("ctrB").getBoundingClientRect();
  AR.bounds({ x: r.left, y: r.top, width: r.width, height: r.height, visible: !!(S.site && S.center === "view" && !S.ovl) });
}
new ResizeObserver(() => { sendBounds(); renderAll(); renderHx(); renderEnt(); renderSpec(); renderDep(); }).observe($("ctrB"));
// ── byte panes ──
function renderHx() {
  const b = S.bytes, el = $("hx");
  if (!b) { $("hxH").innerHTML = "HX"; $("hxH2").textContent = ""; el.innerHTML = '<span class="d">⏎ on a file</span>'; return; }
  const name = S.bytesPath.split("/").pop();
  const rows = rowsFit(el) - 1, off = S.hxOff;
  $("hxH").innerHTML = "HX <b>" + esc(clip(name, 22)) + "</b> @0x" + off.toString(16);
  const L = [];
  for (let r = 0; r < rows; r++) {
    const o = off + r * 8;
    if (o >= b.length) break;
    let hex = "", asc = "";
    for (let i = 0; i < 8; i++) {
      const v = b[o + i];
      if (v == null) { hex += "   "; continue; }
      const cl = v === 0 ? "d" : v < 32 ? "dd" : v > 127 ? "m" : /[A-Za-z]/.test(String.fromCharCode(v)) ? "w" : "c";
      hex += '<span class="' + cl + '">' + v.toString(16).padStart(2, "0") + "</span> ";
      asc += v >= 32 && v < 127 ? esc(String.fromCharCode(v)) : ".";
    }
    L.push('<span class="d">' + o.toString(16).padStart(5, "0") + "</span> " + hex + ' <span class="dd">' + asc + "</span>");
  }
  L.push('<span class="dd">' + fmtB(S.bytesSize) + " · ] [ ±0x100 · " + magic(b) + "</span>");
  el.innerHTML = L.join("\n");
  const H = entropy(b.subarray(off, off + 4096));
  $("hxH2").textContent = "H " + H.toFixed(2) + "b";
}
const magic = (b) => { const s = String.fromCharCode(...b.subarray(0, 4)); return b[0] === 0x89 && s.slice(1) === "PNG" ? "png" : b[0] === 0xff && b[1] === 0xd8 ? "jpeg" : s === "OggS" ? "ogg" : s === "RIFF" ? "riff" : s === "glTF" ? "glb" : s.startsWith("ID3") ? "mp3/id3" : s === "wOFF" || s === "wOF2" ? "woff" : s.startsWith("PK") ? "zip" : s === "Unit" ? "unityweb" : b[0] === 0x1f && b[1] === 0x8b ? "gzip" : b[0] === 0 && s.slice(1) === "asm" ? "wasm" : "raw"; };
function entropy(b) { if (!b.length) return 0; const f = new Uint32Array(256); for (const v of b) f[v]++; let h = 0; for (const c of f) if (c) { const p = c / b.length; h -= p * Math.log2(p); } return h; }
function fitCanvas(c) { const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1; c.width = Math.max(1, Math.round(r.width * d)); c.height = Math.max(1, Math.round(r.height * d)); const x = c.getContext("2d"); x.setTransform(d, 0, 0, d, 0, 0); return [x, r.width, r.height]; }
function renderEnt() {
  const c = $("ent"), [x, W, H] = fitCanvas(c);
  x.fillStyle = "#07090a"; x.fillRect(0, 0, W, H);
  const b = S.bytes;
  if (!b) { $("entH2").textContent = ""; return; }
  const blocks = Math.ceil(b.length / 256), cols = Math.max(8, Math.floor(W / 9)), rows = Math.ceil(blocks / cols), cw = W / cols, ch = Math.min(9, H / Math.max(1, rows));
  let mx = 0;
  for (let i = 0; i < blocks; i++) {
    const e = entropy(b.subarray(i * 256, i * 256 + 256)) / 8; mx = Math.max(mx, e * 8);
    x.fillStyle = "hsl(" + (220 - e * 220) + ",65%," + (14 + e * 42) + "%)";
    x.fillRect((i % cols) * cw + 0.5, Math.floor(i / cols) * ch + 0.5, cw - 1, ch - 1);
  }
  $("entH2").textContent = blocks + "×256B · max " + mx.toFixed(2);
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
function spectrogram(buf) {
  const d = buf.getChannelData(0), N = 1024, COLS = 140, BINS = 56, out = [];
  const step = Math.max(1, Math.floor((d.length - N) / COLS));
  for (let c = 0; c < COLS && c * step + N <= d.length; c++) {
    const re = new Float32Array(N), im = new Float32Array(N);
    for (let i = 0; i < N; i++) re[i] = d[c * step + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));
    fft(re, im);
    const col = new Float32Array(BINS);
    for (let b = 0; b < BINS; b++) { const lo = Math.floor(Math.pow(N / 2, b / BINS)), hi = Math.max(lo + 1, Math.floor(Math.pow(N / 2, (b + 1) / BINS))); let m = 0; for (let k = lo; k < hi; k++) m = Math.max(m, Math.hypot(re[k], im[k])); col[b] = Math.max(0, Math.min(1, (20 * Math.log10(m + 1e-9) + 30) / 70)); }
    out.push(col);
  }
  return { cols: out, rate: buf.sampleRate, dur: buf.duration, ch: buf.numberOfChannels };
}
function renderSpec() {
  const c = $("spec"), [x, W, H] = fitCanvas(c);
  x.fillStyle = "#07090a"; x.fillRect(0, 0, W, H);
  const it = S.items.find((i) => i.path === S.specPath);
  $("specH").innerHTML = "SPEC <b>" + esc(it ? clip(it.path.split("/").pop(), 18) : "–") + "</b>";
  if (!S.spec) { $("specH2").textContent = it && it.t === "aud" ? "decoding…" : "∅ not audio"; x.fillStyle = "#1b2023"; x.font = "10px monospace"; return; }
  if (S.spec.err) { $("specH2").textContent = S.spec.err.slice(0, 30); return; }
  const cols = S.spec.cols, cw = W / cols.length, bh = H / cols[0].length;
  cols.forEach((col, i) => col.forEach((v, b) => { x.fillStyle = "hsl(" + (260 - v * 220) + ",80%," + (4 + v * 54) + "%)"; x.fillRect(i * cw, H - (b + 1) * bh, cw + 0.6, bh + 0.6); }));
  $("specH2").textContent = (S.spec.rate / 1000).toFixed(1) + "k · " + S.spec.dur.toFixed(1) + "s · " + S.spec.ch + "ch";
}
function renderDep() {
  const g = $("dep"), W = g.clientWidth, H = g.clientHeight;
  if (!W || !H) return;
  g.setAttribute("viewBox", "0 0 " + W + " " + H);
  g.replaceChildren();
  const e = S.refs || [];
  const nodes = [...new Set(e.flat())].filter((n) => n !== "⌂").slice(0, 60);
  $("depH2").textContent = "e" + e.length + " · n" + nodes.length + (S.refsSig !== S.sig ? " ⟳" : "");
  const cx = W / 2, cy = H / 2 + 4, R = Math.min(W, H) / 2 - 22, pos = { "⌂": [cx, cy] };
  svg(g, "circle", { cx, cy, r: R + 8, fill: "none", stroke: "#1b2023" });
  svg(g, "circle", { cx, cy, r: R * 0.45, fill: "none", stroke: "#1b2023", "stroke-dasharray": "2 3" });
  nodes.forEach((n, i) => { const a = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2; pos[n] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
  for (const [a, b] of e) { if (!pos[a] || !pos[b]) continue; const hot = S.cur && (a === S.cur || b === S.cur); svg(g, "path", { d: "M" + pos[a] + " Q" + cx + " " + cy + " " + pos[b], fill: "none", stroke: hot ? "#d7af5f" : a === "⌂" ? "#2e4a5f" : "#3a4a58", "stroke-width": hot ? 1.3 : 0.7, "stroke-opacity": hot ? 1 : 0.75 }); }
  nodes.forEach((n, i) => { const it = S.items.find((x) => x.path === n); const p = pos[n]; svg(g, "circle", { cx: p[0], cy: p[1], r: n === S.cur ? 4 : 2.6, fill: it ? TCOL[it.t] || "#596168" : "#596168" });
    if (nodes.length <= 24 || i % Math.ceil(nodes.length / 18) === 0 || n === S.cur) svg(g, "text", { x: p[0] + (p[0] > cx ? 5 : -5), y: p[1] + 3, "font-size": 7.5, fill: n === S.cur ? "#d7af5f" : "#596168", "text-anchor": p[0] > cx ? "start" : "end" }, clip(n.split("/").pop(), 14)); });
  svg(g, "circle", { cx, cy, r: 5, fill: "#d7af5f" });
  svg(g, "text", { x: cx + 8, y: cy + 3, "font-size": 8, fill: "#d7af5f" }, "⌂ page");
  if (!e.length) svg(g, "text", { x: 8, y: 16, "font-size": 9, fill: "#3e454b" }, S.site ? "mapping references…" : "∅");
}
// ── right column ──
function renderWf() {
  const g = $("wf"), W = g.clientWidth, H = g.clientHeight;
  if (!W || !H) return;
  g.setAttribute("viewBox", "0 0 " + W + " " + H);
  g.replaceChildren();
  const now = Date.now(), span = 30000, L = 50, rowsN = Math.max(4, Math.floor((H - 14) / 10));
  const recent = S.feed.filter((e) => now - e.t < span);
  const keyOf = (e) => (e.conn ? e.conn : e.kind + (e.event ? ":" + e.event : "")).slice(0, 7);
  const rows = []; for (const e of recent) { const k = keyOf(e); if (!rows.includes(k)) rows.push(k); }
  for (let x = L; x < W; x += (W - L) / 6) svg(g, "line", { x1: x, y1: 0, x2: x, y2: H - 10, stroke: "#12171a" });
  rows.slice(-rowsN).forEach((k, i) => {
    const y = 4 + i * 10;
    svg(g, "text", { x: 3, y: y + 7, "font-size": 7.5, fill: "#596168" }, k);
    for (const e of recent) { if (keyOf(e) !== k) continue; const x = L + ((e.t - (now - span)) / span) * (W - L - 4);
      const col = e.kind === "ws" ? (e.dir === "out" ? "#5f9fd7" : "#7fbf5f") : e.kind === "http" ? "#b38fd6" : e.kind === "console" ? (e.level === "error" ? "#e0605f" : "#596168") : e.kind === "nav" ? "#d7af5f" : e.kind === "player" ? "#5fc4c0" : "#d6895a";
      svg(g, "rect", { x, y, width: Math.max(2, Math.min(40, (e.repeat || 1) * 1.5)), height: 7, fill: col, opacity: 0.85 }); }
  });
  svg(g, "text", { x: L, y: H - 2, "font-size": 7, fill: "#3e454b" }, "-30s"); svg(g, "text", { x: W - 18, y: H - 2, "font-size": 7, fill: "#3e454b" }, "now");
  if (!recent.length) svg(g, "text", { x: 8, y: 16, "font-size": 9, fill: "#3e454b" }, S.site ? "quiet · play the game" : "∅");
  const s = S.snap;
  $("wfH").innerHTML = "NET <b>waterfall</b> " + (s ? s.conns.filter((c) => c.kind === "ws").length + "ws " + s.conns.filter((c) => c.kind === "sse").length + "sse" : "");
  $("wfH2").textContent = s ? s.rate.toFixed(1) + "/s · " + S.feed.length + "ev" : "";
}
function renderPkt() {
  const e = S.pkt, el = $("pkt"), s = S.snap, L = [];
  if (e) {
    $("pktH").innerHTML = "PKT <b>" + esc(e.conn || e.kind) + " #" + e.seq + " " + (e.dir === "out" ? "▸" : "◂") + "</b> " + esc(e.proto || "");
    $("pktH2").textContent = e.size != null ? e.size + "B" : "";
    const hx = e.hex || (e.text ? [...new TextEncoder().encode(e.text.slice(0, 32))].map((v) => v.toString(16).padStart(2, "0")).join("") : "");
    for (let o = 0; o < Math.min(hx.length / 2, 32); o += 8) {
      const bytes = []; for (let i = 0; i < 8 && (o + i) * 2 < hx.length; i++) bytes.push(parseInt(hx.substr((o + i) * 2, 2), 16));
      L.push('<span class="d">' + o.toString(16).padStart(2, "0") + "</span> " + bytes.map((v) => v.toString(16).padStart(2, "0")).join(" ").padEnd(24) + ' <span class="dd">' + esc(bytes.map((v) => (v >= 32 && v < 127 ? String.fromCharCode(v) : ".")).join("")) + "</span>");
    }
    const body = e.json !== undefined ? JSON.stringify(e.json) : e.summary;
    L.push(colorJson(clip(body || "", 300)));
  } else { $("pktH").innerHTML = "PKT <b>–</b>"; $("pktH2").textContent = ""; L.push('<span class="d">no socket traffic yet</span>'); }
  L.push('<span class="d">' + "─".repeat(34) + "</span>");
  for (const q of (s ? s.players : []).slice(0, Math.max(0, rowsFit(el) - L.length - 1))) L.push('<span class="dd">ρ' + esc(pad(q.id != null ? q.id : "?", 3)) + " " + esc(pad(q.name || "—", 8)) + " " + esc(pad(q.place || "-", 14)) + " " + esc(q.pos || "") + (q.left ? " left" : "") + "</span>");
  el.innerHTML = L.join("\n");
}
const colorJson = (s) => esc(s).replace(/("[^"]*")(\s*:)/g, '<span class="y">$1</span>$2').replace(/:\s*(-?\d+(\.\d+)?)/g, ': <span class="w">$1</span>').replace(/[{}[\]]/g, '<span class="k">$&</span>');
function renderReg() {
  const s = S.snap, set = s ? s.set : null, L = [];
  if (set) {
    L.push('<span class="y">"a</span> ρn  ' + (set.rn ? '"' + esc(clip(set.rn, 18)) + '" ⟶ "' + esc(clip(set.rnTo, 14)) + '"' : '<span class="d">∅</span>'));
    L.push('<span class="dd">     ⊂' + (set.rnScope === "everywhere" ? "str" : "txt") + (set.rnFiles ? "  ⊂path" : "") + "  ¬C/T/L</span>");
    L.push('<span class="y">"b</span> pk  zip' + (set.split ? " s" + set.splitMB : "") + (set.offline ? " offl" : "") + (set.unpack ? " unpk" : "") + (set.manifest ? " sha" : "") + (set.fsBtn ? " fs" : "") + (set.strip ? " strip" : ""));
    L.push('<span class="dd">     ⇣ ' + (s.sel) + " ticked · " + fmtB(s.bytes) + "</span>");
    L.push('<span class="y">"z</span> Φ   ' + (s.flags ? s.flags.flagged + " flagged · " + CATS.split("").filter((c) => s.flags.totals[c]).map((c) => c + s.flags.totals[c]).join(" ") : '<span class="d">no scan</span>'));
    L.push('<span class="y">"n</span> nm  ' + esc(clip(set.flagNames || "∅", 30)));
  }
  for (const r of ["q", "w", "e"]) if (S.regs[r].length) L.push('<span class="y">"' + r + "</span> @" + r + "  " + esc(clip(S.regs[r].join(" | "), 30)));
  if (S.rec) L.push('<span class="r">● REC "' + S.rec + "</span>  " + (S.regs[S.rec] || []).length + " cmd");
  L.push('<span class="y">"/</span> rx  ' + (S.filter ? "/" + esc(clip(S.filter, 26)) + "/" : '<span class="d">∅</span>'));
  if (set) L.push('<span class="y">"m</span> ai  ' + esc(set.model.replace("claude-", "")) + (set.key ? "" : ' <span class="r">no key</span>'));
  $("reg").innerHTML = L.join("\n");
}
function renderMap() {
  const g = $("map"), W = g.clientWidth, H = g.clientHeight;
  if (!W || !H) return;
  g.setAttribute("viewBox", "0 0 " + W + " " + H);
  g.replaceChildren();
  const levels = [new Map([["", S.items.length]])];
  let maxD = 0;
  for (const it of S.items) { const parts = it.path.split("/"); maxD = Math.max(maxD, parts.length); for (let d = 1; d < Math.min(parts.length, 5); d++) { if (!levels[d]) levels[d] = new Map(); const k = parts.slice(0, d).join("/"); levels[d].set(k, (levels[d].get(k) || 0) + 1); } }
  const colX = (d) => 8 + d * ((W - 40) / Math.max(1, levels.length - 1 || 1));
  const P = levels.map((m, d) => { const ks = [...m.keys()].slice(0, 30); return ks.map((k, i) => ({ k, n: m.get(k), x: colX(d), y: 6 + (i + 0.5) * ((H - 14) / ks.length) })); });
  for (let d = 1; d < P.length; d++) for (const p of P[d]) { const parentKey = p.k.split("/").slice(0, -1).join("/"); const par = P[d - 1].find((q) => q.k === parentKey) || P[d - 1][0]; if (!par) continue;
    svg(g, "path", { d: "M" + (par.x + 10) + " " + par.y + " H" + (par.x + p.x) / 2 + " V" + p.y + " H" + p.x, fill: "none", stroke: "#3a4a58", "stroke-width": 0.8 }); }
  P.forEach((l, d) => l.forEach((p) => svg(g, "rect", { x: p.x, y: p.y - 2, width: Math.max(6, Math.min(30, Math.sqrt(p.n) * 4)), height: 4, fill: d === 0 ? "#d7af5f" : d === 1 ? "#5f9fd7" : d === 2 ? "#7fbf5f" : "#596168" })));
  $("mapH").innerHTML = "MAP <b>tree</b> d" + maxD + " · n" + S.items.length;
  $("mapH2").textContent = S.sig ? "#" + S.sig.split(":").slice(0, 2).join("") : "";
}
function renderMl() {
  const s = S.snap, it = curItem();
  const modeCls = S.mode === "CMD" ? "cmd" : S.mode === "FILTER" ? "flt" : "";
  $("ml").innerHTML = '<b class="' + modeCls + '">' + S.mode + "</b><span>" + S.focus + (S.center === "view" ? ":vw" : "") + "</span><span>sel " + (S.view.length ? S.sel + 1 : 0) + "/" + S.view.length + "</span>" +
    "<span>✓" + (s ? s.sel : 0) + "</span>" + (S.filter ? '<span class="m">/' + esc(clip(S.filter, 16)) + "/</span>" : "") + (s && s.set.rn ? '<span class="y">ρn⊂' + (s.set.rnScope === "everywhere" ? "str" : "txt") + "</span>" : "") +
    (s && s.set.split ? "<span>pk⇣" + s.set.splitMB + "M</span>" : "") + (S.rec ? '<span class="r">REC ● "' + S.rec + "</span>" : "") + (S.pend ? '<span class="y">' + esc(S.pend) + "…</span>" : "") +
    (s && s.busy ? '<span class="g">⟳ ' + esc(clip(s.task, 50)) + " " + Math.round(s.progress) + "%</span>" : "") + '<span class="sp"></span>' +
    (it ? "<span>" + esc(clip(it.path, 34)) + "</span>" : "") + "<span>utf-8</span><span>" + (s ? esc(s.set.model.replace("claude-", "")) : "–") + "</span><span>v" + (s ? s.v : "?") + "</span>";
}
function renderCl() {
  if (S.mode === "CMD" || S.mode === "FILTER") return;
  $("pr").textContent = "";
  $("msg").textContent = S.msg || (S.site ? "" : ":o <url> to start · F1 help");
  $("msg").className = S.msgKind;
}
// ── overlays: help, log, ai, lists ──
function overlay(title, text) { S.ovl = true; $("ovlT").textContent = title; $("ovlB").textContent = text; $("ovl").hidden = false; sendBounds(); }
function closeOverlay() { if (!S.ovl) return false; S.ovl = false; $("ovl").hidden = true; sendBounds(); return true; }
const HELP = `ASSET//RIPPER cockpit — keys & commands

NORMAL MODE
  :            command line          /       filter (regex) the AST list
  j k ↓ ↑      move                  gg G    top / bottom    PgUp PgDn  page
  ⏎            load file into HX / H(x) / SPEC / DEP          x  tick / untick
  n N          next / previous flagged file                   ] [  hex ±0x100
  v            centre: operator graph ⇄ live site (VW)        o  :o (open)
  r            reload site               Tab  cycle focus     Esc  close / normal
  q<r> … q     record commands into register r (q w e)        @<r>  replay
  ^\`           from the live site back to the console (F-keys work there too)

F-KEYS  F1 ? · F2 ast · F3 net · F4 Φ scan · F5 explore · F6 deep scan · F7 ρn rename
        F8 pack zip · F9 tree · F10 ai · F11 view ⇄ ops · F12 cancel

COMMANDS
  :o <url|n>         open target (n = recent #)      :r  reload     :b :f  back / fwd
  :s [deep|nodeep]   scan page                       :dp [t]  deep scan (t = turbo)
  :xpl [pN] [noplay] explore N pages                 :Φ [names…]  flag scan (names: comma list)
  :ρn "A">"B" [str] [paths]   rename names (str = everywhere in code, paths = rename files)
  :ρn off            stop renaming                    :pk [sN|s0] [replay] [pub]  zip (sN = split N MB; replay = recorded API/socket
                     answers; pub = publish-ready: relative links, index.html/404.html/.nojekyll/PUBLISH.txt, no service worker)
  :set record_replay on   record API / XHR / WebSocket answers for offline replay (saved: from page load)
  :wb missing        restore files the site no longer serves (404) from the Wayback Machine
  :wb 2023-05        rip the archived version of the page from that date → _wayback/<date>/
  :memdump [heap]    Emscripten / Unity: in-memory files → _runtime/fs/ (heap: carve PNG/OGG/WAV/GLB/ZIP)
  :bot 5m · :bot 30s play the game to catch lazily loaded files (Play, canvas grid, keys, menus) · :bot stop
  :bot ai 5m [ok]    Claude picks the moves from screenshots (shows the cost estimate; add ok to start)
  :frames            cross-origin frames (origin, size, files) · their files are in the list (src xf)
  :o frame <n>       open frame n's page as the target
  :mobile on|off [iphone|pixel|ipad] [portrait|landscape]   load this site as a phone/tablet (UA, touch, viewport; per site)
  :gpu on|off        capture WebGL textures + shaders → _gpu/ (saved: on from page start next load)
  :pc                PlayCanvas: config.json + scenes → every asset, labelled type:name
  :aa                Unity Addressables: catalog groups + keys, fetch + unpack every bundle
  :src               source maps → original files under _src/ (zip: :set zip_src on)
  :gal [single|folder]  asset gallery (offline html: thumbnails, audio, fonts, 3D, filters)
  :unpack [rx]       unpack bundles → virtual files (Unity · ticked, or files matching rx)
  :sa                standalone html                  :tr [formal|svg|html|txt|ansi]  tree map
  :sel <q|all|none|flag|tN>   tick files (only matches)     :x  tick / untick current
  :sort scr|path|size|type|src       :rx <regex>  same as /
  :set <opt> on|off  deep stealth turbo live capture monitor offline unpack manifest strip_links
                     strip_domains split_zip press_play stay_in_folder fullscreen_button
  :set <field>=<v>   split=30 agents=24 pages=25 model=haiku|opus names=A,B key=sk-…
  :ai <question>     ask Claude (needs key: :set key=…)        :ai? last answer
  :log               activity log      :ls [q]  list files     :Φ? [path]  flag findings
  :panel             classic in-page panel      :dt  site dev tools      :dl  downloads folder
  :ui classic        switch to the classic UI   :c  cancel     :h  this help

PANES  slots 1-3 = centre bottom row, 4-7 = right column (top→bottom)
  :pane              show slots                 :pane <1-7> <type>   put a pane in a slot (swaps)
                     types: hx ent dep net pkt reg map · img mdl aud fnt          :pane reset
  :layout save|load|rm <name>   :layout ls      (layouts, slots and "q "w "e macros persist)
  IMG  wheel/+ - zoom · drag pan · 0 fit · 1 1:1 · dblclick fit · hover = x,y #rgb α   :img [1|<z>]
  MDL  drag orbit · wheel zoom · w wireframe · f reframe              :mdl wire|reset
  AUD  click seek · space ▶/‖ · h l ∓5s          :au [p|stop|<sec>|+n|-n]
  FNT  name table + samples                       :fnt <sample text>
  (pane keys work while that pane has focus: Tab / click)
`;
// ── commands ──
function parseArgs(s) { const out = []; s.replace(/"([^"]*)"|(\S+)/g, (m, q, w) => out.push(q != null ? q : w)); return out; }
const OPTS = ["deep", "stealth", "turbo", "live", "capture", "monitor", "offline", "unpack", "manifest", "strip_links", "strip_domains", "split_zip", "press_play", "stay_in_folder", "fullscreen_button", "zip_src", "wayback", "record_replay", "capture_gpu", "publish"];
async function exec(line) {
  line = String(line || "").trim();
  if (!line) return;
  if (S.rec && !/^:?q$/.test(line)) S.regs[S.rec].push(line);
  if (S.hist[S.hist.length - 1] !== line) S.hist.push(line);
  if (S.hist.length > 200) S.hist.shift();
  if (line.startsWith("/")) return setFilter(line.slice(1));
  const body = line.replace(/^:/, ""), sp = body.indexOf(" "), cmd = (sp < 0 ? body : body.slice(0, sp)).toLowerCase(), rest = sp < 0 ? "" : body.slice(sp + 1).trim(), a = parseArgs(rest);
  switch (cmd) {
    case "wb": case "wayback": if (!a[0]) return say(":wb missing · :wb <2023-05> · :set wayback on (404s → archive.org)", "err"); return run("wayback", a[0] === "missing" ? { action: "missing" } : { action: "version", date: a[0] });
    case "memdump": case "mem": return run("memory_dump", a.includes("heap") ? { heap: true } : a.includes("noheap") ? { heap: false } : {});
    case "bot": {
      if (a[0] === "stop") { await call("cancel"); return say("bot stopped", "err"); }
      const ai = a[0] === "ai", m = (a.find((x) => /^\d+(\.\d+)?(m|s)?$/.test(x)) || "5m"), minutes = /s$/.test(m) ? parseFloat(m) / 60 : parseFloat(m);
      const t = await run("auto_play", { minutes, ai, confirmed: ai && a.includes("ok") });
      if (t && /^estimate:/.test(t)) return overlay("BOT · AI mode", t.replace(/^estimate: /, "") + "\n\n:bot ai " + m + " ok   starts it");
      return;
    }
    case "frames": case "fr": {
      const list = await AR.frames();
      if (!list || !list.length) return say("no cross-origin frames on this page", "err");
      return overlay("FRAMES · " + list.length + " cross-origin", list.map((f) => lpad(f.n, 2) + "  " + pad(f.origin, 34) + lpad((f.w || 0) + "×" + (f.h || 0), 10) + lpad(f.count, 6) + " files  " + (f.title || "") + "\n    " + f.url).join("\n") + "\n\n:o frame <n>  opens that frame's page as the target");
    }
    case "o": case "open": {
      if (a[0] === "frame") { const list = await AR.frames(); const f = (list || []).find((x) => x.n === +a[1]); if (!f) return say(":o frame <n> · see :frames", "err"); AR.go(f.url); return say("» open frame " + f.n + " · " + f.url); } const n = +rest; const url = Number.isInteger(n) && n > 0 && S.recent[n - 1] ? S.recent[n - 1].url : rest; if (!url) return say(":o <url|n>", "err"); AR.go(url); say("» open " + url); return; }
    case "r": case "reload": return AR.nav("reload");
    case "b": case "back": return AR.nav("back");
    case "f": case "fwd": return AR.nav("forward");
    case "home": return AR.nav("home");
    case "s": case "scan": return run("scan_page", a[0] === "deep" ? { deep: true } : a[0] === "nodeep" ? { deep: false } : {});
    case "dp": return run("scan_page", { deep: true, turbo: a.includes("t") || a.includes("turbo") });
    case "xpl": case "explore": { const p = a.find((x) => /^p\d+$/.test(x)); return run("explore_site", Object.assign({}, p ? { max_pages: +p.slice(1) } : {}, a.includes("noplay") ? { press_play: false } : a.includes("play") ? { press_play: true } : {})); }
    case "φ": case "phi": case "fl": case "flag": return run("flag_files", rest ? { names: rest } : {});
    case "φ?": case "phi?": case "fl?": { const t = await run("get_flags", rest ? { path: rest } : (curItem() && curItem().fc ? { path: curItem().path } : {})); if (t) overlay("Φ " + (rest || (curItem() && curItem().fc ? curItem().path : "report")), t); return; }
    case "ρn": case "rn": case "rename": {
      if (a[0] === "off") { await call("setField", "rn", ""); return say("ρn off", "ok"); }
      const m = /"([^"]+)"\s*>\s*"([^"]+)"/.exec(rest) || /^(.+?)\s*>\s*(.+?)(?:\s+(?:str|paths))*$/.exec(rest);
      if (!m) return say(':ρn "Old Name">"New Name" [str] [paths]', "err");
      return run("set_rename", { names: m[1].trim(), to: m[2].trim(), everywhere: /\bstr\b/.test(rest), files: /\bpaths\b/.test(rest) });
    }
    case "pk": case "zip": case "w": { const sN = a.find((x) => /^s\d+$/.test(x)); return run("download_zip", Object.assign(sN ? { split_mb: +sN.slice(1) } : {}, a.includes("replay") ? { replay: true } : {}, a.includes("pub") ? { publish: true } : {})); }
    case "sa": return run("download_standalone", {});
    case "mobile": case "mob": {
      if (!/^(on|off)$/.test(a[0] || "")) return say(":mobile on|off [iphone|pixel|ipad] [portrait|landscape]", "err");
      const r = await AR.mobile({ on: a[0] === "on", device: a.find((x) => /^(iphone|pixel|ipad)$/.test(x)), orient: a.find((x) => /^(portrait|landscape)$/.test(x)) });
      if (!r || r.error) return say("mobile: " + ((r && r.error) || "failed"), "err");
      return say(r.off ? "▭ desktop · " + r.host : "📱 " + r.name + " " + r.orient + " " + r.w + "×" + r.h + " · " + r.host + " (remembered)", "ok");
    }
    case "gpu": if (!/^(on|off)$/.test(a[0] || "")) return say(":gpu on|off", "err"); return run("set_option", { name: "capture_gpu", on: a[0] === "on" });
    case "pc": case "playcanvas": { const t = await run("playcanvas_project", {}); if (t) overlay("PC · PlayCanvas project", t.replace(/^log: .*\n/gm, "")); return; }
    case "aa": { const t = await run("unity_addressables", {}); if (t) overlay("AA · Unity Addressables", t.replace(/^log: .*\n/gm, "")); return; }
    case "src": case "srcmap": return run("rebuild_sources", {});
    case "gal": case "gallery": return run("download_gallery", a[0] ? { format: a[0] } : {});
    case "unpack": case "up": return run("unpack_files", rest ? { paths: S.items.filter((x) => new RegExp(rest, "i").test(x.path)).map((x) => x.path) } : {});
    case "tr": case "tree": return run("download_tree", a[0] ? { format: a[0] } : {});
    case "sel": case "select": {
      if (!rest || rest === "all") return run("select_files", { action: "select" });
      if (rest === "none") return run("select_files", { action: "deselect" });
      if (rest === "flag" || rest === "flagged") return run("select_files", { action: "only", flagged: true });
      return run("select_files", { action: "only", query: rest });
    }
    case "x": { const it = curItem(); if (!it) return; return run("select_files", { action: it.ck ? "deselect" : "select", paths: [it.path] }); }
    case "sort": if (["scr", "path", "size", "type", "src"].includes(a[0])) { S.sort = a[0]; rebuildView(); renderAst(); return say("σ " + a[0]); } return say(":sort scr|path|size|type|src", "err");
    case "rx": return setFilter(rest);
    case "set": {
      const kv = /^(\w+)\s*=\s*(.*)$/.exec(rest);
      if (kv) {
        const k = kv[1].toLowerCase(), v = kv[2].trim();
        const map = { split: "splitMB", agents: "agents", pages: "exMax", names: "flagNames", key: "key", model: "model", tree: "treeFmt" };
        if (k === "model") { const r = await call("setField", "model", /opus/i.test(v) ? "claude-opus-5-5" : "claude-haiku-5-5"); return say(String(r), "ok"); }
        if (k === "split") await run("set_option", { name: "split_zip", on: +v > 0 });
        if (map[k]) { const r = await call("setField", map[k], v); return say(String(r), "ok"); }
        if (k === "ui") { AR.setUi(v); return; }
        return say("unknown field " + k, "err");
      }
      const [name, onoff] = a;
      if (name === "rip") { AR.rip(onoff !== "off"); return say("rip " + (onoff !== "off" ? "on" : "off")); }
      if (!OPTS.includes(name)) return say(":set " + OPTS.join("|") + " on|off", "err");
      return run("set_option", { name, on: onoff !== "off" });
    }
    case "ai": {
      if (!rest) return say(":ai <question>", "err");
      say("» ai … " + clip(rest, 60));
      const t = await call("ask", rest);
      S.lastAi = typeof t === "string" ? t : JSON.stringify(t);
      overlay("AI · " + clip(rest, 60), S.lastAi); return say("« ai · esc to close", "ok");
    }
    case "ai?": return overlay("AI · last answer", S.lastAi || "—");
    case "log": return overlay("LOG · " + S.logs.length + " lines", S.logs.map((l) => l.ts + "  " + l.msg).join("\n") || "—");
    case "ls": { const q = rest ? new RegExp(rest, "i") : null; return overlay("LS " + (rest || ""), S.items.filter((x) => !q || q.test(x.path)).map((x) => pad(x.t, 4) + lpad(fmtB(x.size), 7) + "  " + pad(SRC[x.src] || x.src, 3) + pad(x.fc || "·", 10) + x.path).join("\n")); }
    case "panel": { const r = await call("panel"); return say("classic panel " + (r === true ? "shown (v to see it)" : "hidden")); }
    case "dt": return AR.devtools();
    case "dl": return AR.downloads();
    case "ui": return AR.setUi(a[0] || "classic");
    case "c": case "cancel": await call("cancel"); return say("^c cancelled", "err");
    case "h": case "help": case "?": return overlay("HELP", HELP);
    case "pane": return cmdPane(a);
    case "layout": case "lay": return cmdLayout(a);
    case "au": return cmdAu(a);
    case "mdl": return cmdMdl(a);
    case "img": if (a[0] === "1") return imgSet(1); if (/^\d+(\.\d+)?$/.test(a[0] || "")) return imgSet(+a[0]); IMG.fit = true; return renderImg();
    case "fnt": if (rest) { FNT.sample = rest; renderFnt(); } return;
    case "q": if (S.rec) { const r = S.rec; S.rec = null; saveRegs(); renderReg(); renderMl(); return say('recorded "' + r + " · " + S.regs[r].length + " cmd"); } return;
    default: return say("E492: not a command: " + cmd, "err");
  }
}
function setFilter(src) {
  S.filter = src || "";
  try { S.rx = src ? new RegExp(src, "i") : null; } catch { S.rx = null; return say("bad regex /" + src + "/", "err"); }
  S.sel = 0; S.top = 0; rebuildView(); renderAst(); renderMl(); renderReg();
  say(src ? "/" + src + "/ · " + S.view.length + " match" : "filter cleared");
}
async function play(r) {
  const list = S.regs[r] || [];
  if (!list.length) return say('register "' + r + " empty", "err");
  say("@" + r + " · " + list.length + " cmd");
  for (const c of list) await exec(c);
}
// ── command line ──
function openCmd(prefix) {
  S.mode = prefix.startsWith("/") ? "FILTER" : "CMD";
  const inp = $("cmd");
  $("msg").textContent = ""; $("pr").textContent = prefix[0];
  inp.hidden = false; inp.value = prefix.slice(1); S.histI = S.hist.length;
  inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
  renderMl();
}
function closeCmd() { const inp = $("cmd"); inp.hidden = true; inp.blur(); S.mode = "NORMAL"; renderMl(); renderCl(); }
$("cmd").addEventListener("input", () => { if (S.mode === "FILTER") setFilter($("cmd").value); });
$("cmd").addEventListener("keydown", (e) => {
  const inp = $("cmd");
  if (e.key === "Escape") { e.preventDefault(); closeCmd(); return; }
  if (e.key === "Enter") { e.preventDefault(); const line = $("pr").textContent + inp.value; closeCmd(); exec(line); return; }
  if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); S.histI = Math.max(0, Math.min(S.hist.length, S.histI + (e.key === "ArrowUp" ? -1 : 1))); const h = S.hist[S.histI]; inp.value = h ? h.replace(/^[:/]/, "") : ""; return; }
  if (e.key === "Backspace" && !inp.value) { e.preventDefault(); closeCmd(); return; }
  if (e.key === "Tab") { e.preventDefault(); const w = inp.value; const all = ["open", "reload", "scan", "dp", "xpl", "phi", "ρn", "pk", "sa", "tr", "sel", "sort", "set", "ai", "log", "ls", "panel", "help", "cancel", "ui", "pane", "layout", "au", "mdl", "img", "fnt", "unpack", "gal", "src", "aa", "pc", "gpu", "mobile", "frames", "bot", "memdump", "wb"]; const m = all.find((c) => c.startsWith(w)); if (m) inp.value = m + " "; return; }
});
// ── keys ──
function fkey(k) {
  switch (k) {
    case "F1": return exec(":h");
    case "F2": S.focus = "ast"; renderFocus(); return;
    case "F3": S.focus = "net"; renderFocus(); return say("NET · " + S.feed.length + " events");
    case "F4": return exec(":Φ");
    case "F5": return exec(":xpl");
    case "F6": return exec(":dp");
    case "F7": { const n = S.snap && S.snap.set.flagNames ? S.snap.set.flagNames.split(",")[0].trim() : ""; return openCmd(':ρn "' + n + '">"'); }
    case "F8": return exec(":pk");
    case "F9": return exec(":tr");
    case "F10": return openCmd(":ai ");
    case "F11": return toggleCenter();
    case "F12": case "^c": return exec(":c");
    case "^`": return toggleCenter();
  }
}
function toggleCenter() { S.center = S.center === "view" ? "ops" : "view"; renderCenter(); renderMl(); if (S.center === "view") setTimeout(() => AR.focusSite(), 30); }
const PANES = ["ast", "hm", "q", "ctr", "hx", "ent", "dep", "net", "pkt", "reg", "map"];
function renderFocus() { document.querySelectorAll(".p").forEach((p) => p.classList.toggle("focus", p.dataset.pane === S.focus)); renderMl(); }
document.addEventListener("keydown", (e) => {
  if (S.mode === "CMD" || S.mode === "FILTER") return;
  const k = e.key;
  if (/^F([1-9]|1[0-2])$/.test(k)) { e.preventDefault(); return fkey(k); }
  if (e.ctrlKey && k === "`") { e.preventDefault(); return fkey("^`"); }
  if (e.ctrlKey && k.toLowerCase() === "c") { e.preventDefault(); return exec(":c"); }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === "Escape") { if (!closeOverlay()) { S.pend = ""; renderMl(); } return; }
  if (S.pend) {
    const p = S.pend; S.pend = "";
    if (p === "g" && k === "g") return move(0, 0);
    if (p === "g" && k === "?") return exec(":h");
    if (p === "q" && /^[qwe]$/.test(k)) { S.rec = k; S.regs[k] = []; renderReg(); renderMl(); return say('recording "' + k + " · q to stop"); }
    if (p === "@" && /^[qwe]$/.test(k)) return play(k);
    renderMl(); return;
  }
  if (typeof paneKey === "function" && paneKey(k, e)) { e.preventDefault(); return; }
  e.preventDefault();
  switch (k) {
    case ":": return openCmd(":");
    case "/": return openCmd("/");
    case "j": case "ArrowDown": return move(1);
    case "k": case "ArrowUp": return move(-1);
    case "PageDown": return move(rowsFit($("ast")) - 3);
    case "PageUp": return move(-(rowsFit($("ast")) - 3));
    case "G": return move(0, S.view.length - 1);
    case "g": case "q": case "@": if (k === "q" && S.rec) return exec(":q"); S.pend = k; renderMl(); return;
    case "Enter": if (curItem()) { S.cur = curItem().path; loadFile(S.cur); } return;
    case "x": return exec(":x");
    case "v": return toggleCenter();
    case "o": return openCmd(":o ");
    case "r": return exec(":r");
    case "?": return exec(":h");
    case "n": case "N": { const d = k === "n" ? 1 : -1; for (let i = S.sel + d; i >= 0 && i < S.view.length; i += d) if (S.view[i].fc) return move(0, i); return say("no more flagged files"); }
    case "]": if (S.bytes) { S.hxOff = Math.min(Math.max(0, S.bytes.length - 8), S.hxOff + 256); renderHx(); } return;
    case "[": if (S.bytes) { S.hxOff = Math.max(0, S.hxOff - 256); renderHx(); } return;
    case "Tab": { const P = ["ast", "hm", "q", "ctr"].concat(S.slots || []); S.focus = P[(P.indexOf(S.focus) + (e.shiftKey ? P.length - 1 : 1)) % P.length]; return renderFocus(); }
  }
});
$("ast").addEventListener("click", (e) => { const r = e.target.closest("[data-i]"); if (r) { move(0, +r.dataset.i); } });
$("ast").addEventListener("wheel", (e) => { move(e.deltaY > 0 ? 3 : -3); e.preventDefault(); }, { passive: false });
document.querySelectorAll(".p").forEach((p) => p.addEventListener("mousedown", () => { S.focus = p.dataset.pane; renderFocus(); }));
// ── app events ──
AR.onState((st) => {
  const was = S.site;
  S.site = !!st.site; S.url = st.url || ""; S.loading = !!st.loading; S.mobile = st.mobile || null;
  if (S.site && !was) { S.feed = []; S.feedSeq = 0; S.logs = []; S.logN = 0; S.sig = ""; S.refs = null; S.refsSig = ""; S.bytes = null; S.spec = null; S.center = S.center || "ops"; }
  if (!S.site) { S.snap = null; S.items = []; S.view = []; }
  renderAll();
});
AR.onRecent((list) => { S.recent = list || []; if (!S.site) renderCenter(); });
AR.onToast((m) => say(m.text, m.kind === "err" ? "err" : ""));
AR.onDownload((d) => say(d.state === "completed" ? "⇣ saved " + d.path : "⇣ " + d.state + " " + d.name, d.state === "completed" ? "ok" : "err"));
AR.onFocusUrl(() => openCmd(":o "));
AR.onKey((k) => { if (/^F/.test(k.key)) fkey(k.key); else if (k.key === "`") fkey("^`"); });
AR.settings().then((s) => { S.recent = s.recent || []; S.downloads = s.downloads; renderAll(); });
renderFk(); renderFocus(); renderAll(); renderHx(); renderEnt(); renderSpec(); renderDep();
say(":o <url> to start · F1 help");
