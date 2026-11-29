// Toolbar + start page. Everything goes through window.ar (preload-shell.js).
const $ = (id) => document.getElementById(id);
const url = $("url"), big = $("bigurl");
let lastState = {};

const go = (v) => { v = String(v || "").trim(); if (v) window.ar.go(v); };
$("urlform").addEventListener("submit", (e) => { e.preventDefault(); go(url.value); });
$("goBtn").onclick = () => go(url.value || big.value);
$("bigform").addEventListener("submit", (e) => { e.preventDefault(); go(big.value); });
$("back").onclick = () => window.ar.nav("back");
$("fwd").onclick = () => window.ar.nav("forward");
$("reload").onclick = () => window.ar.nav(lastState.loading ? "stop" : "reload");
$("home").onclick = () => window.ar.nav("home");
$("panel").onclick = () => window.ar.panel();
$("dl").onclick = $("dl2").onclick = () => window.ar.downloads();
$("dt").onclick = () => window.ar.devtools();
$("clear").onclick = () => window.ar.clear();
$("rip").onchange = (e) => { $("ripOpt").checked = e.target.checked; window.ar.rip(e.target.checked); };
$("ripOpt").onchange = (e) => { $("rip").checked = e.target.checked; window.ar.rip(e.target.checked); };
$("cspOpt").onchange = (e) => window.ar.csp(e.target.checked);
url.addEventListener("focus", () => url.select());
url.addEventListener("keydown", (e) => { if (e.key === "Escape") { url.value = lastState.url || ""; url.blur(); } });

$("mobile").onchange = (e) => { const [device, orient] = e.target.value.split(":"); window.ar.mobile(device ? { on: true, device, orient: orient || "portrait" } : { on: false }); };
$("frames").onchange = (e) => { if (e.target.value) window.ar.go(e.target.value); e.target.value = ""; };
window.ar.onState((s) => {
  const fr = s.frames || [], sel = $("frames");
  sel.hidden = !fr.length;
  if (document.activeElement !== sel) sel.replaceChildren(new Option("frames (" + fr.length + ")", ""), ...fr.map((f) => new Option("#" + f.n + " " + f.origin + " · " + f.count + " files", f.url)));
  if (document.activeElement !== $("mobile")) $("mobile").value = s.mobile ? s.mobile.device + (s.mobile.orient === "landscape" ? ":landscape" : "") : "";
  lastState = s;
  if (document.activeElement !== url) url.value = s.url || "";
  $("back").disabled = !s.back;
  $("fwd").disabled = !s.forward;
  $("reload").textContent = s.loading ? "✕" : "↻";
  $("reload").title = s.loading ? "Stop" : "Reload (Ctrl+R)";
  $("spin").hidden = !s.loading;
  $("rip").checked = $("ripOpt").checked = s.rip;
  $("panel").disabled = !s.site || !s.rip;
  $("start").hidden = !!s.site;
  if (!s.site) setTimeout(() => big.focus(), 0);
});
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
window.ar.onRecent((list) => {
  const box = $("recent");
  box.replaceChildren();
  if (!list || !list.length) { const d = document.createElement("div"); d.className = "empty"; d.textContent = "-- nothing yet --"; box.append(d); return; }
  for (const r of list) {
    const row = document.createElement("div"), b = document.createElement("b"), sp = document.createElement("span"), x = document.createElement("button");
    row.className = "rec"; row.title = r.url;
    b.textContent = r.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
    sp.textContent = ago(r.at);
    x.textContent = "×"; x.title = "Remove from recent";
    x.onclick = (e) => { e.stopPropagation(); window.ar.forget(r.url); };
    row.onclick = () => go(r.url);
    row.append(b, sp, x);
    box.append(row);
  }
});
let toastTimer = 0;
const toast = (text, kind, onclick) => {
  const t = $("toast");
  t.hidden = false; t.textContent = text; t.className = "toast " + (kind || ""); t.onclick = onclick || null;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, kind === "info" ? 4000 : 12000);
};
window.ar.onToast((m) => toast(m.text, m.kind));
window.ar.onDownload((d) => {
  if (d.state === "completed") toast("✓ saved " + d.name + "  ↗", "", () => window.ar.reveal(d.path));
  else toast("download " + d.state + ": " + d.name, "err");
});
window.ar.onFocusUrl(() => { if (lastState.site) { url.focus(); url.select(); } else big.focus(); });
window.ar.settings().then((s) => { $("ver").textContent = "v" + s.version; $("cspOpt").checked = s.bypassCsp; $("rip").checked = $("ripOpt").checked = s.rip; });
