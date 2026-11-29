// Asset Ripper — desktop app.
// A window with an address bar: enter a link, the site opens in the view below with the asset-ripper panel
// injected at page start (so live capture sees everything from the first request). Downloads are saved to
// ~/Downloads/Asset Ripper/<site>/ without a dialog.
const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, Menu, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");

const TOOLBAR = 46;
const RIPPER_FILE = path.join(__dirname, "asset-ripper.js");
let RIPPER = "";
try { RIPPER = fs.readFileSync(RIPPER_FILE, "utf8"); } catch (e) { console.error("asset-ripper.js missing:", e.message); }

let win = null, view = null, siteSession = null, showingSite = false;
let store = { recent: [], rip: true, bypassCsp: true, ui: "cockpit" };
const cockpit = () => store.ui !== "classic";
let viewBox = { x: 0, y: 0, width: 0, height: 0, visible: false }; // cockpit: where the VIEW pane is
const storePath = () => path.join(app.getPath("userData"), "settings.json");
const loadStore = () => { try { store = Object.assign(store, JSON.parse(fs.readFileSync(storePath(), "utf8"))); } catch {} };
const saveStore = () => { try { fs.mkdirSync(path.dirname(storePath()), { recursive: true }); fs.writeFileSync(storePath(), JSON.stringify(store, null, 1)); } catch {} };

// "example.com" → https://example.com · "localhost:8080" → http://localhost:8080 · keeps file:, http:, https:
function normalizeUrl(input) {
  let s = String(input || "").trim();
  if (!s) return null;
  if (/^(https?|file):/i.test(s)) return s;
  if (/^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/i.test(s)) return "http://" + s;
  if (!/\s/.test(s) && /\.[a-z]{2,}(?:[:/?#]|$)/i.test(s)) return "https://" + s;
  return "https://" + s.replace(/\s+/g, "");
}
// Electron falls back to the home folder when there's no Downloads folder: always use <home>/Downloads.
const rootDir = () => { const d = app.getPath("downloads"); return path.join(d === app.getPath("home") ? path.join(d, "Downloads") : d, "Asset Ripper"); };
const hostOf = (u) => { try { return new URL(u).host.replace(/[^a-z0-9.\-]/gi, "_") || "local"; } catch { return "local"; } };

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }
function state() {
  if (!view) return;
  const wc = view.webContents, nh = wc.navigationHistory;
  send("ar:state", {
    url: showingSite ? wc.getURL() : "", title: showingSite ? wc.getTitle() : "", loading: wc.isLoading(),
    back: showingSite && nh.canGoBack(), forward: showingSite && nh.canGoForward(), rip: store.rip, site: showingSite,
  });
}
function layout() {
  if (!win || !view) return;
  if (cockpit()) {
    view.setBounds({ x: Math.round(viewBox.x), y: Math.round(viewBox.y), width: Math.max(0, Math.round(viewBox.width)), height: Math.max(0, Math.round(viewBox.height)) });
    view.setVisible(showingSite && viewBox.visible);
    return;
  }
  const [w, h] = win.getContentSize();
  view.setBounds({ x: 0, y: TOOLBAR, width: w, height: Math.max(0, h - TOOLBAR) });
}
function showSite(on) {
  showingSite = on;
  if (cockpit()) layout(); else view.setVisible(on);
  if (on && (!cockpit() || viewBox.visible)) view.webContents.focus();
  state();
}
function go(input) {
  const url = normalizeUrl(input);
  if (!url) return;
  showSite(true);
  view.webContents.loadURL(url).catch(() => {});
  store.recent = [{ url, at: Date.now() }, ...store.recent.filter((r) => r.url !== url)].slice(0, 12);
  saveStore();
}
function home() { showSite(false); send("ar:recent", store.recent); }

// Show or hide the panel; open it again if it was closed.
async function togglePanel() {
  if (!showingSite) return;
  const r = await view.webContents.executeJavaScript(`(() => { const h = document.getElementById("__gr_overlay"); if (!h) return null;
    h.style.display = h.style.display === "none" ? "" : "none"; return h.style.display !== "none"; })()`).catch(() => null);
  if (r === null && RIPPER) await view.webContents.executeJavaScript("window.__arApp = true; window.__arHidden = false;\n" + RIPPER).catch(() => {});
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 760, minHeight: 480, backgroundColor: "#0b0c0d", title: "Asset Ripper",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload-shell.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, "shell", cockpit() ? "cockpit.html" : "index.html"));

  siteSession = session.fromPartition("persist:sites");
  view = new WebContentsView({
    webPreferences: { preload: path.join(__dirname, "preload-site.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, session: siteSession, backgroundThrottling: false },
  });
  view.setBackgroundColor("#ffffff");
  win.contentView.addChildView(view);
  view.setVisible(false);
  layout();
  win.on("resize", layout);
  win.on("page-title-updated", (e) => e.preventDefault());

  const wc = view.webContents;
  for (const ev of ["did-start-loading", "did-stop-loading", "did-navigate", "did-navigate-in-page", "page-title-updated"]) wc.on(ev, state);
  wc.on("page-title-updated", (e, title) => win.setTitle((title ? title + " — " : "") + "Asset Ripper"));
  wc.on("did-fail-load", (e, code, desc, url, isMain) => { if (isMain && code !== -3) send("ar:toast", { kind: "err", text: "Couldn't load " + url + " (" + desc + ")" }); });
  // Links that open new windows load in the same view.
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) wc.loadURL(url); return { action: "deny" }; });
  wc.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown") return;
    // cockpit: F1–F12 and Ctrl+` always go to the cockpit, even while you're playing in the VIEW pane
    if (cockpit() && (/^F([1-9]|1[0-2])$/.test(input.key) || (input.control && input.key === "`"))) {
      e.preventDefault(); win.webContents.focus(); send("ck:key", { key: input.key, shift: input.shift, control: input.control }); return;
    }
    const mod = process.platform === "darwin" ? input.meta : input.control;
    if (mod && input.key.toLowerCase() === "l") { e.preventDefault(); win.webContents.focus(); send("ar:focus-url"); }
  });

  // Downloads from the panel (zips, standalone html, reports, tree maps) go straight to the Downloads folder.
  siteSession.on("will-download", (e, item, contents) => {
    const dir = path.join(rootDir(), hostOf(contents.getURL()));
    fs.mkdirSync(dir, { recursive: true });
    let name = item.getFilename() || "download", target = path.join(dir, name), k = 1;
    while (fs.existsSync(target)) { const ext = path.extname(name); target = path.join(dir, path.basename(name, ext) + " (" + k++ + ")" + ext); }
    item.setSavePath(target);
    send("ar:toast", { kind: "info", text: "Saving " + path.basename(target) + "…" });
    item.once("done", (ev, st) => send("ar:download", { state: st, name: path.basename(target), path: target, size: item.getTotalBytes() }));
  });
  // Optional: drop Content-Security-Policy headers so the panel's AI features and blob workers aren't blocked.
  siteSession.webRequest.onHeadersReceived((d, cb) => {
    if (!store.bypassCsp || !d.responseHeaders) return cb({});
    const h = {};
    for (const [k, v] of Object.entries(d.responseHeaders)) if (!/^content-security-policy(-report-only)?$/i.test(k)) h[k] = v;
    cb({ responseHeaders: h });
  });
  win.webContents.on("did-finish-load", () => { send("ar:recent", store.recent); state(); });
}

