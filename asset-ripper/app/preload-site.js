// Runs at the very start of every page in the site view: puts the asset-ripper into the page itself
// (the main world), so its live-capture hooks are in place before the site's own scripts run.
const { ipcRenderer, webFrame } = require("electron");
const src = ipcRenderer.sendSync("ar:src");
if (src) webFrame.executeJavaScript("window.__arApp = true;\n" + src).catch(() => {});
