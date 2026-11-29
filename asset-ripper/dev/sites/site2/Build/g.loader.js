window.createUnityInstance = async (c, cfg) => {
  const t = async u => await (await fetch(u)).arrayBuffer();
  const s = document.createElement('script'); s.src = cfg.frameworkUrl; await new Promise(r => { s.onload = r; document.body.appendChild(s); });
  const data = new Uint8Array(await t(cfg.dataUrl)); const wasm = await WebAssembly.compile(await t(cfg.codeUrl));
  window.unityResult = { fw: window.fwLoaded, dataMagic: String.fromCharCode(...data.subarray(0, 15)), wasm: !!wasm }; return { SetFullscreen: (v) => { window.fsCalled = v; } };
};