// ── IPC ──
ipcMain.on("ar:src", (e) => { e.returnValue = store.rip ? { src: RIPPER, hidden: cockpit() } : { src: "" }; }); // the site preload asks once per page
// cockpit ↔ the ripper inside the page
const CK_METHODS = new Set(["snap", "run", "bytes", "refs", "cancel", "ask", "panel", "setField"]);
ipcMain.handle("ck:call", async (e, method, args) => {
  if (!CK_METHODS.has(method) || !showingSite) return { noSite: true };
  const js = "(async () => { const a = window.__assetRipper && window.__assetRipper.api; if (!a) return { noRipper: true }; return await a[" + JSON.stringify(method) + "](..." + JSON.stringify(args || []) + "); })()";
  try { return await view.webContents.executeJavaScript(js, true); } catch (err) { return { error: String(err && err.message || err) }; }
});
ipcMain.on("ck:bounds", (e, b) => { viewBox = Object.assign(viewBox, b); layout(); });
ipcMain.on("ck:focus-site", () => { if (showingSite && viewBox.visible) view.webContents.focus(); });
ipcMain.on("ck:ui", (e, mode) => { store.ui = mode === "classic" ? "classic" : "cockpit"; saveStore(); app.relaunch(); app.exit(0); });
ipcMain.on("ar:go", (e, url) => go(url));
ipcMain.on("ar:nav", (e, what) => {
  const wc = view.webContents, nh = wc.navigationHistory;
  if (what === "back" && nh.canGoBack()) nh.goBack();
  else if (what === "forward" && nh.canGoForward()) nh.goForward();
  else if (what === "reload" && showingSite) wc.reload();
  else if (what === "stop") wc.stop();
  else if (what === "home") home();
});
ipcMain.on("ar:panel", () => togglePanel());
ipcMain.on("ar:rip", (e, on) => { store.rip = !!on; saveStore(); state(); if (showingSite) view.webContents.reload(); });
ipcMain.on("ar:csp", (e, on) => { store.bypassCsp = !!on; saveStore(); });
ipcMain.on("ar:downloads", () => { const d = rootDir(); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); });
ipcMain.on("ar:reveal", (e, p) => { if (typeof p === "string" && p.startsWith(rootDir())) shell.showItemInFolder(p); });
ipcMain.on("ar:devtools", () => { if (showingSite) view.webContents.openDevTools({ mode: "detach" }); });
ipcMain.on("ar:forget", (e, url) => { store.recent = store.recent.filter((r) => r.url !== url); saveStore(); send("ar:recent", store.recent); });
// Cockpit layouts, pane slots and q/w/e macro registers, kept across restarts.
ipcMain.handle("ck:store", (e, patch) => {
  store.ck = Object.assign({ slots: null, layouts: {}, regs: {} }, store.ck);
  if (patch && typeof patch === "object") { for (const k of ["slots", "layouts", "regs"]) if (k in patch) store.ck[k] = patch[k]; saveStore(); }
  return store.ck;
});
ipcMain.handle("ar:settings", () => ({ rip: store.rip, bypassCsp: store.bypassCsp, version: app.getVersion(), ui: store.ui, recent: store.recent, downloads: rootDir() }));
ipcMain.on("ar:clear", async () => { await siteSession.clearStorageData(); await siteSession.clearCache(); send("ar:toast", { kind: "info", text: "Cleared cookies, storage and cache for all sites" }); });

