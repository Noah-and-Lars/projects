// Runs at the very start of every page in the site view: puts the asset-ripper into the page itself
// (the main world), so its live-capture hooks are in place before the site's own scripts run.
// In the cockpit UI the in-page panel stays hidden: the cockpit drives the ripper through its API.
const { ipcRenderer, webFrame } = require("electron");
const r = ipcRenderer.sendSync("ar:src");
if (r && r.src) webFrame.executeJavaScript("window.__arApp = true; window.__arHidden = " + (r.hidden ? "true" : "false") + ";\n" + r.src).catch(() => {});
