// The toolbar/start page talks to the app through this small, fixed set of functions.
const { contextBridge, ipcRenderer } = require("electron");
const on = (ch) => (cb) => ipcRenderer.on(ch, (e, d) => cb(d));
contextBridge.exposeInMainWorld("ar", {
  go: (url) => ipcRenderer.send("ar:go", String(url || "")),
  nav: (what) => ipcRenderer.send("ar:nav", what),
  panel: () => ipcRenderer.send("ar:panel"),
  rip: (on) => ipcRenderer.send("ar:rip", !!on),
  csp: (on) => ipcRenderer.send("ar:csp", !!on),
  downloads: () => ipcRenderer.send("ar:downloads"),
  reveal: (p) => ipcRenderer.send("ar:reveal", String(p)),
  devtools: () => ipcRenderer.send("ar:devtools"),
  forget: (url) => ipcRenderer.send("ar:forget", String(url)),
  clear: () => ipcRenderer.send("ar:clear"),
  settings: () => ipcRenderer.invoke("ar:settings"),
  call: (method, ...args) => ipcRenderer.invoke("ck:call", method, args),
  bounds: (b) => ipcRenderer.send("ck:bounds", b),
  focusSite: () => ipcRenderer.send("ck:focus-site"),
  setUi: (mode) => ipcRenderer.send("ck:ui", mode),
  ckStore: (patch) => ipcRenderer.invoke("ck:store", patch || null),
  mobile: (cfg) => ipcRenderer.invoke("ck:mobile", cfg || null),
  frames: () => ipcRenderer.invoke("ck:frames"),
  onKey: on("ck:key"),
  onState: on("ar:state"), onRecent: on("ar:recent"), onToast: on("ar:toast"), onDownload: on("ar:download"), onFocusUrl: on("ar:focus-url"),
});
