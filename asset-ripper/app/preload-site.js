// Runs at the very start of every page — and every frame — in the site view: puts the asset-ripper into the page
// itself (the main world), so its live-capture hooks are in place before the site's own scripts run.
// In the cockpit UI the in-page panel stays hidden: the cockpit drives the ripper through its API.
// Inside frames only the small "frame agent" starts; for frames from another origin the main process relays what
// they load to the page's ripper (one list), and fetches their files through the agent (window.__arFrameFetch).
const { ipcRenderer, webFrame, contextBridge } = require("electron");
let isTop = true;
try { isTop = window.top === window; } catch { isTop = false; }
const r = ipcRenderer.sendSync("ar:src");
if (r && r.src) {
  const flags = isTop ? "window.__arApp = true; window.__arHidden = " + (r.hidden ? "true" : "false") + ";\n" : "window.__arApp = true; window.__arFrameAgent = true;\n";
  webFrame.executeJavaScript(flags + r.src).catch(() => {});
}
if (isTop) {
  contextBridge.exposeInMainWorld("__arFrameFetch", (key, url, max) => ipcRenderer.invoke("ar:frame-fetch", String(key), String(url), +max || 0));
  // auto-play bot: real (trusted) clicks / keys and a screenshot of the view, through the app
  contextBridge.exposeInMainWorld("__arInput", (ev) => ipcRenderer.invoke("ar:input", JSON.parse(JSON.stringify(ev || {}))));
  contextBridge.exposeInMainWorld("__arShot", () => ipcRenderer.invoke("ar:shot"));
  // Wayback Machine requests the page's browser would block (CORS): fetched by the app, web.archive.org only
  contextBridge.exposeInMainWorld("__arNetFetch", (url) => ipcRenderer.invoke("ar:net-fetch", String(url)));
}