function buildMenu() {
  const mac = process.platform === "darwin";
  const t = [
    ...(mac ? [{ role: "appMenu" }] : []),
    { label: "File", submenu: [
      { label: "Open Link…", accelerator: "CmdOrCtrl+L", click: () => { win.webContents.focus(); send("ar:focus-url"); } },
      { label: "Home", accelerator: "CmdOrCtrl+Shift+H", click: home },
      { label: "Open Downloads Folder", accelerator: "CmdOrCtrl+Shift+D", click: () => ipcMain.emit("ar:downloads") },
      { type: "separator" }, mac ? { role: "close" } : { role: "quit" },
    ] },
    { role: "editMenu" },
    { label: "View", submenu: [
      { label: "Reload Site", accelerator: "CmdOrCtrl+R", click: () => showingSite && view.webContents.reload() },
      { label: cockpit() ? "Switch to Classic UI" : "Switch to Cockpit UI", click: () => ipcMain.emit("ck:ui", null, cockpit() ? "classic" : "cockpit") },
      { label: "Force Reload Site", accelerator: "CmdOrCtrl+Shift+R", click: () => showingSite && view.webContents.reloadIgnoringCache() },
      { label: "Back", accelerator: mac ? "Cmd+[" : "Alt+Left", click: () => view.webContents.navigationHistory.canGoBack() && view.webContents.navigationHistory.goBack() },
      { label: "Forward", accelerator: mac ? "Cmd+]" : "Alt+Right", click: () => view.webContents.navigationHistory.canGoForward() && view.webContents.navigationHistory.goForward() },
      { type: "separator" },
      { label: "Show / Hide Ripper Panel", accelerator: "CmdOrCtrl+Shift+P", click: togglePanel },
      { label: "Site Developer Tools", accelerator: cockpit() ? "CmdOrCtrl+Shift+I" : "F12", click: () => ipcMain.emit("ar:devtools") },
      { type: "separator" },
      { label: "Zoom In", accelerator: "CmdOrCtrl+=", click: () => view.webContents.setZoomLevel(view.webContents.getZoomLevel() + 0.5) },
      { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => view.webContents.setZoomLevel(view.webContents.getZoomLevel() - 0.5) },
      { label: "Actual Size", accelerator: "CmdOrCtrl+0", click: () => view.webContents.setZoomLevel(0) },
      { role: "togglefullscreen" },
    ] },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

app.whenReady().then(() => {
  loadStore();
  buildMenu();
  createWindow();
  const arg = process.argv.slice(1).find((a) => /^(https?:\/\/|www\.)/i.test(a)); // "Asset Ripper https://site" opens it directly
  if (arg) win.webContents.once("did-finish-load", () => go(arg));
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
