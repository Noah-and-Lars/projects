/*  Asset Ripper 2 — paste into the DevTools console of a page.
 *
 *  Features
 *   • Scan: loaded resources, DOM/CSS references, recursive deep scan of JS/JSON/CSS/HTML
 *   • Live capture: new network requests, blob: URLs, and (optionally) response bodies
 *   • Engine detection (Unity, Godot, Construct, Phaser, Pixi, Three, Babylon, PlayCanvas, Cocos, …)
 *   • Preview: images, audio, video, fonts, text/JSON, glTF/GLB (with embedded textures), Unity bundles, hex
 *   • ZIP export: offline-ready URL rewriting, local server scripts, manifest with SHA-256,
 *     unpacking of Unity .data / Emscripten packages / GLB textures, ZIP64, stream-to-disk
 *   • Standalone single HTML: universal virtual-filesystem packer, dedicated Unity packers, simple inliner
 *   • Extras: copy URL list, curl script, canvas screenshot
 */
(async () => {
  "use strict";

  // ───────────────────────────── bootstrap ─────────────────────────────
  if (window.__assetRipper && typeof window.__assetRipper.destroy === "function") {
    try { window.__assetRipper.destroy(); } catch {}
  }
  document.getElementById("__gr_overlay")?.remove();

  // Native references, taken before we hook anything.
  const nativeCreateURL = URL.createObjectURL.bind(URL);
  const nativeRevokeURL = URL.revokeObjectURL.bind(URL);

  // ───────────────────────────── constants ─────────────────────────────
  const SKIP = /google-analytics|googletagmanager|doubleclick|facebook\.(net|com)|adservice|googleadservices|googlesyndication|amazon-adsystem|adnxs|sentry|hotjar|cloudflareinsights|clarity\.ms|newrelic|nr-data|segment\.(io|com)|mixpanel|intercom|tiktok|bat\.bing|quantserve|scorecardresearch|criteo|taboola|outbrain|pubmatic|rubiconproject|moatads|imasdk/i;
  const ASSET_EXT = "glb|gltf|fbx|obj|mtl|bin|dae|stl|png|jpe?g|webp|gif|avif|svg|ktx2?|basis|dds|hdr|exr|mp3|ogg|oga|opus|wav|m4a|aac|flac|mp4|webm|woff2?|ttf|otf|fnt|wasm|m?js|css|json|xml|txt|atlas|skel|spine|tmx|tsx|csv|data|pck|unityweb|unity3d|bundle|assetbundle|br|gz|swf|zip|glsl|frag|vert|wgsl";
  const TEXT_EXT = /^(html?|css|m?js|cjs|json|xml|svg|txt|atlas|gltf|csv|tsv|glsl|frag|vert|wgsl|md|ini|cfg|ya?ml|plist|fnt|tmx|tsx|mtl|obj)$/;
  const NO_COMPRESS = /^(png|jpe?g|webp|gif|avif|mp3|ogg|oga|opus|m4a|aac|mp4|webm|woff2?|br|gz|zip|7z|rar|ktx2|basis|unityweb|swf)$/;
  const COMPRESSED_SUFFIX = /^(br|gz|unityweb)$/;
  const CAPTURE_BUDGET = 768 * 1048576;
  const CAPTURE_PER_FILE = 200 * 1048576;
  const PREVIEW_LIMIT = 64 * 1048576;
  const MIME = {
    html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", cjs: "text/javascript",
    json: "application/json", xml: "application/xml", txt: "text/plain", svg: "image/svg+xml", wasm: "application/wasm",
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", avif: "image/avif",
    ktx2: "image/ktx2", mp3: "audio/mpeg", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", wav: "audio/wav",
    m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac", mp4: "video/mp4", webm: "video/webm",
    woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf",
    glb: "model/gltf-binary", gltf: "model/gltf+json", swf: "application/x-shockwave-flash",
  };
  const MIME_EXT = {};
  for (const [e, m] of Object.entries(MIME)) if (!MIME_EXT[m]) MIME_EXT[m] = e;
  Object.assign(MIME_EXT, { "image/jpeg": "jpg", "text/javascript": "js", "application/javascript": "js", "audio/mpeg": "mp3", "text/html": "html", "audio/x-wav": "wav" });

  // ───────────────────────────── utilities ─────────────────────────────
  const enc = new TextEncoder();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmtBytes = (b) => b == null ? "?" : b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : b < 1073741824 ? (b / 1048576).toFixed(1) + " MB" : (b / 1073741824).toFixed(2) + " GB";
  const escScript = (code) => String(code).replace(/<\/(script)/gi, "<\\/$1");
  const escJson = (json) => json.replace(/</g, "\\u003c");
  const shQuote = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
  const isHttp = (u) => /^https?:/i.test(u);
  const baseName = (u) => { const p = String(u).split(/[?#]/)[0]; return p.slice(p.lastIndexOf("/") + 1); };

  const extOf = (url) => {
    const m = baseName(url).match(/\.([a-z0-9]{1,10})$/i);
    return m ? m[1].toLowerCase() : "";
  };
  // "game.wasm.br" → "wasm"
  const innerExtOf = (url) => {
    const name = baseName(url);
    const parts = name.toLowerCase().split(".");
    if (parts.length > 2 && COMPRESSED_SUFFIX.test(parts[parts.length - 1])) return parts[parts.length - 2];
    return parts.length > 1 ? parts[parts.length - 1] : "";
  };
  const classify = (ext) =>
    /^(glb|gltf|fbx|obj|mtl|dae|stl)$/.test(ext) ? "3D Model"
    : /^(png|jpe?g|webp|gif|svg|ktx2?|basis|dds|hdr|exr|avif)$/.test(ext) ? "Texture"
    : /^(mp3|ogg|oga|opus|wav|m4a|aac|flac)$/.test(ext) ? "Audio"
    : /^(mp4|webm)$/.test(ext) ? "Video"
    : /^(woff2?|ttf|otf|fnt)$/.test(ext) ? "Font"
    : /^(data|unityweb|unity3d|bundle|assetbundle|wasm|pck|swf|bin|br|gz)$/.test(ext) ? "Bundle / Binary"
    : /^(m?js|cjs)$/.test(ext) ? "Script"
    : /^(css|html?)$/.test(ext) ? "Page / Style"
    : /^(json|xml|txt|atlas|skel|spine|tmx|tsx|csv|glsl|frag|vert|wgsl)$/.test(ext) ? "Data"
    : "Other";

  const sniffExt = (b) => {
    if (!b || b.length < 4) return "bin";
    const s = (i, n) => String.fromCharCode(...b.subarray(i, i + n));
    if (b[0] === 0x89 && s(1, 3) === "PNG") return "png";
    if (b[0] === 0xff && b[1] === 0xd8) return "jpg";
    if (s(0, 4) === "GIF8") return "gif";
    if (s(0, 4) === "RIFF" && s(8, 4) === "WEBP") return "webp";
    if (s(0, 4) === "RIFF" && s(8, 4) === "WAVE") return "wav";
    if (s(0, 4) === "OggS") return "ogg";
    if (s(0, 4) === "fLaC") return "flac";
    if (s(4, 4) === "ftyp") return "mp4";
    if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm";
    if (s(0, 4) === "glTF") return "glb";
    if (b[0] === 0 && s(1, 3) === "asm") return "wasm";
    if (s(0, 4) === "wOF2") return "woff2";
    if (s(0, 4) === "wOFF") return "woff";
    if (b[0] === 0xab && s(1, 6) === "KTX 20") return "ktx2";
    if (s(0, 2) === "PK") return "zip";
    if (s(0, 7) === "UnityFS") return "unity3d";
    if (s(0, 15) === "UnityWebData1.0") return "data";
    if (s(0, 4) === "GDPC") return "pck";
    if (b[0] === 0x1f && b[1] === 0x8b) return "gz";
    if (s(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
    const head = s(0, Math.min(80, b.length)).trimStart();
    if (/^<svg/i.test(head)) return "svg";
    if (/^<!doctype html|^<html/i.test(head)) return "html";
    if (/^<\?xml/i.test(head)) return "xml";
    if (/^[[{]/.test(head)) return "json";
    return "bin";
  };

  const safeSeg = (seg) => {
    try { seg = decodeURIComponent(seg); } catch {}
    return seg.replace(/[<>:"|?*\\\x00-\x1f]/g, "_");
  };
  const cleanRel = (p) => String(p).split("/").filter((s) => s && s !== "." && s !== "..").map(safeSeg).join("/") || "file";
  const toPath = (u, origin) => {
    let p = u.pathname.split("/").map(safeSeg).join("/").replace(/^\/+/, "");
    if (!p || p.endsWith("/")) p += "index.html";
    return (u.origin === origin ? "" : "_external/" + safeSeg(u.host) + "/") + p;
  };
  const uniquePath = (p, set) => {
    if (!set.has(p)) { set.add(p); return p; }
    const slash = p.lastIndexOf("/"), dot = p.lastIndexOf(".");
    const stem = dot > slash ? p.slice(0, dot) : p, ext = dot > slash ? p.slice(dot) : "";
    let n = 2;
    while (set.has(stem + "_" + n + ext)) n++;
    set.add(stem + "_" + n + ext);
    return stem + "_" + n + ext;
  };

  const toB64 = (bytes) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result.slice(fr.result.indexOf(",") + 1));
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(new Blob([bytes]));
  });

  const sha256 = async (bytes) => {
    if (!crypto.subtle) return null; // only in secure contexts
    try {
      const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      return [...h].map((x) => x.toString(16).padStart(2, "0")).join("");
    } catch { return null; }
  };

  const crcTable = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const streamThrough = async (bytes, transform) =>
    new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(transform)).arrayBuffer());
  const deflateRaw = async (bytes) => {
    if (typeof CompressionStream === "undefined") return null;
    try { return await streamThrough(bytes, new CompressionStream("deflate-raw")); } catch { return null; }
  };
  // Undo gzip / Unity-brotli that the browser didn't already undo.
  const maybeDecompress = async (bytes, label, log) => {
    let fmt = null;
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) fmt = "gzip";
    else if (new TextDecoder().decode(bytes.subarray(0, 128)).includes("UnityWeb Compressed Content (brotli)")) fmt = "brotli";
    if (!fmt) return bytes;
    try {
      const out = await streamThrough(bytes, new DecompressionStream(fmt));
      log && log("Decompressed " + label + " (" + fmt + ")");
      return out;
    } catch {
      log && log("Can't decompress " + label + " (" + fmt + ") in this browser", "warn");
      return bytes;
    }
  };

  const decodeUtf8 = (bytes) => { try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return null; } };

  const hexDump = (b, n = 512) => {
    let out = "";
    for (let i = 0; i < Math.min(n, b.length); i += 16) {
      const row = b.subarray(i, i + 16);
      out += i.toString(16).padStart(8, "0") + "  " +
        [...row].map((x) => x.toString(16).padStart(2, "0")).join(" ").padEnd(48) + "  " +
        [...row].map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : ".")).join("") + "\n";
    }
    return out;
  };

  const pool = async (list, n, fn, signal) => {
    let i = 0;
    const worker = async () => {
      while (i < list.length) {
        if (signal && signal.aborted) throw new DOMException("Aborted", "AbortError");
        const idx = i++;
        await fn(list[idx], idx);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(n, list.length)) }, worker));
  };

  // Matches the closing brace of a JSON object starting at `start` (string-aware).
  const matchBrace = (txt, start) => {
    let depth = 0, inStr = false;
    for (let i = start; i < txt.length; i++) {
      const c = txt[i];
      if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) return i;
    }
    return -1;
  };

  // ───────────────────────────── state ─────────────────────────────
  const state = {
    win: window,
    origin: location.origin,
    items: [],
    byUrl: new Map(),
    paths: new Set(),
    nextId: 1,
    blobCounter: 0,
    typeFilter: null,
    lastClicked: -1,
    visible: [],
    busy: false,
    abort: null,
    engines: [],
    previewItem: null,
    previewUrl: null,
  };
  const captured = new Map(); // url → Blob (response bodies)
  let capturedBytes = 0;
  const hookCleanups = new Map(); // window → [cleanup fns]
  const nativeFetchOf = new WeakMap();

  // Our own requests show up in resource timing too; remember them so live capture ignores them.
  const ownUrls = new Set();
  const realFetch = (win, url, init) => {
    try { ownUrls.add(new URL(String(url), win.location.href).href.split("#")[0]); } catch {}
    return (nativeFetchOf.get(win) || win.fetch).call(win, url, init);
  };

  const addItem = ({ url, source, size = null, blob = null, ext = null, path = null, win = state.win }) => {
    const existing = state.byUrl.get(url);
    if (existing) { if (size && !existing.size) existing.size = size; return null; }
    let u;
    try { u = new URL(url); } catch { return null; }
    const e = ext || extOf(url) || "bin";
    const inner = ext || innerExtOf(url) || e;
    const it = {
      id: state.nextId++, url, ext: e, inner, type: classify(inner), size, source, blob, win,
      path: uniquePath(path || toPath(u, state.origin), state.paths), checked: true, cached: false,
    };
    state.items.push(it);
    state.byUrl.set(url, it);
    return it;
  };

  const resetCatalog = (keepFn) => {
    const keep = state.items.filter(keepFn);
    state.items = []; state.byUrl = new Map(); state.paths = new Set();
    for (const it of keep) { state.items.push(it); state.byUrl.set(it.url, it); state.paths.add(it.path); }
  };

  const getData = async (it, signal) => {
    if (it.blob) return new Uint8Array(await it.blob.arrayBuffer());
    const c = captured.get(it.url);
    if (c) return new Uint8Array(await c.arrayBuffer());
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await realFetch(it.win, it.url, { signal, cache: "force-cache" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const data = new Uint8Array(await r.arrayBuffer());
        it.size = data.length;
        return data;
      } catch (e) {
        if (signal && signal.aborted) throw e;
        lastErr = e;
        if (/HTTP 4\d\d/.test(e.message)) break;
        await sleep(400 * 2 ** attempt);
      }
    }
    throw lastErr && lastErr.message === "Failed to fetch" ? new Error("blocked (CORS/network)") : lastErr;
  };

  // ───────────────────────────── contexts & engines ─────────────────────────────
  const getContexts = () => {
    const list = [{ label: "Main window (" + (location.hostname || "local") + ")", win: window }];
    document.querySelectorAll("iframe, frame").forEach((f, idx) => {
      try {
        const w = f.contentWindow;
        if (w && w.document && w.location.origin && w.performance) {
          let host = "embedded";
          try { if (f.src) host = new URL(f.src, location.href).hostname || host; } catch {}
          list.push({ label: "Iframe #" + (idx + 1) + " (" + host + ")", win: w });
        }
      } catch {} // cross-origin
    });
    return list;
  };

  const detectEngines = (win, items) => {
    const has = (rx) => items.some((it) => rx.test(it.url.split("?")[0]));
    const g = (k) => { try { return win[k]; } catch { return undefined; } };
    const out = [];
    if (g("UnityLoader") || has(/UnityLoader\.js$/i)) out.push("Unity (legacy)");
    if (g("createUnityInstance") || has(/\.loader\.js$/i) && has(/\.framework\.js/i)) out.push("Unity");
    if ((g("Engine") && g("Engine").prototype && g("Engine").prototype.startGame) || has(/\.pck$/i)) out.push("Godot");
    if (g("C3") || g("cr_getC3Runtime") || has(/c3runtime\.js$/i)) out.push("Construct 3");
    if (g("cr_getC2Runtime") || has(/c2runtime\.js$/i)) out.push("Construct 2");
    if (g("Phaser")) out.push("Phaser " + (g("Phaser").VERSION || ""));
    if (g("PIXI")) out.push("PixiJS " + (g("PIXI").VERSION || ""));
    if (g("THREE") || g("__THREE__")) out.push("Three.js " + (g("__THREE__") || (g("THREE") && g("THREE").REVISION) || ""));
    if (g("BABYLON")) out.push("Babylon.js");
    if (g("pc") && g("pc").Application) out.push("PlayCanvas");
    if (g("cc") && g("cc").game) out.push("Cocos");
    if (g("GameMaker_Init") || has(/html5game\//i)) out.push("GameMaker");
    if (has(/rpg_core\.js$|rmmz_core\.js$/i)) out.push("RPG Maker");
    if (has(/archive_files\.json$|\.darc$/i)) out.push("Defold");
    if (g("RufflePlayer") || has(/\.swf$/i)) out.push("Flash / Ruffle");
    if (!out.length && g("Module") && (g("Module").asm || g("Module").wasmMemory || g("Module").HEAPU8)) out.push("Emscripten");
    return out.map((s) => s.trim());
  };

  // ───────────────────────────── scanner ─────────────────────────────
  async function scanContext(win, { stealth, deep, log, signal }) {
    const origin = win.location.origin;
    const doc = win.document;
    const sizes = new Map();
    const found = [];

    for (const e of win.performance.getEntriesByType("resource")) {
      found.push([e.name, "page"]);
      if (e.decodedBodySize) sizes.set(e.name.split("#")[0], e.decodedBodySize);
    }
    doc.querySelectorAll("script[src],link[href],img[src],source[src],audio[src],video[src],video[poster],embed[src],object[data],track[src],input[src]")
      .forEach((n) => {
        if (n.tagName === "LINK" && !/stylesheet|preload|modulepreload|icon|manifest|prefetch/i.test(n.rel)) return;
        const v = n.tagName === "VIDEO" && !n.src ? n.poster : n.src || n.href || n.data;
        if (v) found.push([v, "dom"]);
        if (n.srcset) n.srcset.split(",").forEach((s) => { const u = s.trim().split(/\s+/)[0]; if (u) found.push([new URL(u, doc.baseURI).href, "dom"]); });
      });
    // url(...) in readable stylesheets and inline styles
    for (const ss of doc.styleSheets) {
      let rules;
      try { rules = ss.cssRules; } catch { continue; }
      const base = ss.href || doc.baseURI;
      for (const r of rules) {
        for (const m of r.cssText.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
          try { found.push([new URL(m[1], base).href, "dom"]); } catch {}
        }
      }
    }
    doc.querySelectorAll("[style*='url(']").forEach((n) => {
      for (const m of n.getAttribute("style").matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        try { found.push([new URL(m[1], doc.baseURI).href, "dom"]); } catch {}
      }
    });

    for (const [raw, source] of found) {
      try {
        const u = new URL(raw, win.location.href);
        u.hash = "";
        if (isHttp(u.href) && !SKIP.test(u.href)) addItem({ url: u.href, source, size: sizes.get(u.href) || null, win });
      } catch {}
    }

    if (stealth || !deep) return;

    // Deep scan: read text files for references to files that haven't loaded yet (2 levels deep).
    const bases = new Set([doc.baseURI.split(/[?#]/)[0].replace(/[^/]*$/, ""), origin + "/"]);
    for (const it of state.items) {
      if (!it.url.startsWith(origin + "/")) continue;
      const d = it.url.split("?")[0].replace(/[^/]*$/, "");
      bases.add(d);
      bases.add(d.replace(/\/(assets|models|js|chunks|static|build|data|media|dist|lib)\/$/i, "/"));
    }
    const relRx = new RegExp("[\"'`(]([a-zA-Z0-9_\\-.\\/@%~+]+\\.(?:" + ASSET_EXT + "))(?:\\?[^\"'`)\\s]*)?[\"'`)]", "gi");
    const absRx = new RegExp("https?:\\/\\/[^\\s\"'`()<>\\\\]+?\\.(?:" + ASSET_EXT + ")(?:\\?[^\\s\"'`()<>\\\\]*)?(?=[\"'`)\\s\\\\]|$)", "gi");

    const collect = (txt, fileUrl, cands) => {
      const fileDir = fileUrl.split(/[?#]/)[0].replace(/[^/]*$/, "");
      for (const m of txt.matchAll(absRx)) cands.add(m[0]);
      for (const m of txt.matchAll(relRx)) {
        const raw = m[1];
        if (raw.length > 240 || raw.startsWith("//") || /^[a-z]+:/i.test(raw)) continue;
        if (raw.startsWith("/")) { cands.add(origin + raw); continue; }
        const rel = raw.replace(/^\.\//, "");
        for (const b of [fileDir, ...bases]) {
          try { const c = new URL(rel, b); if (c.origin === origin) cands.add(c.href); } catch {}
        }
      }
    };

    const verify = async (u) => {
      try {
        let r = await realFetch(win, u, { method: "HEAD", signal, cache: "force-cache" });
        if ([403, 405, 501].includes(r.status)) {
          r = await realFetch(win, u, { headers: { Range: "bytes=0-0" }, signal });
          try { r.body && r.body.cancel(); } catch {}
        }
        if (!r.ok) return null;
        const ct = r.headers.get("content-type") || "";
        if (/text\/html/i.test(ct) && !/\.html?(\?|$)/i.test(u)) return null; // SPA fallback
        const len = r.status === 206 ? (r.headers.get("content-range") || "").split("/")[1] : r.headers.get("content-length");
        return { size: +len || null };
      } catch (e) {
        if (signal && signal.aborted) throw e;
        return null;
      }
    };

    const scanned = new Set();
    let queue = state.items.filter((it) => /^(m?js|json|css|html?|xml|atlas|gltf)$/.test(it.inner) && it.url.startsWith(origin + "/"));
    let total = 0;
    for (let depth = 0; depth < 3 && (queue.length || depth === 0); depth++) {
      const cands = new Set();
      if (depth === 0) collect(doc.documentElement.outerHTML, doc.baseURI, cands);
      log("Deep scan pass " + (depth + 1) + ": reading " + queue.length + " text files...");
      await pool(queue, 6, async (it) => {
        if (scanned.has(it.url)) return;
        scanned.add(it.url);
        try {
          const r = await realFetch(win, it.url, { signal, cache: "force-cache" });
          if (!r.ok) return;
          const txt = await r.text();
          if (txt.length < 40e6) collect(txt, it.url, cands);
        } catch (e) { if (signal && signal.aborted) throw e; }
      }, signal);

      let list = [...cands].filter((u) => !state.byUrl.has(u) && !SKIP.test(u));
      if (list.length > 5000) { log("Capping " + list.length + " candidates to 5000", "warn"); list = list.slice(0, 5000); }
      if (!list.length) break;
      log("Verifying " + list.length + " candidate URLs...");
      const added = [];
      await pool(list, 16, async (u) => {
        const v = await verify(u);
        if (v) { const it = addItem({ url: u, source: "deep", size: v.size, win }); if (it) added.push(it); }
      }, signal);
      total += added.length;
      queue = added.filter((it) => /^(m?js|json|css|html?|xml|atlas|gltf)$/.test(it.inner));
    }
    log("Deep scan found " + total + " extra files");
  }

  async function fillSizes(win, signal) {
    const todo = state.items.filter((it) => it.size == null && !it.blob && it.win === win).slice(0, 800);
    await pool(todo, 6, async (it) => {
      try {
        const r = await realFetch(win, it.url, { method: "HEAD", signal, cache: "force-cache" });
        const len = +r.headers.get("content-length");
        if (r.ok && len) { it.size = len; scheduleRender(); }
      } catch (e) { if (signal && signal.aborted) throw e; }
    }, signal);
  }

  // ───────────────────────────── live capture hooks ─────────────────────────────
  let liveNew = 0, liveLogTimer = 0;
  const noteLive = () => {
    liveNew++;
    scheduleRender();
    clearTimeout(liveLogTimer);
    liveLogTimer = setTimeout(() => { if (liveNew) log("Live: +" + liveNew + " new asset(s)", "ok"); liveNew = 0; }, 1500);
  };

  const storeCaptured = (win, url, blob) => {
    if (!blob || blob.size > CAPTURE_PER_FILE) return;
    const prev = captured.get(url);
    if (prev) capturedBytes -= prev.size;
    if (capturedBytes + blob.size > CAPTURE_BUDGET) { if (prev) captured.delete(url); return; }
    captured.set(url, blob);
    capturedBytes += blob.size;
    let it = state.byUrl.get(url);
    if (!it && win === state.win && !SKIP.test(url)) { it = addItem({ url, source: "cache", size: blob.size, win }); if (it) noteLive(); }
    if (it) { it.cached = true; it.size = it.size || blob.size; scheduleRender(); }
  };

  const onLiveResource = (win, e) => {
    if (win !== state.win || !ui.live.checked) return;
    const url = e.name.split("#")[0];
    if (!isHttp(url) || SKIP.test(url) || ownUrls.has(url)) return;
    if (e.responseStatus >= 400) return; // Chromium exposes the status; skip failed loads
    if (addItem({ url, source: "live", size: e.decodedBodySize || null, win })) noteLive();
  };

  const onLiveBlob = (win, url, blob) => {
    if (win !== state.win || !ui.live.checked || !blob.size) return;
    if (capturedBytes + blob.size > CAPTURE_BUDGET) return;
    capturedBytes += blob.size;
    const n = ++state.blobCounter;
    const known = MIME_EXT[(blob.type || "").split(";")[0]];
    const it = addItem({ url, source: "blob", size: blob.size, blob, ext: known || "bin", path: "_blobs/blob-" + n + "." + (known || "bin"), win });
    if (!it) return;
    noteLive();
    if (!known) {
      blob.slice(0, 96).arrayBuffer().then((b) => {
        const e = sniffExt(new Uint8Array(b));
        state.paths.delete(it.path);
        it.ext = it.inner = e;
        it.type = classify(e);
        it.path = uniquePath("_blobs/blob-" + n + "." + e, state.paths);
        scheduleRender();
      }).catch(() => {});
    }
  };

  // ───────────────────────────── live feed: network & event monitor ─────────────────────────────
  // Everything here is passive: it only records what the page itself sends and receives.
  const mon = {
    entries: [], max: 5000, seq: 0, paused: false,
    players: new Map(), playerEvents: [], playersDirty: false,
    conns: new Map(), connSeq: 0, lastByKey: new Map(), dirty: new Set(), recent: [],
    counts: { all: 0, ws: 0, http: 0, msg: 0, console: 0, nav: 0, players: 0 },
  };
  const wsSeen = new WeakMap(), esConn = new WeakMap();
  const monitorOn = () => !!(ui.monitor && ui.monitor.checked);
  let inMonitor = false;

  const compact = (v, n = 200) => {
    let s;
    try { s = typeof v === "string" ? v : JSON.stringify(v); } catch { s = String(v); }
    s = s == null ? "" : String(s);
    return s.length > n ? s.slice(0, n) + "…" : s;
  };
  const safeClone = (v, depth = 0, seen = new WeakSet()) => {
    if (v === null || (typeof v !== "object" && typeof v !== "function")) {
      return typeof v === "bigint" ? v.toString() : typeof v === "symbol" ? v.toString() : v;
    }
    if (typeof v === "function") return "[function " + (v.name || "anonymous") + "]";
    if (seen.has(v)) return "[circular]";
    seen.add(v);
    try {
      if (typeof v.message === "string" && typeof v.stack === "string") return { error: (v.name || "Error") + ": " + v.message };
      if (typeof v.nodeType === "number" && typeof v.nodeName === "string") return "<" + v.nodeName.toLowerCase() + (v.id ? "#" + v.id : "") + ">";
      if (ArrayBuffer.isView(v) || Object.prototype.toString.call(v) === "[object ArrayBuffer]") return "[binary " + v.byteLength + " bytes]";
      if (depth >= 6) return Array.isArray(v) ? "[array(" + v.length + ")]" : "[object]";
      if (Array.isArray(v)) return v.slice(0, 200).map((x) => safeClone(x, depth + 1, seen));
      if (typeof v.entries === "function" && typeof v.get === "function" && typeof v.size === "number") {
        const o = {};
        let n = 0;
        for (const [k, x] of v.entries()) { if (n++ >= 100) break; o[String(k)] = safeClone(x, depth + 1, seen); }
        return o;
      }
      const out = {};
      let n = 0;
      for (const k in v) {
        if (n++ >= 80) { out["…"] = "more keys"; break; }
        let x;
        try { x = v[k]; } catch { x = "[unreadable]"; }
        if (typeof x === "function") continue;
        out[k] = safeClone(x, depth + 1, seen);
      }
      return out;
    } catch { return "[unserializable]"; }
  };

  // Minimal MessagePack decoder (many multiplayer frameworks use it for binary frames).
  const msgpackDecode = (b, start) => {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), td = new TextDecoder();
    let o = start, nodes = 0;
    const need = (n) => { if (n < 0 || o + n > b.length) throw new RangeError("eof"); };
    const str = (n) => { need(n); const s = td.decode(b.subarray(o, o + n)); o += n; return s; };
    const skip = (n, tag) => { need(n); o += n; return { [tag]: n }; };
    const arr = (n) => { need(n); const a = []; for (let i = 0; i < n; i++) a.push(read()); return a; };
    const map = (n) => {
      need(n);
      const m = {};
      for (let i = 0; i < n; i++) { const k = read(); m[typeof k === "object" ? JSON.stringify(k) : String(k)] = read(); }
      return m;
    };
    const read = () => {
      if (++nodes > 200000) throw new RangeError("too big");
      need(1);
      const t = b[o++];
      if (t < 0x80) return t;
      if (t >= 0xe0) return t - 256;
      if ((t & 0xf0) === 0x80) return map(t & 0x0f);
      if ((t & 0xf0) === 0x90) return arr(t & 0x0f);
      if ((t & 0xe0) === 0xa0) return str(t & 0x1f);
      switch (t) {
        case 0xc0: return null;
        case 0xc2: return false;
        case 0xc3: return true;
        case 0xc4: need(1); return skip(b[o++], "bin");
        case 0xc5: need(2); o += 2; return skip(dv.getUint16(o - 2), "bin");
        case 0xc6: need(4); o += 4; return skip(dv.getUint32(o - 4), "bin");
        case 0xc7: need(2); o += 2; return skip(b[o - 2], "ext");
        case 0xc8: need(3); o += 3; return skip(dv.getUint16(o - 3), "ext");
        case 0xc9: need(5); o += 5; return skip(dv.getUint32(o - 5), "ext");
        case 0xca: need(4); o += 4; return dv.getFloat32(o - 4);
        case 0xcb: need(8); o += 8; return dv.getFloat64(o - 8);
        case 0xcc: need(1); return b[o++];
        case 0xcd: need(2); o += 2; return dv.getUint16(o - 2);
        case 0xce: need(4); o += 4; return dv.getUint32(o - 4);
        case 0xcf: need(8); o += 8; return Number(dv.getBigUint64(o - 8));
        case 0xd0: need(1); o += 1; return dv.getInt8(o - 1);
        case 0xd1: need(2); o += 2; return dv.getInt16(o - 2);
        case 0xd2: need(4); o += 4; return dv.getInt32(o - 4);
        case 0xd3: need(8); o += 8; return Number(dv.getBigInt64(o - 8));
        case 0xd4: return skip(2, "ext");
        case 0xd5: return skip(3, "ext");
        case 0xd6: return skip(5, "ext");
        case 0xd7: return skip(9, "ext");
        case 0xd8: return skip(17, "ext");
        case 0xd9: need(1); return str(b[o++]);
        case 0xda: need(2); o += 2; return str(dv.getUint16(o - 2));
        case 0xdb: need(4); o += 4; return str(dv.getUint32(o - 4));
        case 0xdc: need(2); o += 2; return arr(dv.getUint16(o - 2));
        case 0xdd: need(4); o += 4; return arr(dv.getUint32(o - 4));
        case 0xde: need(2); o += 2; return map(dv.getUint16(o - 2));
        case 0xdf: need(4); o += 4; return map(dv.getUint32(o - 4));
      }
      throw new RangeError("bad type");
    };
    return { value: read(), end: o };
  };
  const tryMsgpack = (b) => {
    for (const s of [0, 1]) { // offset 1: frameworks that prefix a protocol byte (e.g. Colyseus)
      try {
        const r = msgpackDecode(b, s);
        if (r.end === b.length && r.value && typeof r.value === "object") return { value: r.value, offset: s };
      } catch {}
    }
    return null;
  };

  const EVENT_KEYS = ["event", "type", "action", "op", "cmd", "command", "method", "t", "e", "kind", "msgType", "messageType", "topic", "channel"];
  const eventNameOf = (v) => {
    if (Array.isArray(v)) return typeof v[0] === "string" && v[0].length < 60 ? v[0] : null;
    if (v && typeof v === "object") {
      for (const k of EVENT_KEYS) {
        const x = v[k];
        if ((typeof x === "string" && x && x.length < 60) || typeof x === "number") return String(x);
      }
    }
    return null;
  };
  const NOISE_EVENT = /^(ping|pong|heartbeat|hb|keepalive|keep-alive|keep_alive|phx_heartbeat|tick|ack)$/i;

  function decodeText(s) {
    const r = { text: s };
    if (/^[23](probe)?$/.test(s)) { r.proto = "engine.io"; r.event = s[0] === "2" ? "ping" : "pong"; r.noise = true; return r; }
    const sio = s.match(/^4([0-6])(?:(\/[^,]*),)?(\d+)?([[{][\s\S]*)?$/);
    if (sio) {
      r.proto = "socket.io" + (sio[2] ? " " + sio[2] : "");
      const typ = sio[1];
      if (sio[4]) {
        try {
          const v = JSON.parse(sio[4]);
          if (Array.isArray(v) && (typ === "2" || typ === "5")) { r.event = String(v[0]); r.json = v.length === 2 ? v[1] : v.slice(1); }
          else { r.event = { 0: "connect", 3: "ack", 4: "connect_error", 6: "binary ack" }[typ] || "data"; r.json = v; }
        } catch {}
      } else r.event = typ === "0" ? "connect" : typ === "1" ? "disconnect" : "socket.io";
      delete r.text;
      if (NOISE_EVENT.test(r.event || "")) r.noise = true;
      return r;
    }
    if (s.includes("\x1e")) { // SignalR
      const objs = [];
      for (const p of s.split("\x1e")) if (p) { try { objs.push(JSON.parse(p)); } catch {} }
      if (objs.length) {
        const o = objs.find((x) => x.type !== 6) || objs[0];
        r.proto = "signalr";
        delete r.text;
        if (o.type === 6) { r.event = "ping"; r.noise = true; }
        else { r.event = o.target || (o.type === 3 ? "completion" : "type " + o.type); r.json = o.arguments !== undefined ? (o.arguments.length === 1 ? o.arguments[0] : o.arguments) : o; }
        return r;
      }
    }
    const t = s.trimStart();
    if (t[0] === "{" || t[0] === "[") {
      try {
        const v = JSON.parse(s);
        delete r.text;
        r.json = v;
        r.event = eventNameOf(v);
        if (Array.isArray(v) && v.length === 5 && typeof v[2] === "string" && typeof v[3] === "string") { // Phoenix channels
          r.proto = "phoenix";
          r.event = v[3] + " · " + v[2];
          r.json = v[4];
          if (v[2] === "phoenix" && v[3] === "heartbeat") r.noise = true;
        }
      } catch {}
    }
    if (r.event && NOISE_EVENT.test(r.event)) r.noise = true;
    return r;
  }
  function decodeBinary(b) {
    const txt = b.length < 2e6 ? decodeUtf8(b) : null;
    if (txt != null && !/[\x00-\x08\x0e-\x1f]/.test(txt.slice(0, 400))) return decodeText(txt);
    const mp = b.length < 4e6 ? tryMsgpack(b) : null;
    if (mp) return { json: mp.value, event: eventNameOf(mp.value), proto: "msgpack" + (mp.offset ? " +1" : ""), bin: b.slice(0, 65536) };
    return { bin: b.slice(0, 65536), proto: "binary" };
  }
  const summarize = (d) =>
    d.json !== undefined ? compact(d.json)
    : d.text != null ? compact(d.text)
    : d.bin ? "binary " + fmtBytes(d.bin.length) + " · " + [...d.bin.subarray(0, 12)].map((x) => x.toString(16).padStart(2, "0")).join(" ")
    : "";

  // ── player tracker: finds player-like objects in decoded messages and turns changes into readable events ──
  const ID_KEYS = ["playerId", "player_id", "userId", "user_id", "uid", "id", "_id", "sid", "socketId", "clientId", "sessionId", "peerId", "pid"];
  const NAME_KEYS = ["username", "userName", "playerName", "player_name", "displayName", "display_name", "nickname", "nick", "name", "handle"];
  const PLACE_KEYS = ["scene", "room", "roomId", "room_id", "page", "screen", "location", "map", "level", "zone", "area", "world", "lobby", "lobbyId",
    "stage", "mode", "state", "status", "path", "route", "view", "team", "game", "gameId", "match", "matchId", "server", "channel"];
  const PLAYERISH = /player|user|member|peer|client|opponent|enemy|avatar|character|profile|actor|participant|people|online/i;
  const PLAYER_RX = /player|user|lobby|\broom|join|leave|\bleft\b|spawn|\bmov(e|ed|ing)\b|scene|teleport|disconnect|opponent|avatar|respawn|kicked|banned/i;
  const pickScalar = (o, keys) => { for (const k of keys) { const x = o[k]; if ((typeof x === "string" && x && x.length <= 64) || (typeof x === "number" && isFinite(x))) return x; } return null; };
  const pickName = (o) => { for (const k of NAME_KEYS) { const x = o[k]; if (typeof x === "string" && x.trim() && x.length <= 48) return x.trim(); } return null; };
  const posOf = (o) => {
    const num = (x) => typeof x === "number" && isFinite(x);
    const f = (p) => p && num(p.x) && num(p.y) ? { x: p.x, y: p.y, z: num(p.z) ? p.z : undefined } : null;
    return f(o) || f(o.position) || f(o.pos) || f(o.coords) || f(o.location) || (o.transform && f(o.transform.position)) ||
      (Array.isArray(o.position) && o.position.length >= 2 && o.position.every(num) ? { x: o.position[0], y: o.position[1], z: o.position[2] } : null);
  };
  const fmtPos = (p) => p ? [p.x, p.y, p.z].filter((v) => v !== undefined).map((v) => Math.round(v * 10) / 10).join(", ") : "";
  const fmtPlace = (pl) => Object.entries(pl).slice(0, 3).map(([k, v]) => k + " " + v).join(" · ");

  function playerEvent(p, text) {
    const label = p.name || "Player " + p.id;
    const ev = { t: Date.now(), key: p.key, label, text };
    mon.playerEvents.push(ev);
    if (mon.playerEvents.length > 500) mon.playerEvents.shift();
    // Shown right after the message that caused it (see ingest).
    (mon.pending || (mon.pending = [])).push(() => feedAdd({ kind: "player", dir: "", conn: "", event: label, summary: text, json: { player: label, id: p.id, ...p.place, position: p.pos || undefined }, player: true }));
    if (!mon.collecting) flushPending();
  }
  const flushPending = () => { const q = mon.pending || []; mon.pending = []; for (const fn of q) fn(); };

  function updatePlayer(id, name, place, pos, event) {
    if (id == null && !name) return;
    let key = id != null ? "id:" + id : "name:" + name;
    let p = mon.players.get(key);
    if (!p && name && id != null && mon.players.has("name:" + name)) { // first seen by name, now we know the id
      p = mon.players.get("name:" + name);
      mon.players.delete("name:" + name);
      p.key = key;
      mon.players.set(key, p);
    }
    if (!p && id == null) { // seen by id before?
      for (const q of mon.players.values()) if (q.name === name) { p = q; key = q.key; break; }
    }
    const now = Date.now();
    if (!p) {
      if (mon.players.size >= 3000) return;
      p = { key, id, name, place: {}, pos: null, first: now, last: now, count: 0, left: false, lastEv: {} };
      mon.players.set(key, p);
      playerEvent(p, "appeared" + (Object.keys(place).length ? " in " + fmtPlace(place) : "") + (event ? "  (" + event + ")" : ""));
    }
    if (name && !p.name) p.name = name;
    if (id != null && p.id == null) p.id = id;
    for (const [k, v] of Object.entries(place)) {
      const old = p.place[k];
      if (old !== undefined && old !== v && now - (p.lastEv[k] || 0) > 400) {
        p.lastEv[k] = now;
        playerEvent(p, k + ":  " + old + "  →  " + v);
      }
      p.place[k] = v;
    }
    if (pos) p.pos = pos;
    p.last = now;
    p.count++;
    if (event && /leave|left|quit|disconnect|despawn|remove|exit|kicked/i.test(event)) {
      if (!p.left) playerEvent(p, "left  (" + event + ")");
      p.left = true;
    } else if (p.left) {
      p.left = false;
      playerEvent(p, "is back" + (event ? "  (" + event + ")" : ""));
    }
    mon.playersDirty = true;
  }

  function scanPlayers(v, event) {
    let found = 0, budget = 4000;
    const evHint = PLAYERISH.test(event || "");
    const walk = (o, hint, depth, keyId) => {
      if (!o || typeof o !== "object" || depth > 7 || --budget < 0) return;
      if (Array.isArray(o)) { for (const x of o.slice(0, 600)) walk(x, hint, depth + 1, null); return; }
      let id = pickScalar(o, ID_KEYS);
      if (id == null && keyId != null) id = keyId;
      const name = pickName(o);
      const place = {};
      let nPlace = 0;
      for (const k of PLACE_KEYS) {
        const x = o[k];
        if ((typeof x === "string" && x && x.length <= 80) || (typeof x === "number" && /room|level|map|zone|stage|team|world|match|game|server|lobby|channel/i.test(k))) { place[k] = x; nPlace++; }
      }
      const pos = posOf(o);
      const hinted = evHint || PLAYERISH.test(hint || "") || Object.keys(o).some((k) => /^(player|user)/i.test(k));
      if ((id != null || name) && (nPlace || (pos && (name || hinted)) || (hinted && (name || nPlace)))) {
        found++;
        updatePlayer(id, name, place, pos, event);
      } else if ((id != null || name) && hinted && pos) {
        found++;
        updatePlayer(id, name, place, pos, event);
      }
      const isIdMap = PLAYERISH.test(hint || "");
      for (const k in o) {
        const x = o[k];
        if (x && typeof x === "object") walk(x, k, depth + 1, isIdMap && /^[\w-]{1,64}$/.test(k) && !/^(x|y|z|position|pos|data|state)$/i.test(k) ? k : null);
      }
    };
    walk(v, "", 0, null);
    return found;
  }

  // ── feed storage ──
  const normSummary = (s) => String(s || "").replace(/-?\d+(\.\d+)?(e-?\d+)?/gi, "#");
  function feedAdd(e) {
    if (mon.paused && e.kind !== "player") return null;
    if (e.noise && ui.hideNoise.checked) return null;
    const now = Date.now();
    e.t = now;
    if (e.kind === "ws" || e.kind === "sse") { mon.recent.push(now); if (mon.recent.length > 20000) mon.recent.splice(0, 10000); }
    // Collapse bursts of the same message that differ only in numbers (e.g. 60 Hz position updates).
    const key = e.kind + "|" + (e.conn || "") + "|" + (e.dir || "") + "|" + (e.event || "") + "|" + normSummary(e.summary).slice(0, 120);
    if (e.kind !== "player" && e.kind !== "nav") {
      const prev = mon.lastByKey.get(key);
      if (prev && now - prev.t < 2000 && mon.seq - prev.seq < 300) {
        prev.repeat++;
        prev.t = now;
        prev.summary = e.summary; prev.json = e.json; prev.text = e.text; prev.bin = e.bin; prev.size = e.size;
        mon.dirty.add(prev);
        scheduleFeed();
        return prev;
      }
    }
    e.seq = ++mon.seq;
    e.repeat = 1;
    mon.entries.push(e);
    if (mon.entries.length > mon.max) mon.entries.splice(0, mon.entries.length - mon.max);
    if (mon.lastByKey.size > 5000) mon.lastByKey.clear();
    mon.lastByKey.set(key, e);
    mon.counts.all++;
    const bucket = e.kind === "sse" ? "ws" : e.kind === "player" ? "players" : e.kind;
    if (bucket in mon.counts) mon.counts[bucket]++;
    if (e.player && e.kind !== "player") mon.counts.players++;
    scheduleFeed(true);
    return e;
  }
  function ingest(base, dec) {
    const e = Object.assign(base, {
      event: base.event || dec.event || null, proto: dec.proto,
      json: dec.json, text: dec.json === undefined ? dec.text : undefined, bin: dec.bin, noise: base.noise || dec.noise,
    });
    e.summary = base.summary || summarize(dec);
    let found = 0;
    mon.collecting = true;
    try { if (dec.json && typeof dec.json === "object" && !e.noise) found = scanPlayers(dec.json, e.event); } catch {} finally { mon.collecting = false; }
    e.player = found > 0 || PLAYER_RX.test(e.event || "") || (e.kind === "console" && PLAYER_RX.test(e.summary || ""));
    const added = feedAdd(e);
    flushPending();
    return added;
  }

  function onWsData(conn, dir, data) {
    const base = { kind: conn.kind, dir, conn: conn.id };
    if (typeof data === "string") { base.size = data.length; ingest(base, decodeText(data)); return; }
    if (data && typeof data.arrayBuffer === "function" && typeof data.size === "number") {
      base.size = data.size;
      data.arrayBuffer().then((b) => ingest(base, decodeBinary(new Uint8Array(b))), () => {});
      return;
    }
    if (data && typeof data.byteLength === "number") {
      const u8 = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
      base.size = u8.length;
      ingest(base, decodeBinary(u8.slice(0, 4 << 20)));
    }
  }

  function onHttp(win, { method, url, status, ms, reqBody, error, body }) {
    if (!monitorOn()) return;
    let short = url;
    try { const u = new URL(url); short = (u.origin === win.location.origin ? "" : u.host) + u.pathname + u.search; } catch {}
    if (short.length > 90) short = short.slice(0, 90) + "…";
    const head = (status || "ERR") + " · " + Math.round(ms) + " ms";
    const reqDec = typeof reqBody === "string" && reqBody ? decodeText(reqBody.slice(0, 262144)) : null;
    Promise.resolve(body).then((bodyDec) => {
      const json = {};
      if (reqDec) json.request = reqDec.json !== undefined ? reqDec.json : reqDec.text;
      if (bodyDec) json.response = bodyDec.json !== undefined ? bodyDec.json : bodyDec.text !== undefined ? bodyDec.text : summarize(bodyDec);
      ingest({ kind: "http", dir: "", conn: method, event: method + " " + short, url, noise: SKIP.test(url),
        summary: head + (bodyDec ? " · " + summarize(bodyDec) : error ? " · " + error : "") },
      { json: Object.keys(json).length ? json : undefined });
    }, () => {});
  }
  const readBody = (r) => {
    try {
      const ct = r.headers.get("content-type") || "";
      const len = +r.headers.get("content-length") || 0;
      if (len > 524288 || r.type === "opaque") return null;
      if (/msgpack/i.test(ct)) return r.clone().arrayBuffer().then((b) => decodeBinary(new Uint8Array(b)), () => null);
      if (/json|text\/plain|x-www-form-urlencoded|graphql/i.test(ct)) return r.clone().text().then((t) => decodeText(t.slice(0, 524288)), () => null);
    } catch {}
    return null;
  };

  // ───────────────────────────── page hooks (asset capture + live feed) ─────────────────────────────
  function installHooks(win) {
    if (hookCleanups.has(win)) return;
    const c = [];
    hookCleanups.set(win, c);
    try { win.performance.setResourceTimingBufferSize(100000); } catch {}
    try {
      const po = new win.PerformanceObserver((list) => { for (const e of list.getEntries()) onLiveResource(win, e); });
      po.observe({ type: "resource" });
      c.push(() => po.disconnect());
    } catch {}
    try {
      const U = win.URL, orig = U.createObjectURL;
      U.createObjectURL = function (obj) {
        const url = orig.apply(this, arguments);
        try { if (obj && typeof obj.size === "number" && typeof obj.slice === "function") onLiveBlob(win, url, obj); } catch {}
        return url;
      };
      c.push(() => { U.createObjectURL = orig; });
    } catch {}

    // fetch: body capture + HTTP feed
    try {
      const of = win.fetch;
      nativeFetchOf.set(win, of);
      win.fetch = function (input, init) {
        const t0 = performance.now();
        const p = of.apply(this, arguments);
        const cap = ui.capture.checked, mo = monitorOn();
        if (cap || mo) {
          let method = "GET", url = "", reqBody = null;
          try {
            const isReq = input && typeof input === "object" && typeof input.url === "string";
            url = new URL(isReq ? input.url : String(input), win.location.href).href;
            method = String((init && init.method) || (isReq && input.method) || "GET").toUpperCase();
            if (init && typeof init.body === "string") reqBody = init.body;
          } catch {}
          p.then((r) => {
            try {
              if (cap && r.ok && r.type !== "opaque" && r.url && !SKIP.test(r.url) && (+r.headers.get("content-length") || 0) <= CAPTURE_PER_FILE) {
                r.clone().blob().then((b) => storeCaptured(win, r.url, b), () => {});
              }
              if (mo) onHttp(win, { method, url: r.url || url, status: r.status, ms: performance.now() - t0, reqBody, body: readBody(r) });
            } catch {}
          }, (err) => { if (mo) onHttp(win, { method, url, status: 0, ms: performance.now() - t0, reqBody, error: String(err && err.message || err) }); });
        }
        return p;
      };
      c.push(() => { win.fetch = of; });
    } catch {}

    // XHR: body capture + HTTP feed
    try {
      const X = win.XMLHttpRequest.prototype, oSend = X.send, oOpen = X.open;
      X.open = function (m, u) {
        try { this.__ar = { method: String(m || "GET").toUpperCase(), url: new URL(String(u), win.location.href).href }; } catch {}
        return oOpen.apply(this, arguments);
      };
      X.send = function (body) {
        if (ui.capture.checked) {
          this.addEventListener("load", () => {
            try {
              if (this.status < 200 || this.status >= 300 || !this.responseURL) return;
              const rt = this.responseType;
              let b = null;
              if (rt === "arraybuffer" && this.response) b = new Blob([this.response]);
              else if (rt === "blob") b = this.response;
              else if (rt === "" || rt === "text") b = new Blob([this.responseText]);
              else if (rt === "json") b = new Blob([JSON.stringify(this.response)]);
              if (b) storeCaptured(win, this.responseURL, b);
            } catch {}
          });
        }
        if (monitorOn() && this.__ar) {
          const t0 = performance.now(), info = this.__ar, req = typeof body === "string" ? body : null;
          this.addEventListener("loadend", () => {
            try {
              let dec = null;
              const rt = this.responseType, ct = this.getResponseHeader("content-type") || "";
              if ((rt === "" || rt === "text") && /json|text\/plain|graphql/i.test(ct) && this.responseText.length < 524288) dec = decodeText(this.responseText);
              else if (rt === "json" && this.response != null) dec = { json: safeClone(this.response) };
              else if (rt === "arraybuffer" && this.response && /msgpack/i.test(ct)) dec = decodeBinary(new Uint8Array(this.response));
              onHttp(win, { method: info.method, url: this.responseURL || info.url, status: this.status, ms: performance.now() - t0, reqBody: req, body: dec, error: this.status ? null : "network error" });
            } catch {}
          });
        }
        return oSend.apply(this, arguments);
      };
      c.push(() => { X.send = oSend; X.open = oOpen; });
    } catch {}

    // WebSocket: new sockets via the constructor, existing ones the first time they send
    try {
      const WS = win.WebSocket;
      if (WS) {
        const attach = (ws, how) => {
          if (wsSeen.has(ws)) return mon.conns.get(wsSeen.get(ws));
          const id = "ws" + ++mon.connSeq;
          wsSeen.set(ws, id);
          let label = id;
          try { const u = new URL(ws.url); label = u.host + (u.pathname.length > 1 ? u.pathname : ""); } catch {}
          const conn = { id, label, url: ws.url, kind: "ws", open: ws.readyState === 1, sent: 0, recv: 0, since: Date.now() };
          mon.conns.set(id, conn);
          ws.addEventListener("message", (ev) => { conn.recv++; if (monitorOn()) onWsData(conn, "in", ev.data); });
          ws.addEventListener("open", () => { conn.open = true; if (monitorOn()) feedAdd({ kind: "ws", conn: id, event: "open", summary: "Connected · " + ws.url }); });
          ws.addEventListener("close", (ev) => { conn.open = false; if (monitorOn()) feedAdd({ kind: "ws", conn: id, event: "close", summary: "Closed · code " + ev.code + (ev.reason ? " · " + ev.reason : "") }); });
          if (monitorOn()) feedAdd({ kind: "ws", conn: id, event: how === "new" ? "connecting" : "tapped", summary: (how === "new" ? "Opening " : "Tapped existing socket ") + ws.url });
          return conn;
        };
        const Patched = function WebSocket(url, protocols) {
          const ws = protocols === undefined ? new WS(url) : new WS(url, protocols);
          try { attach(ws, "new"); } catch {}
          return ws;
        };
        Patched.prototype = WS.prototype;
        try { Object.setPrototypeOf(Patched, WS); } catch {}
        win.WebSocket = Patched;
        const oSend = WS.prototype.send;
        WS.prototype.send = function (data) {
          try { const conn = attach(this, "tap"); conn.sent++; if (monitorOn()) onWsData(conn, "out", data); } catch {}
          return oSend.apply(this, arguments);
        };
        c.push(() => { win.WebSocket = WS; WS.prototype.send = oSend; });
      }
    } catch {}

    // EventSource (server-sent events), including named events the page subscribes to
    try {
      const ES = win.EventSource;
      if (ES) {
        const oAdd = ES.prototype.addEventListener;
        const tap = (es, conn, type) => {
          (conn.tapped || (conn.tapped = new Set())).add(type);
          oAdd.call(es, type, (ev) => {
            conn.recv++;
            if (monitorOn()) ingest({ kind: "sse", dir: "in", conn: conn.id, event: type === "message" ? null : type, size: String(ev.data).length }, decodeText(String(ev.data)));
          });
        };
        const PatchedES = function EventSource(url, cfg) {
          const es = new ES(url, cfg);
          try {
            const id = "sse" + ++mon.connSeq;
            let label = id;
            try { const u = new URL(es.url); label = u.host + u.pathname; } catch {}
            const conn = { id, label, url: es.url, kind: "sse", open: false, sent: 0, recv: 0, since: Date.now() };
            mon.conns.set(id, conn);
            esConn.set(es, conn);
            oAdd.call(es, "open", () => { conn.open = true; });
            oAdd.call(es, "error", () => { conn.open = es.readyState === 1; });
            tap(es, conn, "message");
            if (monitorOn()) feedAdd({ kind: "sse", conn: id, event: "connecting", summary: "EventSource · " + es.url });
          } catch {}
          return es;
        };
        PatchedES.prototype = ES.prototype;
        try { Object.setPrototypeOf(PatchedES, ES); } catch {}
        win.EventSource = PatchedES;
        ES.prototype.addEventListener = function (type) {
          try { const conn = esConn.get(this); if (conn && !/^(open|error)$/.test(type) && !(conn.tapped && conn.tapped.has(type))) tap(this, conn, type); } catch {}
          return oAdd.apply(this, arguments);
        };
        c.push(() => { win.EventSource = ES; ES.prototype.addEventListener = oAdd; });
      }
    } catch {}

    // postMessage from iframes / parent windows
    try {
      const onMsg = (ev) => {
        if (!monitorOn()) return;
        const d = ev.data;
        let dec;
        if (typeof d === "string") dec = decodeText(d);
        else if (d && typeof d.byteLength === "number") dec = decodeBinary(new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d));
        else { const j = safeClone(d); dec = { json: j, event: eventNameOf(j) }; }
        const origin = (ev.origin || "?").replace(/^https?:\/\//, "");
        const noise = SKIP.test(ev.origin || "") || /devtools|react-devtools|webpack|vite|hmr/i.test(compact(dec.json || dec.text, 300));
        ingest({ kind: "msg", dir: "in", conn: origin, noise, size: 0 }, dec);
      };
      win.addEventListener("message", onMsg);
      c.push(() => win.removeEventListener("message", onMsg));
    } catch {}

    // Your own navigation inside the page (single-page apps) and title changes
    try {
      const Hh = win.history, oPush = Hh.pushState, oRep = Hh.replaceState;
      const here = () => win.location.pathname + win.location.search + win.location.hash;
      let last = here(), lastTitle = win.document.title;
      const nav = (how) => {
        const now = here();
        if (now === last) return;
        const from = last;
        last = now;
        if (monitorOn()) ingest({ kind: "nav", conn: "you", event: how, summary: "You moved  " + from + "  →  " + now }, { json: { from, to: now, how, title: win.document.title, url: win.location.href } });
      };
      Hh.pushState = function () { const r = oPush.apply(this, arguments); try { nav("navigate"); } catch {} return r; };
      Hh.replaceState = function () { const r = oRep.apply(this, arguments); try { nav("redirect"); } catch {} return r; };
      const onPop = () => nav("back/forward"), onHash = () => nav("hash");
      win.addEventListener("popstate", onPop);
      win.addEventListener("hashchange", onHash);
      const titleObs = new win.MutationObserver(() => {
        const t = win.document.title;
        if (t === lastTitle) return;
        const from = lastTitle;
        lastTitle = t;
        if (monitorOn()) ingest({ kind: "nav", conn: "you", event: "title", summary: "Page title  “" + from + "”  →  “" + t + "”" }, { json: { from, to: t } });
      });
      titleObs.observe(win.document.head || win.document.documentElement, { subtree: true, childList: true, characterData: true });
      c.push(() => { Hh.pushState = oPush; Hh.replaceState = oRep; win.removeEventListener("popstate", onPop); win.removeEventListener("hashchange", onHash); titleObs.disconnect(); });
    } catch {}

    // console.* output from the page
    try {
      const con = win.console, levels = ["log", "info", "warn", "error", "debug"], orig = {};
      for (const lv of levels) {
        const o = (orig[lv] = con[lv]);
        con[lv] = function () {
          if (!inMonitor && monitorOn() && ui.consoleLog.checked) {
            inMonitor = true;
            try {
              const args = [...arguments];
              if (!(typeof args[0] === "string" && args[0].startsWith("[AssetRipper]"))) {
                let skipCss = typeof args[0] === "string" ? (args[0].match(/%c/g) || []).length : 0;
                const parts = [];
                args.forEach((a, i) => {
                  if (i > 0 && skipCss > 0 && typeof a === "string") { skipCss--; return; }
                  parts.push(typeof a === "string" ? a.replace(/%[cs]/g, "") : compact(safeClone(a), 300));
                });
                const text = parts.join(" ");
                const objs = args.filter((a) => a && typeof a === "object");
                const dec = objs.length ? { json: objs.length === 1 ? safeClone(objs[0]) : objs.map((x) => safeClone(x)) } : { text };
                ingest({ kind: "console", conn: lv, level: lv, summary: text.slice(0, 400) }, dec);
              }
            } catch {} finally { inMonitor = false; }
          }
          return o.apply(this, arguments);
        };
      }
      c.push(() => { for (const lv of levels) con[lv] = orig[lv]; });
    } catch {}
  }
  function uninstallHooks(win) {
    for (const fn of hookCleanups.get(win) || []) { try { fn(); } catch {} }
    hookCleanups.delete(win);
  }

  // ───────────────────────────── extractors ─────────────────────────────
  const unityWebData = (b) => {
    const magic = "UnityWebData1.0\0";
    if (b.length < 20) return null;
    for (let i = 0; i < 16; i++) if (b[i] !== magic.charCodeAt(i)) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const headerLen = dv.getUint32(16, true);
    const out = [];
    let off = 20;
    while (off + 12 <= headerLen && off + 12 <= b.length) {
      const o = dv.getUint32(off, true), s = dv.getUint32(off + 4, true), n = dv.getUint32(off + 8, true);
      off += 12;
      const name = new TextDecoder().decode(b.subarray(off, off + n));
      off += n;
      if (o + s <= b.length) out.push({ name, data: b.subarray(o, o + s) });
    }
    return out;
  };

  const parseGlb = (b) => {
    if (b.length < 20) return null;
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (dv.getUint32(0, true) !== 0x46546c67) return null;
    let off = 12, json = null, bin = null;
    while (off + 8 <= b.length) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      const chunk = b.subarray(off + 8, off + 8 + len);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
      else if (type === 0x004e4942) bin = chunk;
      off += 8 + len;
    }
    return json ? { json, bin } : null;
  };
  const gltfImages = (json, bin) => {
    const out = [];
    (json.images || []).forEach((img, i) => {
      let data = null, mime = img.mimeType || "";
      if (img.bufferView != null && bin && json.bufferViews) {
        const bv = json.bufferViews[img.bufferView];
        data = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
      } else if (img.uri && img.uri.startsWith("data:")) {
        const m = img.uri.match(/^data:([^;,]*)(;base64)?,(.*)$/);
        if (m && m[2]) {
          const s = atob(m[3]);
          data = new Uint8Array(s.length);
          for (let j = 0; j < s.length; j++) data[j] = s.charCodeAt(j);
          mime = mime || m[1];
        }
      }
      if (data) {
        const ext = MIME_EXT[mime] || sniffExt(data);
        out.push({ name: (img.name ? cleanRel(img.name).replace(/\//g, "_") + "_" : "") + "image_" + i + "." + ext, data, mime: mime || MIME[ext] });
      }
    });
    return out;
  };

  const findEmscriptenPackages = (txt) => {
    const out = [];
    let idx = 0;
    while ((idx = txt.indexOf("loadPackage({", idx)) !== -1) {
      const start = idx + "loadPackage(".length;
      const end = matchBrace(txt, start);
      if (end < 0) break;
      try {
        const meta = JSON.parse(txt.slice(start, end + 1));
        if (Array.isArray(meta.files)) {
          const name = (txt.match(/REMOTE_PACKAGE_(?:BASE|NAME)\s*=\s*['"]([^'"]+)['"]/) || [])[1] || meta.remote_package_name || null;
          out.push({ name: name && baseName(name), meta });
        }
      } catch {}
      idx = end;
    }
    return out;
  };

  // ───────────────────────────── zip writer (streaming, ZIP64) ─────────────────────────────
  const forceZip64 = () => !!window.__arForceZip64; // test hook
  class ZipWriter {
    constructor(sink) {
      this.sink = sink; this.offset = 0; this.entries = []; this.names = new Set(); this.chain = Promise.resolve();
      const d = new Date();
      this.time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
      this.date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    }
    add(path, data, opts) {
      const p = this.chain.then(() => this._add(path, data, opts || {}));
      this.chain = p.catch(() => {});
      return p;
    }
    has(path) { return this.names.has(path); }
    async _write(u8) { await this.sink.write(u8); this.offset += u8.byteLength; }
    async _add(path, data, { mode = 0o644 }) {
      const name = uniquePath(cleanRel(path), this.names);
      const nameBytes = enc.encode(name);
      const crc = crc32(data);
      let body = data, method = 0;
      const ext = (name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
      if (data.length > 512 && !NO_COMPRESS.test(ext)) {
        const z = await deflateRaw(data);
        if (z && z.length < data.length * 0.97) { body = z; method = 8; }
      }
      const z64 = forceZip64() || data.length >= 0xffffffff || body.length >= 0xffffffff || this.offset >= 0xffffffff;
      const offset = this.offset;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, z64 ? 45 : 20, true);
      lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, method, true);
      lh.setUint16(10, this.time, true);
      lh.setUint16(12, this.date, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, z64 ? 0xffffffff : body.length, true);
      lh.setUint32(22, z64 ? 0xffffffff : data.length, true);
      lh.setUint16(26, nameBytes.length, true);
      lh.setUint16(28, z64 ? 20 : 0, true);
      await this._write(new Uint8Array(lh.buffer));
      await this._write(nameBytes);
      if (z64) {
        const ex = new DataView(new ArrayBuffer(20));
        ex.setUint16(0, 1, true);
        ex.setUint16(2, 16, true);
        ex.setBigUint64(4, BigInt(data.length), true);
        ex.setBigUint64(12, BigInt(body.length), true);
        await this._write(new Uint8Array(ex.buffer));
      }
      await this._write(body);
      this.entries.push({ nameBytes, crc, csize: body.length, usize: data.length, method, offset, z64, mode });
      return name;
    }
    async finish() {
      await this.chain;
      const cdStart = this.offset;
      for (const e of this.entries) {
        const ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true);
        ch.setUint16(4, (3 << 8) | 45, true);
        ch.setUint16(6, e.z64 ? 45 : 20, true);
        ch.setUint16(8, 0x0800, true);
        ch.setUint16(10, e.method, true);
        ch.setUint16(12, this.time, true);
        ch.setUint16(14, this.date, true);
        ch.setUint32(16, e.crc, true);
        ch.setUint32(20, e.z64 ? 0xffffffff : e.csize, true);
        ch.setUint32(24, e.z64 ? 0xffffffff : e.usize, true);
        ch.setUint16(28, e.nameBytes.length, true);
        ch.setUint16(30, e.z64 ? 28 : 0, true);
        ch.setUint32(38, (0o100000 | e.mode) * 65536, true);
        ch.setUint32(42, e.z64 ? 0xffffffff : e.offset, true);
        await this._write(new Uint8Array(ch.buffer));
        await this._write(e.nameBytes);
        if (e.z64) {
          const ex = new DataView(new ArrayBuffer(28));
          ex.setUint16(0, 1, true);
          ex.setUint16(2, 24, true);
          ex.setBigUint64(4, BigInt(e.usize), true);
          ex.setBigUint64(12, BigInt(e.csize), true);
          ex.setBigUint64(20, BigInt(e.offset), true);
          await this._write(new Uint8Array(ex.buffer));
        }
      }
      const cdSize = this.offset - cdStart, n = this.entries.length;
      const need64 = forceZip64() || n >= 0xffff || cdStart >= 0xffffffff || cdSize >= 0xffffffff || this.entries.some((e) => e.z64);
      if (need64) {
        const recOffset = this.offset;
        const r = new DataView(new ArrayBuffer(56));
        r.setUint32(0, 0x06064b50, true);
        r.setBigUint64(4, 44n, true);
        r.setUint16(12, (3 << 8) | 45, true);
        r.setUint16(14, 45, true);
        r.setBigUint64(24, BigInt(n), true);
        r.setBigUint64(32, BigInt(n), true);
        r.setBigUint64(40, BigInt(cdSize), true);
        r.setBigUint64(48, BigInt(cdStart), true);
        await this._write(new Uint8Array(r.buffer));
        const l = new DataView(new ArrayBuffer(20));
        l.setUint32(0, 0x07064b50, true);
        l.setBigUint64(8, BigInt(recOffset), true);
        l.setUint32(16, 1, true);
        await this._write(new Uint8Array(l.buffer));
      }
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, need64 ? 0xffff : n, true);
      end.setUint16(10, need64 ? 0xffff : n, true);
      end.setUint32(12, need64 ? 0xffffffff : cdSize, true);
      end.setUint32(16, need64 ? 0xffffffff : cdStart, true);
      await this._write(new Uint8Array(end.buffer));
      return this.sink.close();
    }
  }
  const memorySink = () => {
    const parts = [];
    return { write(u8) { parts.push(u8); }, close() { return new Blob(parts, { type: "application/zip" }); } };
  };
  const fileSink = (writable) => ({
    async write(u8) { await writable.write(u8); },
    async close() { await writable.close(); return null; },
  });

  // ───────────────────────────── downloads ─────────────────────────────
  const triggerDownload = (content, filename, type) => {
    const blob = content instanceof Blob ? content : new Blob([].concat(content), { type: type || "application/octet-stream" });
    const a = document.createElement("a");
    a.href = nativeCreateURL(blob);
    a.download = filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { nativeRevokeURL(a.href); a.remove(); }, 60000);
    log("Saved " + filename + " (" + fmtBytes(blob.size) + ")", "ok");
  };

  const siteNameOf = (win) => (win.location.hostname.replace(/^www\./, "").replace(/[^a-z0-9]/gi, "_") || "page");

  const pagePathOf = (win) => {
    const u = new URL(win.location.href);
    let p = toPath(u, u.origin);
    if (!/\.html?$/i.test(p)) p = p.replace(/\.(php|aspx?|jsp|cgi)$/i, "") + ".html";
    return p;
  };

  async function getPageHtml(win, original) {
    if (original && isHttp(win.location.href)) {
      try {
        const r = await realFetch(win, win.location.href.split("#")[0], { cache: "force-cache" });
        const ct = r.headers.get("content-type") || "text/html";
        if (r.ok && /html/i.test(ct)) return await r.text();
      } catch {}
    }
    const clone = win.document.documentElement.cloneNode(true);
    clone.querySelector("#__gr_overlay")?.remove();
    return "<!DOCTYPE html>\n" + clone.outerHTML;
  }

  // Rewrites absolute URLs in text so the zip works from a local server rooted at the zip.
  function makeRewriter(entries, origin) {
    const map = new Map();
    for (const { url, path } of entries) {
      if (!isHttp(url)) continue;
      const p = "/" + path;
      if (!map.has(url)) map.set(url, p);
      const nq = url.split("?")[0];
      if (!map.has(nq)) map.set(nq, p);
    }
    const rx = /https?:(?:\\?\/){2}(?:[^\s"'`()<>\\]|\\\/)+/g;
    return (txt) => txt.replace(rx, (m) => {
      const escd = m.includes("\\/");
      const norm = m.replace(/\\\//g, "/").split("#")[0];
      let hit = map.get(norm) || map.get(norm.split("?")[0]);
      if (!hit && (norm === origin || norm.startsWith(origin + "/"))) hit = norm.slice(origin.length) || "/";
      if (!hit) return m;
      return escd ? hit.replace(/\//g, "\\/") : hit;
    });
  }

  // Injected into exported games: a fullscreen button that appears when the mouse moves.
  function fsButton() {
    if (window.__arFs) return;
    window.__arFs = 1;
    var d = document, b = d.createElement("button"), t;
    var ns = "http://www.w3.org/2000/svg", s = d.createElementNS(ns, "svg"), p = d.createElementNS(ns, "path");
    [["viewBox", "0 0 24 24"], ["width", "20"], ["height", "20"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"], ["stroke-linecap", "round"]].forEach(function (a) { s.setAttribute(a[0], a[1]); });
    p.setAttribute("d", "M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3");
    s.appendChild(p);
    b.appendChild(s);
    b.type = "button";
    b.title = "Fullscreen";
    b.setAttribute("aria-label", "Fullscreen");
    b.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483647;width:44px;height:44px;display:grid;place-items:center;padding:0;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(12,15,26,.72);color:#fff;cursor:pointer;opacity:0;transition:opacity .3s;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 8px 24px rgba(0,0,0,.45)";
    var isFs = function () { return d.fullscreenElement || d.webkitFullscreenElement; };
    var show = function () { b.style.opacity = "1"; clearTimeout(t); t = setTimeout(function () { if (!b.matches(":hover")) b.style.opacity = "0"; }, 2500); };
    b.onclick = function (e) {
      e.stopPropagation();
      if (isFs()) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      var u = window.unityInstance || window.gameInstance;
      if (u && typeof u.SetFullscreen === "function") { try { u.SetFullscreen(1); return; } catch (err) {} }
      var cs = [].slice.call(d.querySelectorAll("canvas")).sort(function (a, c) { return c.clientWidth * c.clientHeight - a.clientWidth * a.clientHeight; });
      var target = d.documentElement;
      // A small embedded game canvas gets stretched to the screen; a full-page game takes the whole page fullscreen.
      if (cs[0] && cs[0].clientWidth * cs[0].clientHeight < innerWidth * innerHeight * 0.5) target = cs[0];
      var req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (req) { var r = req.call(target); if (r && r.catch) r.catch(function () {}); }
    };
    d.addEventListener("fullscreenchange", function () { b.title = isFs() ? "Exit fullscreen" : "Fullscreen"; });
    addEventListener("mousemove", show, true);
    addEventListener("touchstart", show, true);
    var add = function () { if (d.body && !b.isConnected) d.body.appendChild(b); };
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", add); else add();
    setInterval(add, 2000);
    show();
  }
  const FS_SNIPPET = "(" + fsButton.toString() + ")();";
  const injectBeforeBodyEnd = (html, tag) => {
    const i = html.toLowerCase().lastIndexOf("</body>");
    return i >= 0 ? html.slice(0, i) + tag + html.slice(i) : html + tag;
  };

  const SERVE_PY = String.raw`#!/usr/bin/env python3
"""Local server for this rip. Usage: python3 serve.py [port]"""
import http.server, os, sys, webbrowser, functools

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
ROOT = os.path.dirname(os.path.abspath(__file__))
COMPRESSED = (".gz", ".br", ".unityweb")

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm", ".js": "text/javascript", ".mjs": "text/javascript",
        ".json": "application/json", ".data": "application/octet-stream", ".glb": "model/gltf-binary",
        ".gltf": "model/gltf+json", ".ktx2": "image/ktx2", ".webp": "image/webp", ".pck": "application/octet-stream"}

    def guess_type(self, path):
        for s in COMPRESSED:
            if path.endswith(s):
                path = path[: -len(s)]
                break
        return super().guess_type(path)

    def send_head(self):
        self._enc = None
        p = self.translate_path(self.path)
        if os.path.isfile(p) and p.endswith(COMPRESSED):
            with open(p, "rb") as f:
                head = f.read(128)
            if head[:2] == b"\x1f\x8b":
                self._enc = "gzip"
            elif b"UnityWeb Compressed Content (brotli)" in head:
                self._enc = "br"
        return super().send_head()

    def end_headers(self):
        if getattr(self, "_enc", None):
            self.send_header("Content-Encoding", self._enc)
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "credentialless")
        super().end_headers()

if __name__ == "__main__":
    handler = functools.partial(Handler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        url = "http://127.0.0.1:%d/" % PORT
        print("Serving", ROOT, "at", url, "(Ctrl+C to stop)")
        try:
            webbrowser.open(url)
        except Exception:
            pass
        httpd.serve_forever()
`;

  async function exportZip(items, opts, { log, progress, signal }) {
    const win = state.win;
    let sink = memorySink(), streaming = false;
    const zipName = siteNameOf(win) + "-assets.zip";
    if (opts.stream && typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: zipName, types: [{ description: "Zip archive", accept: { "application/zip": [".zip"] } }] });
        sink = fileSink(await handle.createWritable());
        streaming = true;
        log("Streaming zip straight to disk");
      } catch (e) {
        if (e.name === "AbortError") { log("Save cancelled", "warn"); return; }
        log("Stream-to-disk unavailable (" + e.message + "), using memory", "warn");
      }
    }
    const zip = new ZipWriter(sink);
    const pageUrl = win.location.href.split("#")[0];
    const pagePath = pagePathOf(win);
    const origin = win.location.origin;
    const rewrite = opts.offline ? makeRewriter([...items, { url: pageUrl, path: pagePath }], origin) : null;

    let html = await getPageHtml(win, opts.originalHtml);
    if (rewrite) html = rewrite(html).replace(/\s(integrity|nonce)=("[^"]*"|'[^']*')/gi, "");
    if (opts.fsButton) html = injectBeforeBodyEnd(html, "<" + "script>" + escScript(FS_SNIPPET) + "</" + "script>");
    await zip.add(pagePath, enc.encode(html));

    const isText = (it) => TEXT_EXT.test(it.inner) && !COMPRESSED_SUFFIX.test(it.ext);
    const texts = items.filter(isText), others = items.filter((it) => !isText(it));
    const emPkgs = [], manifest = [];
    let done = 0, bytes = 0, failed = 0, unpacked = 0;
    const conc = opts.stealth ? 1 : opts.concurrency;

    const extract = async (it, data) => {
      const inner = it.inner;
      if (/^(data|unityweb)$/.test(inner) || /^(data|unityweb)$/.test(it.ext)) {
        const d = COMPRESSED_SUFFIX.test(it.ext) ? await maybeDecompress(data, it.path, log) : data;
        const entries = unityWebData(d);
        if (entries && entries.length) {
          for (const e of entries) await zip.add(it.path + "_unpacked/" + cleanRel(e.name), e.data);
          unpacked += entries.length;
          log("Unpacked " + entries.length + " files from Unity bundle " + baseName(it.path), "ok");
          return;
        }
        const pkg = emPkgs.find((p) => (p.name && p.name === baseName(it.url)) || p.meta.remote_package_size === d.length);
        if (pkg) {
          if (pkg.meta.LZ4) { log("Emscripten package " + baseName(it.path) + " is LZ4-compressed; not unpacked", "warn"); return; }
          for (const f of pkg.meta.files) {
            if (typeof f.start === "number" && typeof f.end === "number" && f.end <= d.length) {
              await zip.add(it.path + "_unpacked/" + cleanRel(f.filename), d.subarray(f.start, f.end));
              unpacked++;
            }
          }
          log("Unpacked " + pkg.meta.files.length + " files from Emscripten package " + baseName(it.path), "ok");
        }
        return;
      }
      if (inner === "glb" || inner === "gltf") {
        try {
          const g = inner === "glb" ? parseGlb(data) : { json: JSON.parse(new TextDecoder().decode(data)), bin: null };
          if (!g) return;
          const imgs = gltfImages(g.json, g.bin);
          for (const im of imgs) await zip.add(it.path + "_textures/" + im.name, im.data);
          if (imgs.length) { unpacked += imgs.length; log("Extracted " + imgs.length + " textures from " + baseName(it.path), "ok"); }
        } catch {}
      }
    };

    const handle = async (it) => {
      if (opts.stealth) await sleep(150 + Math.random() * 250);
      let data;
      try {
        data = await getData(it, signal);
      } catch (e) {
        if (signal.aborted) throw e;
        failed++;
        log("Failed: " + it.path + " (" + e.message + ")", "err");
        return;
      } finally {
        progress(++done, items.length, bytes, it.path);
      }
      bytes += data.length;
      let out = data;
      if (isText(it)) {
        const txt = decodeUtf8(data);
        if (txt != null) {
          if (/^(m?js|cjs)$/.test(it.inner) && txt.includes("loadPackage({")) emPkgs.push(...findEmscriptenPackages(txt));
          if (rewrite) {
            let t = rewrite(txt);
            if (/^html?$/.test(it.inner)) t = t.replace(/\s(integrity|nonce)=("[^"]*"|'[^']*')/gi, "");
            if (t !== txt) out = enc.encode(t);
          }
        }
      }
      const finalPath = await zip.add(it.path, out);
      manifest.push({ url: it.url, path: finalPath, type: it.type, size: data.length, sha256: opts.manifest ? await sha256(data) : undefined });
      if (opts.unpack) await extract(it, data);
    };

    await pool(texts, conc, handle, signal);
    await pool(others, conc, handle, signal);

    if (opts.manifest) {
      await zip.add("_ripper/manifest.json", enc.encode(JSON.stringify({
        source: pageUrl, page: pagePath, created: new Date().toISOString(), engines: state.engines,
        totalBytes: bytes, files: manifest.sort((a, b) => a.path.localeCompare(b.path)),
      }, null, 2)));
    }
    await zip.add("serve.py", enc.encode(SERVE_PY), { mode: 0o755 });
    await zip.add("start-server.bat", enc.encode('@echo off\r\ncd /d "%~dp0"\r\npython serve.py %* || py serve.py %*\r\npause\r\n'));
    await zip.add("start-server.sh", enc.encode('#!/usr/bin/env sh\ncd "$(dirname "$0")" && exec python3 serve.py "$@"\n'), { mode: 0o755 });
    await zip.add("README.txt", enc.encode([
      "Ripped from: " + pageUrl,
      "Date: " + new Date().toString(),
      state.engines.length ? "Detected engine(s): " + state.engines.join(", ") : "",
      "",
      "HOW TO RUN",
      "  Browsers block most games from running off file://, so start the bundled server:",
      "    Windows:      double-click start-server.bat",
      "    macOS/Linux:  ./start-server.sh   (or: python3 serve.py)",
      "  Then open http://127.0.0.1:8080/" + (pagePath === "index.html" ? "" : pagePath),
      "",
      opts.offline ? "URLs inside HTML/CSS/JS/JSON were rewritten to local root-relative paths (/...)." : "URLs were NOT rewritten; the page may still load files from the original site.",
      "Files from other domains are under _external/<host>/.",
      "*_unpacked/ and *_textures/ folders contain files extracted from bundles; the game itself doesn't need them.",
      "",
      "Only keep or share assets you have the right to use.",
    ].join("\n")));
    if (pagePath !== "index.html" && !zip.has("index.html")) {
      await zip.add("index.html", enc.encode('<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/' + pagePath + '"><a href="/' + pagePath + '">Open ' + pagePath + "</a>"));
    }

    log("Finalizing zip (" + (zip.entries.length + 0) + " entries, " + fmtBytes(bytes) + " downloaded" + (unpacked ? ", " + unpacked + " extracted" : "") + ")...");
    const blob = await zip.finish();
    if (streaming) log("Zip written to disk (" + fmtBytes(zip.offset) + ")", "ok");
    else triggerDownload(blob, zipName, "application/zip");
    if (failed) log(failed + " file(s) failed (usually cross-origin files without CORS)", "warn");
  }

  // ───────────────────────────── standalone HTML ─────────────────────────────
  const dataBlock = (id, b64) => "<" + 'script type="application/octet-stream" data-vfs="' + id + '">' + b64 + "</" + "script>";
  const blobRuntime =
    "function __vfsDecode(s){const p=s.endsWith('==')?2:s.endsWith('=')?1:0,o=new Uint8Array(s.length/4*3-p);let k=0;" +
    "for(let i=0;i<s.length;i+=1048576){const b=atob(s.slice(i,i+1048576));for(let j=0;j<b.length;j++)o[k++]=b.charCodeAt(j)}return o}" +
    "function __blobUrl(id,type){const s=document.querySelector('script[data-vfs=\"'+id+'\"]').textContent.trim();" +
    "return URL.createObjectURL(new Blob([__vfsDecode(s)],{type}))}";

  // Runs inside the exported file. Must not reference anything outside itself.
  function vfsBoot(M) {
    "use strict";
    const files = new Map(), byPath = new Map(), byName = new Map(), dupNames = new Set();
    for (const f of M.files) {
      files.set(f.u, f);
      const nq = f.u.split("?")[0];
      if (!byPath.has(nq)) byPath.set(nq, f);
      const nm = nq.slice(nq.lastIndexOf("/") + 1);
      if (byName.has(nm)) dupNames.add(nm); else byName.set(nm, f);
    }
    const raw = {};
    for (const s of document.querySelectorAll("script[data-vfs]")) raw[s.getAttribute("data-vfs")] = s.textContent.trim();
    const made = new Map(), own = new Set(), building = new Set();
    const createURL = URL.createObjectURL.bind(URL);
    const localDir = location.href.split(/[?#]/)[0].replace(/[^/]*$/, "");
    const baseOrigin = new URL(M.base).origin;

    const decode = (s) => {
      const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
      const out = new Uint8Array((s.length / 4) * 3 - pad);
      let k = 0;
      for (let i = 0; i < s.length; i += 1048576) {
        const b = atob(s.slice(i, i + 1048576));
        for (let j = 0; j < b.length; j++) out[k++] = b.charCodeAt(j);
      }
      return out;
    };
    const resolve = (spec, base) => { try { return new URL(spec, base).href; } catch { return null; } };
    const lookup = (u) => {
      let abs;
      try { abs = new URL(String(u), document.baseURI); } catch { return null; }
      abs.hash = "";
      const h = abs.href;
      if (own.has(h)) return null;
      let f = files.get(h) || byPath.get(h.split("?")[0]);
      if (f) return f;
      if (h.startsWith(localDir)) {
        const re = resolve(h.slice(localDir.length), M.base);
        f = re && (files.get(re) || byPath.get(re.split("?")[0]));
        if (f) return f;
      }
      const nm = h.split("?")[0].slice(h.split("?")[0].lastIndexOf("/") + 1);
      if (nm && !dupNames.has(nm) && (abs.protocol === "blob:" || abs.protocol === "file:" || abs.origin === baseOrigin)) return byName.get(nm) || null;
      return null;
    };
    const rewriteCss = (txt, base) => txt
      .replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (m, q, p) => {
        if (/^(data:|blob:|#)/i.test(p)) return m;
        const abs = resolve(p, base);
        return "url(" + q + ((abs && blobFor(abs)) || abs || p) + q + ")";
      })
      .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, p) => {
        const abs = resolve(p, base);
        return "@import " + q + ((abs && blobFor(abs)) || abs || p) + q;
      });
    const rewriteJs = (txt, base) => txt
      .replace(/import\.meta\.url/g, JSON.stringify(base))
      .replace(/(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(["'])((?:\.{1,2}\/|\/)[^"'\n]*)\2/g, (m, pre, q, spec) => {
        const abs = resolve(spec, base);
        return pre + q + ((abs && blobFor(abs)) || abs || spec) + q;
      });
    function blobFor(u) {
      const f = lookup(u);
      if (!f) return null;
      if (made.has(f.u)) return made.get(f.u);
      if (building.has(f.u) || raw[f.i] == null) return null;
      building.add(f.u);
      try {
        let body = decode(raw[f.i]);
        if (f.k === "css") body = rewriteCss(new TextDecoder().decode(body), f.u);
        else if (f.k === "js") body = rewriteJs(new TextDecoder().decode(body), f.u);
        const url = createURL(new Blob([body], { type: f.t }));
        made.set(f.u, url);
        own.add(url);
        delete raw[f.i];
        return url;
      } finally { building.delete(f.u); }
    }
    const mapUrl = (v) => {
      if (v == null || v === "") return v;
      const s = String(v);
      if (/^(data:|javascript:|about:|mailto:)/i.test(s)) return v;
      return blobFor(s) || v;
    };

    // Patch every way a page can request a file.
    const F = window.fetch;
    window.fetch = function (input, init) {
      try {
        const isReq = typeof Request !== "undefined" && input instanceof Request;
        const method = (init && init.method) || (isReq ? input.method : "GET");
        if (/^(GET|HEAD)$/i.test(method)) {
          const b = blobFor(isReq ? input.url : input);
          if (b) return F.call(this, b, { signal: (init && init.signal) || (isReq ? input.signal : undefined) });
        }
      } catch {}
      return F.apply(this, arguments);
    };
    const XO = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      const args = [...arguments];
      if (/^get$/i.test(method)) { const b = blobFor(url); if (b) args[1] = b; }
      return XO.apply(this, args);
    };
    const props = [
      [window.HTMLImageElement, "src"], [window.HTMLScriptElement, "src"], [window.HTMLMediaElement, "src"],
      [window.HTMLSourceElement, "src"], [window.HTMLLinkElement, "href"], [window.HTMLEmbedElement, "src"],
      [window.HTMLObjectElement, "data"], [window.HTMLVideoElement, "poster"], [window.HTMLTrackElement, "src"],
    ];
    const attrNames = new Set(["src", "href", "data", "poster"]);
    for (const [C, p] of props) {
      if (!C) continue;
      const d = Object.getOwnPropertyDescriptor(C.prototype, p);
      if (!d || !d.set) continue;
      Object.defineProperty(C.prototype, p, { configurable: true, enumerable: d.enumerable, get: d.get, set(v) { d.set.call(this, mapUrl(v)); } });
    }
    const SA = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (attrNames.has(String(name).toLowerCase()) && /^(IMG|SCRIPT|AUDIO|VIDEO|SOURCE|LINK|EMBED|OBJECT|TRACK)$/.test(this.tagName)) value = mapUrl(value);
      return SA.call(this, name, value);
    };
    if (window.Worker) {
      const W = window.Worker;
      window.Worker = function (u, o) { return new W(mapUrl(u), o); };
      window.Worker.prototype = W.prototype;
    }
    if (window.Audio) {
      const A = window.Audio;
      window.Audio = function (src) { const a = new A(); if (src !== undefined) a.src = src; return a; };
      window.Audio.prototype = A.prototype;
    }
    window.__vfs = { files: M.files.length, lookup: (u) => !!lookup(u) };

    const start = () => {
      const doc = new DOMParser().parseFromString(M.html, "text/html");
      doc.querySelectorAll("base, meta[http-equiv]").forEach((n) => {
        if (n.tagName === "BASE" || /content-security-policy/i.test(n.getAttribute("http-equiv"))) n.remove();
      });
      const base = doc.createElement("base");
      base.setAttribute("href", M.base);
      doc.head.prepend(base);
      const fix = (n, attr) => {
        const v = n.getAttribute(attr);
        if (!v) return;
        const abs = resolve(v, M.base);
        const b = abs && blobFor(abs);
        if (b) n.setAttribute(attr, b);
      };
      doc.querySelectorAll("script[src],img[src],audio[src],video[src],source[src],embed[src],track[src],input[src]").forEach((n) => fix(n, "src"));
      doc.querySelectorAll("link[href]").forEach((n) => { if (/stylesheet|icon|preload|modulepreload|manifest/i.test(n.rel)) fix(n, "href"); });
      doc.querySelectorAll("object[data]").forEach((n) => fix(n, "data"));
      doc.querySelectorAll("video[poster]").forEach((n) => fix(n, "poster"));
      doc.querySelectorAll("[style]").forEach((n) => n.setAttribute("style", rewriteCss(n.getAttribute("style"), M.base)));
      doc.querySelectorAll("style").forEach((n) => { n.textContent = rewriteCss(n.textContent, M.base); });
      doc.querySelectorAll("script:not([src])").forEach((n) => { if (n.type === "module") n.textContent = rewriteJs(n.textContent, M.page); });
      doc.querySelectorAll("[integrity],[nonce]").forEach((n) => { n.removeAttribute("integrity"); n.removeAttribute("nonce"); });
      if (M.fs) { const fsScript = doc.createElement("script"); fsScript.textContent = M.fs; (doc.body || doc.documentElement).appendChild(fsScript); }
      const html = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML;
      document.open();
      document.write(html);
      document.close();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
    else setTimeout(start, 0);
  }

  async function packUniversal(items, opts, { log, progress, signal }) {
    const win = state.win;
    const list = items.filter((it) => isHttp(it.url));
    log("Packing " + list.length + " files into a single self-contained HTML (virtual filesystem)...");
    const files = new Array(list.length), blocks = new Array(list.length);
    let bytes = 0, done = 0, failed = 0;
    await pool(list, opts.stealth ? 1 : Math.min(4, opts.concurrency), async (it, i) => {
      let data;
      try { data = await getData(it, signal); }
      catch (e) { if (signal.aborted) throw e; failed++; log("Failed: " + it.path + " (" + e.message + ")", "err"); return; }
      finally { progress(++done, list.length, bytes, it.path); }
      if (COMPRESSED_SUFFIX.test(it.ext)) data = await maybeDecompress(data, it.path, log);
      bytes += data.length;
      const k = it.inner === "css" ? "css" : /^(m?js|cjs)$/.test(it.inner) ? "js" : "";
      files[i] = { u: it.url, t: MIME[it.inner] || "application/octet-stream", k, i: String(i) };
      blocks[i] = dataBlock(i, await toB64(data));
    }, signal);
    if (bytes > 400 * 1048576) log("Output is large (" + fmtBytes(bytes) + "); browsers may struggle to open it", "warn");
    const M = {
      page: win.location.href.split("#")[0],
      base: win.document.baseURI,
      html: await getPageHtml(win, opts.originalHtml),
      files: files.filter(Boolean),
      fs: opts.fsButton ? FS_SNIPPET : null,
    };
    const boot = "(" + vfsBoot.toString() + ")(" + escJson(JSON.stringify(M)) + ");";
    const name = siteNameOf(win);
    triggerDownload([
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + name + '</title></head><body style="background:#000">',
      ...blocks.filter(Boolean),
      "<" + "script>" + escScript(boot) + "</" + "script></body></html>",
    ], name + "-standalone.html", "text/html");
    if (failed) log(failed + " file(s) missing; the page will try the network for them", "warn");
  }

  async function packUnity(items, opts, { log, progress, signal }) {
    const win = state.win;
    const urls = items.map((x) => x.url);
    const bare = (u) => u.split("?")[0];
    const fetchBytes = async (url) => {
      const it = state.byUrl.get(url) || { url, win, blob: null };
      return getData(it, signal);
    };
    const pageCss = "html,body{width:100%;height:100%;margin:0;overflow:hidden;background:#000}";
    const name = siteNameOf(win);
    const legacyLoader = urls.find((u) => /UnityLoader\.js$/i.test(bare(u)));
    const legacyJson = urls.find((u) => /\/Build\/[^/]+\.json$/i.test(bare(u)));
    const modernLoader = urls.find((u) => /\.loader\.js$/i.test(bare(u)));

    if (legacyLoader && legacyJson) {
      log("Packing legacy Unity WebGL...");
      const baseDir = bare(legacyJson).replace(/[^/]*$/, "");
      const loaderCode = await (await realFetch(win, legacyLoader)).text();
      const config = await (await realFetch(win, legacyJson)).json();
      const keys = ["dataUrl", "wasmCodeUrl", "wasmFrameworkUrl", "asmCodeUrl", "asmMemoryUrl", "asmFrameworkUrl"].filter((k) => config[k]);
      const blocks = [], map = {};
      let total = 0;
      for (let i = 0; i < keys.length; i++) {
        progress(i + 1, keys.length, total, config[keys[i]]);
        const bytes = await maybeDecompress(await fetchBytes(new URL(config[keys[i]], baseDir).href), config[keys[i]], log);
        total += bytes.length;
        blocks.push(dataBlock("u" + i, await toB64(bytes)));
        map[keys[i]] = "u" + i;
      }
      const boot = blobRuntime +
        "(()=>{const CONFIG=" + escJson(JSON.stringify(config)) + ",MAP=" + JSON.stringify(map) + ",BASE=" + JSON.stringify(baseDir) + ";" +
        "for(const k in MAP)CONFIG[k]=__blobUrl(MAP[k],'application/octet-stream');" +
        "const json=URL.createObjectURL(new Blob([JSON.stringify(CONFIG)],{type:'application/json'}));" +
        "window.gameInstance=UnityLoader.instantiate('unityContainer',json,{Module:{resolveBuildUrl:u=>/^(blob:|data:|https?:)/.test(u)?u:BASE+u}});})();";
      triggerDownload([
        '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + name + "</title><style>" + pageCss + "#unityContainer{width:100%;height:100%}</style></head><body><div id=\"unityContainer\"></div>",
        ...blocks,
        "<" + "script>" + escScript(loaderCode) + "</" + "script>",
        "<" + "script>" + escScript(boot) + "</" + "script>",
        opts.fsButton ? "<" + "script>" + escScript(FS_SNIPPET) + "</" + "script>" : "",
        "</body></html>",
      ], name + "-standalone.html", "text/html");
      return true;
    }
    if (modernLoader) {
      const findF = (rx) => urls.find((u) => rx.test(bare(u)));
      const fw = findF(/\.framework\.js(\.unityweb|\.br|\.gz)?$/i);
      const dt = findF(/\.data(\.unityweb|\.br|\.gz)?$/i);
      const ws = findF(/\.wasm(\.unityweb|\.br|\.gz)?$/i);
      if (!(fw && dt && ws)) { log("Unity loader found but framework/data/wasm missing", "warn"); return false; }
      log("Packing modern Unity WebGL...");
      const loaderCode = await (await realFetch(win, modernLoader)).text();
      const parts = [[fw, "application/javascript"], [dt, "application/octet-stream"], [ws, "application/wasm"]];
      const blocks = [];
      let total = 0;
      for (let i = 0; i < parts.length; i++) {
        progress(i + 1, parts.length, total, baseName(parts[i][0]));
        const bytes = await maybeDecompress(await fetchBytes(parts[i][0]), baseName(parts[i][0]), log);
        total += bytes.length;
        blocks.push(dataBlock("u" + i, await toB64(bytes)));
      }
      const streaming = new URL("StreamingAssets", win.location.href).href;
      const boot = blobRuntime +
        "(async()=>{const c=document.querySelector('#unity-canvas');" +
        "window.unityInstance=await createUnityInstance(c,{frameworkUrl:__blobUrl('u0','application/javascript'),dataUrl:__blobUrl('u1','application/octet-stream')," +
        "codeUrl:__blobUrl('u2','application/wasm'),streamingAssetsUrl:" + JSON.stringify(streaming) + "," +
        "companyName:'Offline',productName:" + JSON.stringify(name) + ",productVersion:'1.0'});})()" +
        ".catch(e=>{document.body.style.color='#fff';document.body.textContent='Failed to start: '+e});";
      triggerDownload([
        '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + name + "</title><style>" + pageCss + "#unity-canvas{width:100%;height:100%;display:block}</style></head><body><canvas id=\"unity-canvas\" tabindex=\"-1\"></canvas>",
        ...blocks,
        "<" + "script>" + escScript(loaderCode) + "</" + "script>",
        "<" + "script>" + escScript(boot) + "</" + "script>",
        opts.fsButton ? "<" + "script>" + escScript(FS_SNIPPET) + "</" + "script>" : "",
        "</body></html>",
      ], name + "-standalone.html", "text/html");
      return true;
    }
    return false;
  }

  async function packInline(opts, { log, progress }) {
    const win = state.win, srcDoc = win.document;
    log("Inlining CSS & JS (other assets keep loading from the original site)...");
    const html = await getPageHtml(win, opts.originalHtml);
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("base").forEach((b) => b.remove());
    const base = doc.createElement("base");
    base.setAttribute("href", srcDoc.baseURI);
    doc.head.prepend(base);
    const links = [...doc.querySelectorAll('link[rel~="stylesheet"][href]')];
    const scripts = [...doc.querySelectorAll("script[src]")];
    const total = links.length + scripts.length;
    let done = 0;
    for (const link of links) {
      progress(++done, total, 0, link.getAttribute("href"));
      try {
        const href = new URL(link.getAttribute("href"), srcDoc.baseURI).href;
        let css = await (await realFetch(win, href)).text();
        css = css.replace(/url\(\s*(['"]?)(?!data:|blob:|#)([^'")]+)\1\s*\)/gi, (m, q, p) => {
          try { return "url(" + q + new URL(p, href).href + q + ")"; } catch { return m; }
        }).replace(/@import\s+(['"])(?!https?:|data:)([^'"]+)\1/gi, (m, q, p) => {
          try { return "@import " + q + new URL(p, href).href + q; } catch { return m; }
        });
        const s = doc.createElement("style");
        if (link.media) s.media = link.media;
        s.textContent = css;
        link.replaceWith(s);
      } catch (e) { log("Kept external CSS " + link.getAttribute("href"), "warn"); }
    }
    for (const sc of scripts) {
      progress(++done, total, 0, sc.getAttribute("src"));
      try {
        const src = new URL(sc.getAttribute("src"), srcDoc.baseURI).href;
        const code = await (await realFetch(win, src)).text();
        const s = doc.createElement("script");
        for (const a of sc.attributes) if (!/^(src|integrity|crossorigin|async|defer|nonce)$/i.test(a.name)) s.setAttribute(a.name, a.value);
        s.textContent = escScript(code);
        sc.replaceWith(s);
      } catch (e) { log("Kept external script " + sc.getAttribute("src"), "warn"); }
    }
    if (opts.fsButton) { const fsScript = doc.createElement("script"); fsScript.textContent = FS_SNIPPET; doc.body.appendChild(fsScript); }
    triggerDownload(["<!DOCTYPE html>\n", doc.documentElement.outerHTML], siteNameOf(win) + "-inline.html", "text/html");
  }

  async function exportStandalone(items, opts, ctx) {
    const mode = opts.standaloneMode;
    const isUnity = state.engines.some((e) => e.startsWith("Unity"));
    if (mode === "unity" || (mode === "auto" && isUnity)) {
      if (await packUnity(state.items, opts, ctx)) return;
      if (mode === "unity") return;
      ctx.log("Falling back to universal packer", "warn");
    }
    if (mode === "inline") return packInline(opts, ctx);
    return packUniversal(items, opts, ctx);
  }

  // ───────────────────────────── UI ─────────────────────────────
  // Built without innerHTML (works on Trusted-Types pages) inside a shadow root (page CSS can't leak in).
  const el = (tag, props = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "style") n.style.cssText = v;
      else if (k.startsWith("on")) n[k] = v;
      else if (k in n && k !== "list") n[k] = v;
      else n.setAttribute(k, v);
    }
    for (const c of [].concat(kids)) if (c != null && c !== false) n.append(c);
    return n;
  };
  const ICONS = {
    logo: "M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
    x: "M18 6 6 18M6 6l12 12",
    minus: "M5 12h14",
    plus: "M12 5v14M5 12h14",
    refresh: "M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6",
    search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35",
    download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
    code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    terminal: "M4 17l6-6-6-6M12 19h8",
    camera: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    external: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3",
    stop: "M6 6h12v12H6z",
    box: "M21 16V8l-9-5-9 5v8l9 5 9-5zM3.3 7 12 12l8.7-5M12 22V12",
    check: "M20 6 9 17l-5-5",
    pause: "M6 4h4v16H6zM14 4h4v16h-4z",
    play: "M6 3l14 9-14 9V3z",
    trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6",
    radio: "M4.9 19.1a10 10 0 0 1 0-14.2M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M19.1 4.9a10 10 0 0 1 0 14.2M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
    users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
    maximize: "M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3",
    restore: "M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3",
    inbox: "M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
  };
  const SVGNS = "http://www.w3.org/2000/svg";
  const icon = (name, size = 16) => {
    const s = document.createElementNS(SVGNS, "svg");
    for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
    const p = document.createElementNS(SVGNS, "path");
    p.setAttribute("d", ICONS[name]);
    s.appendChild(p);
    return s;
  };
  const TYPE_COLORS = {
    "3D Model": "#a78bfa", Texture: "#34d399", Audio: "#fbbf24", Video: "#f472b6", Font: "#22d3ee",
    "Bundle / Binary": "#fb923c", Script: "#60a5fa", "Page / Style": "#fb7185", Data: "#2dd4bf", Other: "#94a3b8",
  };
  const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };
  const colorize = (node, type) => {
    const c = TYPE_COLORS[type] || TYPE_COLORS.Other;
    node.style.setProperty("--c", c);
    node.style.setProperty("--cbg", tint(c, 0.13));
    return node;
  };
  const btn = (label, iconName, cls = "", title = "") => el("button", { className: "btn " + cls, title }, [iconName ? icon(iconName, 15) : null, label ? el("span", { textContent: label }) : null]);
  const iconBtn = (iconName, title) => el("button", { className: "ib", title, "aria-label": title }, icon(iconName, 16));

  const host = el("div", { id: "__gr_overlay" });
  host.style.cssText = "all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;";
  const root = host.attachShadow({ mode: "open" });
  root.append(el("style", {
    textContent: `
      *{box-sizing:border-box;margin:0;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
      .panel{--bg:#0a0d14;--bg2:#0f1320;--bg3:#161b2b;--line:#1d2335;--line2:#29314b;--text:#e7eaf3;--muted:#8d96ae;--dim:#5d6682;
        --ok:#34d399;--warn:#fbbf24;--err:#f87171;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
        position:relative;width:min(720px,calc(100vw - 24px));max-height:calc(100vh - 32px);display:flex;flex-direction:column;
        color:var(--text);font-size:13px;line-height:1.4;color-scheme:dark;
        background:radial-gradient(120% 60% at 0% 0%,rgba(99,102,241,.13),transparent 60%),linear-gradient(180deg,#11152299,#0a0d14f7),#0a0d14;
        border:1px solid var(--line2);border-radius:16px;overflow:hidden;
        box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 30px 80px -20px rgba(0,0,0,.85),0 0 70px -35px rgba(124,58,237,.7);
        animation:pop .24s cubic-bezier(.2,.9,.3,1.15)}
      @keyframes pop{from{opacity:0;transform:translateY(-10px) scale(.98)}}
      @keyframes fade{from{opacity:0;transform:translateY(4px)}}
      @keyframes spin{to{transform:rotate(360deg)}}
      @keyframes pulse{0%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}70%,100%{box-shadow:0 0 0 7px rgba(52,211,153,0)}}
      @keyframes shimmer{to{background-position:-200% 0}}
      *{scrollbar-width:thin;scrollbar-color:#2a3350 transparent}
      ::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-thumb{background:#2a3350;border-radius:10px;border:3px solid transparent;background-clip:padding-box}

      .hdr{display:flex;align-items:center;gap:11px;padding:12px 12px 12px 14px;cursor:grab;user-select:none}
      .hdr:active{cursor:grabbing}
      .logo{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;color:#fff;flex-shrink:0;
        background:linear-gradient(135deg,#6366f1,#a855f7);box-shadow:0 6px 16px -6px rgba(139,92,246,.9),inset 0 1px 0 rgba(255,255,255,.25)}
      .busy .logo svg{animation:spin 1.4s linear infinite}
      .ttl{display:flex;flex-direction:column;min-width:0;gap:1px}
      .ttl b{font-size:14px;font-weight:650;letter-spacing:.15px}
      .ttl b em{font-style:normal;font-size:10px;font-weight:700;color:#c4b5fd;background:rgba(139,92,246,.18);padding:1px 6px;border-radius:999px;margin-left:6px;vertical-align:2px}
      .ttl span{font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}
      .engines{flex:1;display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;min-width:0}
      .eng{font-size:10.5px;font-weight:650;padding:3px 9px;border-radius:999px;color:#c7d2fe;background:rgba(99,102,241,.14);border:1px solid rgba(99,102,241,.35);white-space:nowrap}
      .ib{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;border:1px solid transparent;background:transparent;color:var(--muted);cursor:pointer;padding:0;flex-shrink:0;transition:all .15s}
      .ib:hover{background:var(--bg3);color:var(--text);border-color:var(--line2)}
      .ib.close:hover{background:rgba(248,113,113,.12);color:#fca5a5;border-color:rgba(248,113,113,.35)}

      .tabs{display:flex;gap:2px;padding:0 10px;border-bottom:1px solid var(--line)}
      .tab{position:relative;background:none;border:none;color:var(--muted);font-size:12.5px;font-weight:600;padding:9px 12px 11px;cursor:pointer;display:flex;gap:7px;align-items:center;transition:color .15s}
      .tab:hover{color:var(--text)}
      .tab.on{color:var(--text)}
      .tab.on::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:2px;border-radius:2px;background:linear-gradient(90deg,#6366f1,#a855f7)}
      .badge{font-size:10px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--bg3);color:var(--muted);border:1px solid var(--line2);font-variant-numeric:tabular-nums}
      .badge.alert{background:rgba(251,191,36,.14);color:var(--warn);border-color:rgba(251,191,36,.4)}
      .content{flex:1;min-height:0;overflow:auto;padding:12px 14px 14px}
      .pane{display:flex;flex-direction:column;gap:10px;animation:fade .18s}

      .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
      .stat{background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:9px 12px;min-width:0}
      .stat .k{font-size:10px;text-transform:uppercase;letter-spacing:.8px;color:var(--dim);font-weight:700;display:flex;align-items:center;gap:6px}
      .stat .v{font-size:19px;font-weight:700;margin-top:3px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.2px}
      .stat .v small{font-size:12px;color:var(--dim);font-weight:600;margin-left:2px}
      .dot{width:7px;height:7px;border-radius:50%;background:var(--dim);display:inline-block}
      .dot.on{background:var(--ok);animation:pulse 1.8s infinite}

      .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .field{display:flex;align-items:center;gap:8px;background:var(--bg2);border:1px solid var(--line);border-radius:10px;padding:0 10px;height:34px;color:var(--dim);flex:1;min-width:170px;transition:border-color .15s,box-shadow .15s}
      .field:focus-within{border-color:#5b5ff0;box-shadow:0 0 0 3px rgba(99,102,241,.22);color:var(--muted)}
      .field input{flex:1;background:none;border:none;outline:none;color:var(--text);font-size:12.5px;min-width:0;height:100%}
      .field input::placeholder{color:var(--dim)}
      select,.num{height:34px;background:var(--bg2);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:0 10px;font-size:12.5px;outline:none;cursor:pointer;transition:border-color .15s}
      select:hover,.num:hover{border-color:var(--line2)}
      select:focus,.num:focus{border-color:#5b5ff0;box-shadow:0 0 0 3px rgba(99,102,241,.22)}
      select.grow{flex:1;min-width:0}
      .num{width:70px;cursor:text}
      .seg{display:flex;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--bg2);height:34px}
      .seg button{background:none;border:none;border-right:1px solid var(--line);color:var(--muted);padding:0 12px;font-size:12px;font-weight:600;cursor:pointer;transition:all .12s}
      .seg button:last-child{border-right:none}
      .seg button:hover{background:var(--bg3);color:var(--text)}
      .btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:34px;padding:0 14px;border-radius:10px;border:1px solid var(--line2);background:var(--bg3);color:var(--text);
        font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;transition:transform .08s,background .15s,border-color .15s,filter .15s,box-shadow .15s}
      .btn:hover:not(:disabled){background:#1d2337;border-color:#3b4669}
      .btn:active:not(:disabled){transform:translateY(1px)}
      .btn:focus-visible,.tab:focus-visible,.ib:focus-visible,.seg button:focus-visible{outline:2px solid #818cf8;outline-offset:2px}
      .btn:disabled{opacity:.45;cursor:not-allowed}
      .btn.primary{border-color:transparent;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;box-shadow:0 8px 20px -10px rgba(124,58,237,.95),inset 0 1px 0 rgba(255,255,255,.18)}
      .btn.primary:hover:not(:disabled){filter:brightness(1.12);background:linear-gradient(135deg,#6366f1,#8b5cf6)}
      .btn.danger{background:rgba(248,113,113,.1);border-color:rgba(248,113,113,.4);color:#fecaca}
      .btn.danger:hover:not(:disabled){background:rgba(248,113,113,.18);border-color:rgba(248,113,113,.6)}
      .btn.spin svg{animation:spin 1s linear infinite}

      .chips{display:flex;gap:6px;flex-wrap:wrap}
      .chip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:550;padding:4px 10px;border-radius:999px;background:var(--bg2);border:1px solid var(--line);cursor:pointer;color:var(--muted);transition:all .15s;user-select:none}
      .chip:hover{color:var(--text);border-color:var(--line2)}
      .chip i{width:7px;height:7px;border-radius:50%;background:var(--c,#818cf8)}
      .chip .n{color:var(--dim);font-variant-numeric:tabular-nums;font-weight:650}
      .chip.on{color:var(--text);border-color:var(--c,#6366f1);background:var(--cbg,rgba(99,102,241,.15))}
      .chip.on .n{color:var(--c,#a5b4fc)}

      .listwrap{border:1px solid var(--line);border-radius:12px;background:var(--bg2);overflow:hidden}
      .list{overflow:auto;max-height:34vh;min-height:140px}
      .item{display:flex;align-items:center;gap:10px;padding:7px 12px;border-bottom:1px solid rgba(29,35,53,.75);cursor:pointer;font-size:12px;transition:background .1s}
      .item:last-child{border-bottom:none}
      .item:hover{background:rgba(255,255,255,.028)}
      .item.sel{background:rgba(99,102,241,.13);box-shadow:inset 3px 0 0 #6366f1}
      .item.off .path,.item.off .type,.item.off .size{opacity:.42}
      .cb{appearance:none;-webkit-appearance:none;width:16px;height:16px;border-radius:5px;border:1.5px solid #3b4669;background:transparent;cursor:pointer;flex-shrink:0;position:relative;margin:0;transition:all .12s}
      .cb:hover{border-color:#6366f1}
      .cb:checked{background:#6366f1;border-color:#6366f1}
      .cb:checked::after{content:"";position:absolute;left:4.5px;top:1.5px;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
      .type{display:inline-flex;align-items:center;gap:6px;font-size:10.5px;font-weight:700;padding:3px 8px;border-radius:6px;min-width:104px;flex-shrink:0;color:var(--c);background:var(--cbg)}
      .type i{width:6px;height:6px;border-radius:50%;background:var(--c);flex-shrink:0}
      .path{display:flex;min-width:0;flex:1;font-family:var(--mono);font-size:11.5px}
      .dir{color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;direction:rtl;min-width:0;flex:0 1 auto}
      .name{color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 0 auto;max-width:78%}
      .src{font-size:9.5px;font-weight:800;letter-spacing:.6px;padding:2px 6px;border-radius:5px;text-transform:uppercase;flex-shrink:0;background:rgba(148,163,184,.12);color:#cbd5e1}
      .src.live{background:rgba(52,211,153,.13);color:#6ee7b7}
      .src.blob{background:rgba(167,139,250,.15);color:#c4b5fd}
      .src.deep{background:rgba(251,191,36,.13);color:#fcd34d}
      .src.cache{background:rgba(34,211,238,.13);color:#67e8f9}
      .size{font-size:11px;color:var(--dim);flex-shrink:0;font-variant-numeric:tabular-nums;min-width:58px;text-align:right}
      .empty{padding:34px 12px;text-align:center;color:var(--dim);display:flex;flex-direction:column;align-items:center;gap:8px;font-size:12.5px}
      .empty svg{opacity:.6}
      .more{font-size:11.5px;color:var(--dim);text-align:center;padding:8px}

      .preview{border:1px solid var(--line);border-radius:12px;background:var(--bg2);overflow:hidden;animation:fade .18s}
      .ph{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 12px;border-bottom:1px solid var(--line);background:rgba(255,255,255,.015)}
      .pt{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
      .pt b{font-size:12.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-family:var(--mono)}
      .pt span{font-size:11px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .ph .btn{height:30px;padding:0 10px;font-size:12px}
      .pbody{max-height:30vh;overflow:auto;padding:12px}
      .pbody img,.pbody video{max-width:100%;max-height:26vh;display:block;margin:auto;border-radius:6px;
        background:repeating-conic-gradient(#1a2030 0 25%,#111522 0 50%) 0 0/16px 16px}
      .pbody audio{width:100%}
      .pbody pre{font-family:var(--mono);font-size:11px;line-height:1.55;white-space:pre-wrap;word-break:break-all;color:#b8c0d6}
      .meta{font-size:11.5px;color:var(--muted);text-align:center;margin-top:8px}
      .thumbs{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
      .thumbs img{width:76px;height:76px;object-fit:contain;border:1px solid var(--line2);border-radius:8px;margin:0}
      .fontprev{font-size:24px;line-height:1.35;text-align:center;padding:8px}

      .group{background:var(--bg2);border:1px solid var(--line);border-radius:12px;overflow:hidden}
      .seg button.on{background:rgba(99,102,241,.22);color:#fff}
      .feed{border:1px solid var(--line);border-radius:12px;background:#070a10;overflow:auto;max-height:42vh;min-height:240px;font-size:12px}
      .frow{display:flex;align-items:center;gap:8px;padding:5px 10px;border-bottom:1px solid rgba(29,35,53,.6);cursor:pointer;white-space:nowrap}
      .frow:hover{background:rgba(255,255,255,.03)}
      .frow.sel{background:rgba(99,102,241,.15)!important;box-shadow:inset 3px 0 0 #6366f1!important}
      .frow.pl{box-shadow:inset 3px 0 0 rgba(52,211,153,.6)}
      .frow.pev{background:rgba(52,211,153,.07)}
      .frow.pev .fsum{color:#d1fae5;font-family:inherit;font-size:12px;font-weight:550}
      .frow.lerr .fsum{color:#fca5a5}.frow.lwarn .fsum{color:#fde68a}
      .fts{font-family:var(--mono);font-size:10.5px;color:#4a5371;flex-shrink:0}
      .fdir{width:12px;text-align:center;font-weight:800;flex-shrink:0}.fdir.in{color:#34d399}.fdir.out{color:#60a5fa}.fdir.none{color:#3d4560}
      .fk{font-size:9.5px;font-weight:800;letter-spacing:.5px;padding:2px 6px;border-radius:5px;color:var(--c);background:var(--cbg);flex-shrink:0;min-width:48px;text-align:center}
      .fconn{font-size:11px;color:var(--dim);max-width:160px;overflow:hidden;text-overflow:ellipsis;flex-shrink:0}
      .fev{font-weight:650;color:var(--text);max-width:230px;overflow:hidden;text-overflow:ellipsis;flex-shrink:0}
      .fsum{font-family:var(--mono);font-size:11px;color:#9aa3bb;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
      .frep{font-size:10px;font-weight:800;color:#c4b5fd;background:rgba(139,92,246,.16);padding:1px 7px;border-radius:999px;flex-shrink:0}
      .sect{background:var(--bg2);border:1px solid var(--line);border-radius:12px;overflow:hidden}
      .ptable{max-height:32vh;overflow:auto}
      .prow{display:flex;align-items:center;gap:12px;padding:8px 12px;border-top:1px solid rgba(29,35,53,.75);cursor:pointer;transition:background .1s}
      .prow:hover{background:rgba(255,255,255,.03)}
      .avw{position:relative;flex-shrink:0;display:block}
      .av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:800;color:#fff;letter-spacing:.3px}
      .avw .dot{position:absolute;right:-2px;bottom:-2px;border:2px solid var(--bg2);width:11px;height:11px}
      .pn{display:flex;flex-direction:column;min-width:0;width:170px;flex-shrink:0}
      .pn b{font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pn span{font-size:10.5px;color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pw{flex:1;min-width:0;font-size:12px;color:#c7d2fe;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .pp{font-family:var(--mono);font-size:11px;color:var(--dim);flex-shrink:0}
      .pl2{font-size:11px;color:var(--muted);width:62px;text-align:right;flex-shrink:0}
      .pc{font-size:11px;color:var(--dim);width:64px;text-align:right;flex-shrink:0;font-variant-numeric:tabular-nums}
      .pact{max-height:26vh;overflow:auto;padding:2px 0 6px}
      .arow{display:flex;gap:10px;align-items:baseline;padding:5px 12px;font-size:12px}
      .arow b{color:#6ee7b7;flex-shrink:0;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .arow span:last-child{color:var(--text);font-family:var(--mono);font-size:11.5px}
      .panel.max{width:calc(100vw - 24px);height:calc(100vh - 24px);max-height:none}
      .panel.max .list{max-height:calc(100vh - 480px);min-height:200px}
      .panel.max .feed{max-height:none;height:calc(100vh - 300px)}
      .panel.max .ptable{max-height:calc(100vh - 560px);min-height:160px}
      .panel.max .log{max-height:none;height:calc(100vh - 250px)}
      .group h5,.sect h5{font-size:10px;text-transform:uppercase;letter-spacing:.9px;color:var(--dim);padding:11px 12px 5px;font-weight:800}
      .opt{display:flex;align-items:center;gap:12px;padding:9px 12px;cursor:pointer;transition:background .12s}
      .opt:hover{background:rgba(255,255,255,.02)}
      .opt+.opt{border-top:1px solid rgba(29,35,53,.75)}
      .opt .t{flex:1;min-width:0}
      .opt .t b{display:block;font-size:12.5px;font-weight:600}
      .opt .t span{display:block;font-size:11px;color:var(--dim);margin-top:2px;line-height:1.35}
      .sw{appearance:none;-webkit-appearance:none;width:36px;height:21px;border-radius:999px;background:#262e46;position:relative;cursor:pointer;flex-shrink:0;transition:background .2s;margin:0;border:1px solid #313a58}
      .sw::after{content:"";position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#aab3c8;transition:transform .2s cubic-bezier(.3,1.4,.5,1),background .2s;box-shadow:0 1px 3px rgba(0,0,0,.45)}
      .sw:checked{background:linear-gradient(135deg,#6366f1,#8b5cf6);border-color:transparent}
      .sw:checked::after{transform:translateX(15px);background:#fff}
      .sw:disabled{opacity:.35;cursor:not-allowed}
      .tools{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .tool{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:11px 12px;border-radius:12px;border:1px solid var(--line);background:var(--bg2);color:var(--text);cursor:pointer;text-align:left;transition:all .15s}
      .tool:hover{border-color:#3b4669;background:#121727;transform:translateY(-1px)}
      .tool svg{color:#a5b4fc}
      .tool b{font-size:12.5px;font-weight:650}
      .tool span{font-size:11px;color:var(--dim);line-height:1.35}
      .grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}

      .log{background:#06080d;border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-height:240px;max-height:48vh;overflow:auto;
        font-family:var(--mono);font-size:11.5px;line-height:1.7;color:#aab3c8}
      .ln{display:flex;gap:10px}
      .ln .ts{color:#3d4560;flex-shrink:0}
      .ln.ok{color:var(--ok)}.ln.warn{color:var(--warn)}.ln.err{color:var(--err)}

      .foot{border-top:1px solid var(--line);padding:10px 14px 12px;display:flex;flex-direction:column;gap:9px;background:rgba(5,7,11,.55)}
      .prog{height:4px;border-radius:4px;background:var(--bg3);overflow:hidden}
      .panel:not(.busy) .prog{opacity:.35}
      .fill{height:100%;width:0;border-radius:4px;background:linear-gradient(90deg,#6366f1,#a855f7,#34d399,#6366f1);background-size:200% 100%;transition:width .25s ease;animation:shimmer 2.5s linear infinite}
      .fbar{display:flex;align-items:center;gap:8px}
      .status{flex:1;min-width:0;font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

      .toast{position:absolute;left:50%;bottom:78px;transform:translate(-50%,10px);opacity:0;pointer-events:none;display:flex;gap:8px;align-items:center;white-space:nowrap;
        background:#0d1a17;border:1px solid rgba(52,211,153,.45);color:#d1fae5;padding:9px 14px;border-radius:11px;font-size:12px;font-weight:550;
        box-shadow:0 14px 34px -12px rgba(0,0,0,.9);transition:opacity .25s,transform .25s;max-width:90%;overflow:hidden;text-overflow:ellipsis}
      .toast svg{color:var(--ok);flex-shrink:0}
      .toast.show{opacity:1;transform:translate(-50%,0)}

      .panel.min .tabs,.panel.min .content,.panel.min .foot{display:none}
      .panel.min{width:auto;min-width:300px}
      [hidden]{display:none!important}
      @media (max-width:560px){.stats{grid-template-columns:repeat(2,1fr)}.tools,.grid2{grid-template-columns:1fr}.engines{display:none}.type{min-width:0}.status{display:none}.pn{width:110px}.pp,.pc,.fconn{display:none}}
    `,
  }));

  // ── option switches ──
  const ui = {};
  const opt = (key, title, desc, checked) => {
    const input = el("input", { type: "checkbox", className: "sw", checked });
    ui[key] = input;
    return el("label", { className: "opt" }, [el("div", { className: "t" }, [el("b", { textContent: title }), el("span", { textContent: desc })]), input]);
  };
  const optRow = (title, desc, control) => el("div", { className: "opt" }, [el("div", { className: "t" }, [el("b", { textContent: title }), el("span", { textContent: desc })]), control]);
  const group = (title, kids) => el("div", { className: "group" }, [el("h5", { textContent: title }), ...kids]);

  // ── header ──
  ui.sub = el("span", { textContent: location.hostname || "local page" });
  ui.engines = el("div", { className: "engines" });
  ui.max = iconBtn("maximize", "Maximize (double-click header)");
  ui.min = iconBtn("minus", "Minimize (Alt+Shift+A)");
  ui.close = iconBtn("x", "Close and remove hooks");
  ui.close.classList.add("close");
  ui.hdr = el("div", { className: "hdr" }, [
    el("div", { className: "logo" }, icon("logo", 17)),
    el("div", { className: "ttl" }, [el("b", {}, ["Asset Ripper", el("em", { textContent: "2.1" })]), ui.sub]),
    ui.engines, ui.max, ui.min, ui.close,
  ]);

  // ── tabs ──
  ui.badgeAssets = el("span", { className: "badge", textContent: "0" });
  ui.badgeLog = el("span", { className: "badge", textContent: "0", hidden: true });
  ui.badgeLive = el("span", { className: "badge", textContent: "0", hidden: true });
  const tabDefs = [["assets", "Assets", ui.badgeAssets], ["live", "Live feed", ui.badgeLive], ["export", "Export & tools", null], ["activity", "Activity", ui.badgeLog]];
  ui.tabs = {};
  ui.panes = {};
  const tabBar = el("div", { className: "tabs", role: "tablist" }, tabDefs.map(([k, label, badge]) =>
    (ui.tabs[k] = el("button", { className: "tab", role: "tab", onclick: () => showTab(k) }, [label, badge]))));
  let activeTab = "assets", unseenLog = 0;
  function showTab(k) {
    activeTab = k;
    for (const [key, t] of Object.entries(ui.tabs)) { t.classList.toggle("on", key === k); t.setAttribute("aria-selected", String(key === k)); }
    for (const [key, p] of Object.entries(ui.panes)) p.hidden = key !== k;
    if (k === "live" && typeof feedState !== "undefined") { feedState.full = true; if (feedState.view === "feed") { feedState.unseen = 0; ui.badgeLive.hidden = true; } flushFeed(); }
    if (k === "activity") { unseenLog = 0; ui.badgeLog.hidden = true; ui.badgeLog.classList.remove("alert"); ui.log.scrollTop = ui.log.scrollHeight; }
  }

  // ── assets pane ──
  ui.frame = el("select", { className: "grow", title: "Which window or iframe to rip" });
  ui.rescan = btn("Rescan", "refresh");
  const stat = (label, extra) => {
    const v = el("div", { className: "v", textContent: "0" });
    return { v, node: el("div", { className: "stat" }, [el("div", { className: "k" }, [extra, label]), v]) };
  };
  ui.liveDot = el("span", { className: "dot" });
  const sTotal = stat("Found"), sSel = stat("Selected"), sSize = stat("Size"), sLive = stat("Live", ui.liveDot);
  Object.assign(ui, { stTotal: sTotal.v, stSel: sSel.v, stSize: sSize.v, stLive: sLive.v });
  ui.filter = el("input", { type: "text", placeholder: "Search files…  (text or /regex/)", spellcheck: false });
  ui.sort = el("select", { title: "Sort" }, [["path", "Path"], ["size", "Largest"], ["type", "Type"], ["new", "Newest"], ["source", "Source"]]
    .map(([v, t]) => el("option", { value: v, textContent: "Sort: " + t })));
  ui.all = el("button", { textContent: "All", title: "Select all visible" });
  ui.none = el("button", { textContent: "None", title: "Deselect all visible" });
  ui.invert = el("button", { textContent: "Invert", title: "Invert visible selection" });
  ui.chips = el("div", { className: "chips" });
  ui.list = el("div", { className: "list", role: "list" });
  ui.pTitle = el("b");
  ui.pSub = el("span");
  ui.pCopy = btn("", "copy", "", "Copy URL");
  ui.pOpen = btn("", "external", "", "Open in new tab");
  ui.pSave = btn("Save", "download");
  ui.pClose = iconBtn("x", "Close preview");
  ui.pBody = el("div", { className: "pbody" });
  ui.preview = el("div", { className: "preview", hidden: true }, [
    el("div", { className: "ph" }, [el("div", { className: "pt" }, [ui.pTitle, ui.pSub]), ui.pCopy, ui.pOpen, ui.pSave, ui.pClose]),
    ui.pBody,
  ]);
  ui.panes.assets = el("div", { className: "pane" }, [
    el("div", { className: "row" }, [ui.frame, ui.rescan]),
    el("div", { className: "stats" }, [sTotal.node, sSel.node, sSize.node, sLive.node]),
    el("div", { className: "row" }, [el("label", { className: "field" }, [icon("search", 15), ui.filter]), ui.sort, el("div", { className: "seg" }, [ui.all, ui.none, ui.invert])]),
    ui.chips,
    el("div", { className: "listwrap" }, ui.list),
    ui.preview,
  ]);

  // ── export pane ──
  ui.conc = el("input", { type: "number", className: "num", value: "6", min: "1", max: "16", title: "Parallel downloads" });
  ui.mode = el("select", { title: "How to build the standalone HTML" }, [
    ["auto", "Auto"], ["universal", "Universal (virtual FS)"], ["unity", "Unity WebGL"], ["inline", "Inline CSS/JS only"],
  ].map(([v, t]) => el("option", { value: v, textContent: t })));
  const tool = (iconName, title, desc) => el("button", { className: "tool" }, [icon(iconName, 18), el("b", { textContent: title }), el("span", { textContent: desc })]);
  ui.copyUrls = tool("copy", "Copy URLs", "Selected file URLs to clipboard");
  ui.curl = tool("terminal", "curl script", "Shell script that re-downloads everything");
  ui.shot = tool("camera", "Canvas PNG", "Screenshot of the game canvas");
  ui.panes.export = el("div", { className: "pane" }, [
    el("div", { className: "tools" }, [ui.copyUrls, ui.curl, ui.shot]),
    el("div", { className: "grid2" }, [
      el("div", { className: "pane", style: "gap:10px;animation:none" }, [
        group("Capture", [
          opt("live", "Live capture", "Catch new requests and blob: URLs while you play", true),
          opt("capture", "Capture response bodies", "Keep fetch/XHR responses in memory (≤ 768 MB)", false),
        ]),
        group("Scanning", [
          opt("deep", "Deep scan", "Read JS/JSON/CSS for files that haven't loaded yet", true),
          opt("stealth", "Stealth mode", "No probing, one download at a time, random delays", false),
          optRow("Parallel downloads", "1–16 at once", ui.conc),
        ]),
        group("Live feed", [
          opt("monitor", "Monitor network & events", "WebSocket, HTTP, iframe messages, navigation, players", true),
          opt("consoleLog", "Include console logs", "Show the page's console output in the feed", true),
          opt("hideNoise", "Hide noise", "Skip pings, heartbeats and tracker requests", true),
        ]),
      ]),
      el("div", { className: "pane", style: "gap:10px;animation:none" }, [
        group("ZIP archive", [
          opt("offline", "Offline-ready", "Rewrite URLs to local paths, add a local server", true),
          opt("original", "Original HTML source", "Use the page as served, not the live DOM", true),
          opt("unpack", "Unpack bundles", "Unity .data, Emscripten packages, GLB textures", true),
          opt("manifest", "Manifest + SHA-256", "Adds _ripper/manifest.json", true),
          opt("stream", "Stream to disk", "Write directly to a file — for huge games", false),
        ]),
        group("Exported game", [
          opt("fsBtn", "Fullscreen button", "Adds a ⛶ button to exported games (ZIP & HTML)", true),
          optRow("Standalone packer", "Auto picks Unity or the universal VFS", ui.mode),
        ]),
      ]),
    ]),
  ]);
  if (typeof window.showSaveFilePicker !== "function") { ui.stream.disabled = true; ui.stream.closest(".opt").title = "Not supported in this browser"; }

  // ── live feed pane ──
  const KIND = { ws: ["WS", "#60a5fa"], sse: ["SSE", "#22d3ee"], http: ["HTTP", "#a78bfa"], msg: ["MSG", "#f472b6"], console: ["LOG", "#94a3b8"], nav: ["NAV", "#fbbf24"], player: ["PLAYER", "#34d399"] };
  ui.fvFeed = el("button", { textContent: "Feed", className: "on" });
  ui.fvPlayers = el("button", { textContent: "Players" });
  ui.fSearch = el("input", { type: "text", placeholder: "Search events, players, URLs…", spellcheck: false });
  ui.fPause = btn("Pause", "pause", "", "Stop recording new events");
  ui.fClear = btn("", "trash", "", "Clear feed and players");
  ui.fExport = btn("", "download", "", "Export (feed → NDJSON, players → JSON)");
  ui.fChips = el("div", { className: "chips" });
  ui.feed = el("div", { className: "feed", role: "log" });
  ui.fdTitle = el("b");
  ui.fdSub = el("span");
  ui.fdCopy = btn("", "copy", "", "Copy");
  ui.fdClose = iconBtn("x", "Close");
  ui.fdPre = el("pre");
  ui.fDetail = el("div", { className: "preview", hidden: true }, [
    el("div", { className: "ph" }, [el("div", { className: "pt" }, [ui.fdTitle, ui.fdSub]), ui.fdCopy, ui.fdClose]),
    el("div", { className: "pbody" }, ui.fdPre),
  ]);
  const pStat = (label, extra) => { const v = el("div", { className: "v", textContent: "0" }); return { v, node: el("div", { className: "stat" }, [el("div", { className: "k" }, [extra, label]), v]) }; };
  ui.monDot = el("span", { className: "dot" });
  const psSeen = pStat("Players seen"), psOnline = pStat("Active now", ui.monDot), psConns = pStat("Connections"), psRate = pStat("Msgs / sec");
  ui.pTableBody = el("div", { className: "ptable" });
  ui.pActivity = el("div", { className: "pact" });
  ui.feedView = el("div", { className: "pane", style: "animation:none" }, [ui.fChips, ui.feed, ui.fDetail]);
  ui.playersView = el("div", { className: "pane", style: "animation:none", hidden: true }, [
    el("div", { className: "stats" }, [psSeen.node, psOnline.node, psConns.node, psRate.node]),
    el("div", { className: "sect" }, [el("h5", { textContent: "Players & entities" }), ui.pTableBody]),
    el("div", { className: "sect" }, [el("h5", { textContent: "Player activity" }), ui.pActivity]),
  ]);
  ui.panes.live = el("div", { className: "pane" }, [
    el("div", { className: "row" }, [
      el("div", { className: "seg" }, [ui.fvFeed, ui.fvPlayers]),
      el("label", { className: "field" }, [icon("search", 15), ui.fSearch]),
      ui.fPause, ui.fClear, ui.fExport,
    ]),
    ui.feedView,
    ui.playersView,
  ]);

  // ── activity pane ──
  ui.log = el("div", { className: "log", role: "log" });
  ui.clearLog = btn("Clear", "x");
  ui.copyLog = btn("Copy log", "copy");
  ui.panes.activity = el("div", { className: "pane" }, [ui.log, el("div", { className: "row", style: "justify-content:flex-end" }, [ui.copyLog, ui.clearLog])]);

  // ── footer ──
  ui.fill = el("div", { className: "fill" });
  ui.status = el("div", { className: "status", textContent: "Ready" });
  ui.cancel = btn("Cancel", "stop", "danger");
  ui.cancel.hidden = true;
  ui.html = btn("Standalone HTML", "code", "", "One self-contained .html file that runs offline");
  ui.zip = btn("Download ZIP", "download", "primary", "Selected files in their folder layout, ready to run offline");
  ui.toast = el("div", { className: "toast" }, [icon("check", 15), el("span")]);

  ui.content = el("div", { className: "content" }, [ui.panes.assets, ui.panes.live, ui.panes.export, ui.panes.activity]);
  ui.body = el("div", { style: "display:contents" }, [
    tabBar, ui.content,
    el("div", { className: "foot" }, [el("div", { className: "prog" }, ui.fill), el("div", { className: "fbar" }, [ui.status, ui.cancel, ui.html, ui.zip])]),
  ]);
  ui.panel = el("div", { className: "panel" }, [ui.hdr, ui.body, ui.toast]);
  root.append(ui.panel);
  document.documentElement.appendChild(host);
  showTab("assets");

  // Drag by the header.
  ui.hdr.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || ui.panel.classList.contains("max")) return;
    const r = host.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => {
      host.style.left = Math.max(0, Math.min(innerWidth - 120, ev.clientX - dx)) + "px";
      host.style.top = Math.max(0, Math.min(innerHeight - 50, ev.clientY - dy)) + "px";
      host.style.right = "auto";
    };
    const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  });

  let toastTimer = 0;
  function toast(msg) {
    ui.toast.lastChild.textContent = msg;
    ui.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove("show"), 2800);
  }

  function log(msg, kind) {
    const t = new Date();
    const ts = [t.getHours(), t.getMinutes(), t.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":");
    ui.log.appendChild(el("div", { className: "ln" + (kind ? " " + kind : "") }, [el("span", { className: "ts", textContent: ts }), el("span", { textContent: msg })]));
    while (ui.log.childNodes.length > 600) ui.log.firstChild.remove();
    ui.log.scrollTop = ui.log.scrollHeight;
    if (activeTab !== "activity") {
      unseenLog++;
      ui.badgeLog.hidden = false;
      ui.badgeLog.textContent = unseenLog > 99 ? "99+" : String(unseenLog);
      if (kind === "warn" || kind === "err") ui.badgeLog.classList.add("alert");
    }
    if (!state.busy || kind) ui.status.textContent = msg;
    if (kind === "ok" && /^Saved |^Zip written|^Copied/.test(msg)) toast(msg);
    (kind === "err" ? console.warn : console.log)("[AssetRipper] " + msg);
  }
  const progress = (i, total, bytes, label) => {
    ui.fill.style.width = (total ? Math.round((i / total) * 100) : 0) + "%";
    ui.status.textContent = i + " / " + total + (bytes ? " · " + fmtBytes(bytes) : "") + (label ? " · " + label : "");
  };

  // ───────────────────────────── rendering ─────────────────────────────
  const visibleItems = () => {
    const q = ui.filter.value.trim();
    let test = null;
    if (q.length > 2 && q.startsWith("/") && q.endsWith("/")) { try { const rx = new RegExp(q.slice(1, -1), "i"); test = (s) => rx.test(s); } catch {} }
    if (!test && q) { const ql = q.toLowerCase(); test = (s) => s.toLowerCase().includes(ql); }
    let list = state.items.filter((it) => (!state.typeFilter || it.type === state.typeFilter) && (!test || test(it.path + " " + it.type + " " + it.url)));
    const s = ui.sort.value;
    list = list.slice().sort(
      s === "size" ? (a, b) => (b.size || 0) - (a.size || 0)
      : s === "type" ? (a, b) => a.type.localeCompare(b.type) || a.path.localeCompare(b.path)
      : s === "new" ? (a, b) => b.id - a.id
      : s === "source" ? (a, b) => a.source.localeCompare(b.source) || a.path.localeCompare(b.path)
      : (a, b) => a.path.localeCompare(b.path));
    return list;
  };

  const sizeNode = (bytes, approx) => {
    const t = fmtBytes(bytes).split(" ");
    return [(approx ? "≥" : "") + t[0], el("small", { textContent: t[1] || "" })];
  };
  const updateCount = () => {
    const sel = state.items.filter((x) => x.checked);
    const bytes = sel.reduce((s, x) => s + (x.size || 0), 0);
    ui.stTotal.textContent = String(state.items.length);
    ui.stSel.textContent = String(sel.length);
    ui.stSize.replaceChildren(...sizeNode(bytes, sel.some((x) => x.size == null)));
    ui.stLive.textContent = String(state.items.filter((x) => x.source === "live" || x.source === "blob" || x.source === "cache").length);
    ui.liveDot.classList.toggle("on", ui.live.checked && hookCleanups.has(state.win));
    ui.badgeAssets.textContent = String(state.items.length);
    ui.sub.textContent = (state.win.location.hostname || "local page") + " · " + sel.length + " selected" + (capturedBytes ? " · " + fmtBytes(capturedBytes) + " captured" : "");
  };

  function renderChips() {
    const counts = {};
    for (const it of state.items) counts[it.type] = (counts[it.type] || 0) + 1;
    const chip = (label, type, n) => {
      const c = el("span", {
        className: "chip" + (state.typeFilter === type ? " on" : ""), role: "button",
        onclick: () => { state.typeFilter = state.typeFilter === type || type === null ? null : type; state.lastClicked = -1; renderAll(); },
      }, [type ? el("i") : null, label, el("span", { className: "n", textContent: String(n) })]);
      return type ? colorize(c, type) : c;
    };
    ui.chips.replaceChildren(chip("All", null, state.items.length), ...Object.keys(counts).sort().map((t) => chip(t, t, counts[t])));
  }

  function renderList() {
    const vis = visibleItems();
    state.visible = vis;
    const frag = document.createDocumentFragment();
    const LIMIT = 2500;
    vis.slice(0, LIMIT).forEach((it, idx) => {
      const cb = el("input", { type: "checkbox", className: "cb", checked: it.checked, title: "Include (shift-click for a range)" });
      const slash = it.path.lastIndexOf("/");
      const row = el("div", {
        className: "item" + (state.previewItem === it ? " sel" : "") + (it.checked ? "" : " off"), title: it.url, role: "listitem",
        onclick: () => showPreview(it),
      }, [
        cb,
        colorize(el("span", { className: "type" }, [el("i"), it.type]), it.type),
        el("span", { className: "path" }, [
          slash >= 0 ? el("span", { className: "dir", textContent: "‎" + it.path.slice(0, slash + 1) + "‎" }) : null,
          el("span", { className: "name", textContent: it.path.slice(slash + 1) }),
        ]),
        it.source !== "page" ? el("span", { className: "src " + it.source, textContent: it.source + (it.cached && it.source !== "cache" ? "+c" : "") }) : null,
        el("span", { className: "size", textContent: it.size != null ? fmtBytes(it.size) : "—" }),
      ]);
      cb.onclick = (e) => {
        e.stopPropagation();
        if (e.shiftKey && state.lastClicked >= 0) {
          const [a, b] = [state.lastClicked, idx].sort((x, y) => x - y);
          for (let i = a; i <= b; i++) state.visible[i].checked = cb.checked;
          renderList();
        } else { it.checked = cb.checked; row.classList.toggle("off", !it.checked); }
        state.lastClicked = idx;
        updateCount();
      };
      frag.appendChild(row);
    });
    if (vis.length > LIMIT) frag.appendChild(el("div", { className: "more", textContent: "+ " + (vis.length - LIMIT) + " more — narrow it down with search" }));
    if (!vis.length) {
      frag.appendChild(el("div", { className: "empty" }, [
        icon(state.items.length ? "search" : "inbox", 28),
        state.items.length ? "No files match this filter" : state.busy ? "Scanning…" : "No assets found yet — play the game with Live capture on, then Rescan",
      ]));
    }
    const top = ui.list.scrollTop;
    ui.list.replaceChildren(frag);
    ui.list.scrollTop = top;
    updateCount();
  }

  function renderEngines() {
    ui.engines.replaceChildren(...state.engines.map((e) => el("span", { className: "eng", textContent: e })));
  }
  function renderAll() { renderChips(); renderList(); renderEngines(); }
  let renderTimer = 0;
  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(() => { renderTimer = 0; renderAll(); }, 300);
  }

  // ───────────────────────────── live feed rendering ─────────────────────────────
  const feedState = { chip: "all", view: "feed", renderedSeq: 0, full: true, timer: 0, sel: null, unseen: 0 };
  const hms = (t, ms) => {
    const d = new Date(t);
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":") + (ms ? "." + String(d.getMilliseconds()).padStart(3, "0") : "");
  };
  const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 5 ? "now" : s < 60 ? s + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : Math.floor(s / 3600) + "h ago"; };
  const hue = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 360; };
  const connName = (e) => {
    if (e.kind === "ws" || e.kind === "sse") { const c = mon.conns.get(e.conn); return c ? c.label : e.conn; }
    if (e.kind === "http" || e.kind === "player" || e.kind === "nav") return "";
    return e.conn || "";
  };

  function scheduleFeed(isNew) {
    if (isNew && !(activeTab === "live" && feedState.view === "feed")) feedState.unseen++;
    if (feedState.timer) return;
    feedState.timer = setTimeout(() => { feedState.timer = 0; flushFeed(); }, 200);
  }
  function feedMatch(e) {
    const c = feedState.chip;
    if (c !== "all") {
      if (c === "players" ? !(e.player || e.kind === "player") : c === "ws" ? !(e.kind === "ws" || e.kind === "sse") : e.kind !== c) return false;
    }
    const q = ui.fSearch.value.trim().toLowerCase();
    if (q) {
      if (e._hay === undefined || e._hayRep !== e.repeat) { e._hay = ((e.event || "") + " " + connName(e) + " " + (e.summary || "") + " " + (e.json !== undefined ? compact(e.json, 3000) : "")).toLowerCase(); e._hayRep = e.repeat; }
      if (!e._hay.includes(q)) return false;
    }
    return true;
  }
  function feedRow(e) {
    const [label, color] = KIND[e.kind] || ["?", "#94a3b8"];
    const kindEl = el("span", { className: "fk", textContent: label });
    kindEl.style.setProperty("--c", color);
    kindEl.style.setProperty("--cbg", tint(color, 0.14));
    e._ts = el("span", { className: "fts", textContent: hms(e.t, true) });
    e._sum = el("span", { className: "fsum", textContent: e.summary || "" });
    e._rep = el("span", { className: "frep", textContent: e.repeat > 1 ? "×" + e.repeat : "", hidden: e.repeat < 2 });
    const cn = connName(e);
    const row = el("div", {
      className: "frow" + (e.kind === "player" ? " pev" : e.player ? " pl" : "") + (e.level === "error" ? " lerr" : e.level === "warn" ? " lwarn" : "") + (feedState.sel === e ? " sel" : ""),
      onclick: () => showFeedDetail(e, row),
    }, [
      e._ts,
      el("span", { className: "fdir " + (e.dir || "none"), textContent: e.dir === "in" ? "↓" : e.dir === "out" ? "↑" : "·", title: e.dir === "in" ? "received" : e.dir === "out" ? "sent" : "" }),
      kindEl,
      cn ? el("span", { className: "fconn", textContent: cn, title: cn }) : null,
      e.event ? el("span", { className: "fev", textContent: e.event, title: e.event }) : null,
      e._sum,
      e._rep,
    ]);
    e._row = row;
    return row;
  }
  function renderFeedChips() {
    const defs = [["all", "All"], ["players", "Players"], ["ws", "WebSocket"], ["http", "HTTP"], ["msg", "Messages"], ["console", "Console"], ["nav", "Navigation"]];
    const colors = { players: "#34d399", ws: "#60a5fa", http: "#a78bfa", msg: "#f472b6", console: "#94a3b8", nav: "#fbbf24" };
    ui.fChips.replaceChildren(...defs.map(([k, label]) => {
      const c = el("span", { className: "chip" + (feedState.chip === k ? " on" : ""), role: "button", onclick: () => { feedState.chip = k; feedState.full = true; renderFeedChips(); flushFeed(); } },
        [k !== "all" ? el("i") : null, label, el("span", { className: "n", textContent: String(mon.counts[k] || 0) })]);
      if (colors[k]) { c.style.setProperty("--c", colors[k]); c.style.setProperty("--cbg", tint(colors[k], 0.14)); }
      return c;
    }));
  }
  function flushFeed() {
    if (feedState.unseen && !(activeTab === "live" && feedState.view === "feed")) {
      ui.badgeLive.hidden = false;
      ui.badgeLive.textContent = feedState.unseen > 999 ? "999+" : String(feedState.unseen);
    }
    if (activeTab !== "live") return;
    if (feedState.view === "players") { renderPlayers(); return; }
    renderFeedChips();
    const list = ui.feed;
    const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    if (feedState.full) {
      const rows = [];
      for (let i = mon.entries.length - 1; i >= 0 && rows.length < 400; i--) if (feedMatch(mon.entries[i])) rows.push(mon.entries[i]);
      list.replaceChildren(...rows.reverse().map(feedRow));
      feedState.full = false;
    } else {
      const fresh = [];
      for (let i = mon.entries.length - 1; i >= 0 && mon.entries[i].seq > feedState.renderedSeq; i--) if (feedMatch(mon.entries[i])) fresh.push(mon.entries[i]);
      if (fresh.length) {
        list.querySelector(".empty")?.remove();
        list.append(...fresh.reverse().map(feedRow));
        while (list.childElementCount > 400) list.firstElementChild.remove();
      }
      for (const e of mon.dirty) {
        if (!e._row || !e._row.isConnected) continue;
        e._rep.textContent = "×" + e.repeat;
        e._rep.hidden = false;
        e._sum.textContent = e.summary || "";
        e._ts.textContent = hms(e.t, true);
        if (feedState.sel === e) showFeedDetail(e, e._row, true);
      }
    }
    mon.dirty.clear();
    feedState.renderedSeq = mon.seq;
    if (!list.childElementCount) {
      list.append(el("div", { className: "empty" }, [icon("radio", 28),
        !monitorOn() ? "Live feed is off — turn on “Monitor network & events” in Export & tools"
        : mon.entries.length ? "Nothing matches this filter"
        : "Listening… play the game or click around the site. Sockets opened before the ripper started appear as soon as they send something."]));
    }
    if (atBottom) list.scrollTop = list.scrollHeight;
  }
  function showFeedDetail(e, row, refresh) {
    if (!refresh) {
      feedState.sel = e;
      ui.feed.querySelectorAll(".frow.sel").forEach((r) => r.classList.remove("sel"));
      row && row.classList.add("sel");
    }
    ui.fDetail.hidden = false;
    const [label] = KIND[e.kind] || ["?"];
    ui.fdTitle.textContent = label + (e.event ? " · " + e.event : "") + (e.dir === "in" ? "  ↓ received" : e.dir === "out" ? "  ↑ sent" : "");
    ui.fdSub.textContent = [hms(e.t, true), connName(e), e.proto, e.size ? fmtBytes(e.size) : "", e.repeat > 1 ? "×" + e.repeat + " (latest shown)" : "", e.url || ""].filter(Boolean).join(" · ");
    let body = e.json !== undefined ? JSON.stringify(e.json, null, 2) : e.text != null ? e.text : e.bin ? hexDump(e.bin, 4096) : e.summary || "";
    if (body && body.length > 200000) body = body.slice(0, 200000) + "\n…";
    ui.fdPre.textContent = body || "(empty)";
  }

  function renderPlayers() {
    const now = Date.now();
    while (mon.recent.length && now - mon.recent[0] > 5000) mon.recent.shift();
    const ps = [...mon.players.values()].sort((a, b) => b.last - a.last);
    const active = ps.filter((p) => !p.left && now - p.last < 15000).length;
    psSeen.v.textContent = String(ps.length);
    psOnline.v.textContent = String(active);
    ui.monDot.classList.toggle("on", active > 0);
    psConns.v.textContent = String([...mon.conns.values()].filter((c) => c.open).length);
    psRate.v.textContent = (mon.recent.length / 5).toFixed(1);
    const q = ui.fSearch.value.trim().toLowerCase();
    const shown = ps.filter((p) => !q || (String(p.name || "") + " " + String(p.id ?? "") + " " + fmtPlace(p.place)).toLowerCase().includes(q)).slice(0, 300);
    if (!shown.length) {
      ui.pTableBody.replaceChildren(el("div", { className: "empty" }, [icon("users", 28), ps.length ? "No players match the search"
        : "No players detected yet. They show up when the site sends player data (names, ids, rooms, positions) over WebSocket, HTTP or messages."]));
    } else {
      ui.pTableBody.replaceChildren(...shown.map((p) => {
        const label = p.name || "Player " + p.id;
        const on = !p.left && now - p.last < 15000;
        const av = el("span", { className: "av", textContent: label.replace(/^player\s*/i, "").slice(0, 2).toUpperCase() || "?" });
        av.style.background = "hsl(" + hue(p.key) + " 55% 38%)";
        return el("div", { className: "prow", title: "Show this player's messages in the feed", onclick: () => {
          ui.fSearch.value = p.name || String(p.id);
          setFeedView("feed");
          feedState.chip = "all";
          feedState.full = true;
          flushFeed();
        } }, [
          el("span", { className: "avw" }, [av, el("i", { className: "dot" + (on ? " on" : "") })]),
          el("span", { className: "pn" }, [el("b", { textContent: label }), el("span", { textContent: [p.id != null && p.name ? "id " + p.id : "", p.left ? "left" : ""].filter(Boolean).join(" · ") })]),
          el("span", { className: "pw", textContent: fmtPlace(p.place) || "—" }),
          el("span", { className: "pp", textContent: p.pos ? "(" + fmtPos(p.pos) + ")" : "" }),
          el("span", { className: "pl2", textContent: ago(p.last) }),
          el("span", { className: "pc", textContent: p.count + " msg" }),
        ]);
      }));
    }
    const evs = mon.playerEvents.filter((ev) => !q || (ev.label + " " + ev.text).toLowerCase().includes(q)).slice(-80).reverse();
    ui.pActivity.replaceChildren(...(evs.length ? evs.map((ev) => el("div", { className: "arow" }, [
      el("span", { className: "fts", textContent: hms(ev.t) }),
      el("b", { textContent: ev.label }),
      el("span", { textContent: ev.text }),
    ])) : [el("div", { className: "more", textContent: "Joins, leaves and room/scene changes will appear here." })]));
  }
  function setFeedView(v) {
    feedState.view = v;
    ui.fvFeed.classList.toggle("on", v === "feed");
    ui.fvPlayers.classList.toggle("on", v === "players");
    ui.feedView.hidden = v !== "feed";
    ui.playersView.hidden = v !== "players";
    ui.fSearch.placeholder = v === "feed" ? "Search events, players, URLs…" : "Search players…";
    feedState.full = true;
    if (v === "feed") { feedState.unseen = 0; ui.badgeLive.hidden = true; }
    flushFeed();
  }
  ui.fvFeed.onclick = () => setFeedView("feed");
  ui.fvPlayers.onclick = () => setFeedView("players");
  ui.fSearch.oninput = () => { feedState.full = true; flushFeed(); };
  ui.fPause.onclick = () => {
    mon.paused = !mon.paused;
    ui.fPause.replaceChildren(icon(mon.paused ? "play" : "pause", 15), el("span", { textContent: mon.paused ? "Resume" : "Pause" }));
    ui.fPause.classList.toggle("primary", mon.paused);
  };
  ui.fClear.onclick = () => {
    mon.entries = []; mon.players.clear(); mon.playerEvents = []; mon.lastByKey.clear(); mon.dirty.clear();
    for (const k in mon.counts) mon.counts[k] = 0;
    feedState.sel = null; ui.fDetail.hidden = true; feedState.full = true;
    flushFeed();
  };
  ui.fExport.onclick = () => {
    const site = siteNameOf(state.win);
    if (feedState.view === "players") {
      const players = [...mon.players.values()].map((p) => ({ id: p.id, name: p.name, place: p.place, position: p.pos, firstSeen: new Date(p.first).toISOString(), lastSeen: new Date(p.last).toISOString(), messages: p.count, left: p.left }));
      triggerDownload(JSON.stringify({ players, activity: mon.playerEvents.map((e) => ({ time: new Date(e.t).toISOString(), player: e.label, event: e.text })) }, null, 2), site + "-players.json", "application/json");
      return;
    }
    const lines = mon.entries.map((e) => JSON.stringify({
      time: new Date(e.t).toISOString(), kind: e.kind, dir: e.dir || undefined, connection: connName(e) || undefined, event: e.event || undefined,
      protocol: e.proto, repeat: e.repeat > 1 ? e.repeat : undefined, url: e.url, summary: e.summary,
      data: e.json !== undefined ? e.json : e.text, hex: e.bin && e.json === undefined ? [...e.bin.subarray(0, 4096)].map((x) => x.toString(16).padStart(2, "0")).join("") : undefined,
    }));
    triggerDownload(lines.join("\n") + "\n", site + "-feed.ndjson", "application/x-ndjson");
  };
  ui.fdClose.onclick = () => { ui.fDetail.hidden = true; feedState.sel = null; ui.feed.querySelectorAll(".frow.sel").forEach((r) => r.classList.remove("sel")); };
  ui.fdCopy.onclick = () => copyText(ui.fdPre.textContent);
  const playersTimer = setInterval(() => { if (activeTab === "live" && feedState.view === "players") renderPlayers(); }, 1000);

  // ───────────────────────────── preview ─────────────────────────────
  let previewToken = 0, previewData = null;
  async function showPreview(it, force) {
    const token = ++previewToken;
    state.previewItem = it;
    previewData = null;
    if (state.previewUrl) { nativeRevokeURL(state.previewUrl); state.previewUrl = null; }
    ui.preview.hidden = false;
    const slash = it.path.lastIndexOf("/");
    ui.pTitle.textContent = it.path.slice(slash + 1);
    ui.pTitle.title = it.url;
    const sub = (n) => { ui.pSub.textContent = it.type + " · " + fmtBytes(n) + " · " + it.source + (slash > 0 ? " · " + it.path.slice(0, slash + 1) : ""); };
    sub(it.size);
    ui.pBody.replaceChildren(el("div", { className: "meta", textContent: "Loading preview…" }));
    renderList();
    if (it.size > PREVIEW_LIMIT && !force) {
      const go = btn("Load anyway", "download");
      go.onclick = () => showPreview(it, true);
      ui.pBody.replaceChildren(el("div", { className: "empty" }, ["Large file (" + fmtBytes(it.size) + ") — preview skipped", go]));
      return;
    }
    let data;
    try { data = await getData(it); } catch (e) {
      if (token === previewToken) ui.pBody.replaceChildren(el("div", { className: "empty", style: "color:var(--err)", textContent: "Couldn't load: " + e.message }));
      return;
    }
    if (token !== previewToken) return;
    previewData = data;
    sub(data.length);
    const kind = it.inner;
    const blobUrl = (bytes, type) => (state.previewUrl = nativeCreateURL(new Blob([bytes], { type: type || "" })));
    const info = (t) => el("div", { className: "meta", textContent: t });
    const pre = (t) => el("pre", { textContent: t });
    try {
      if (/^(png|jpe?g|webp|gif|avif|svg)$/.test(kind) || /^(png|jpg|webp|gif)$/.test(sniffExt(data))) {
        const img = el("img", { src: blobUrl(data, MIME[kind] || MIME[sniffExt(data)]) });
        const dims = info("");
        img.onload = () => { dims.textContent = img.naturalWidth + " × " + img.naturalHeight + " px"; };
        ui.pBody.replaceChildren(img, dims);
      } else if (/^(mp3|ogg|oga|opus|wav|m4a|aac|flac)$/.test(kind)) {
        ui.pBody.replaceChildren(el("audio", { controls: true, src: blobUrl(data, MIME[kind]), style: "width:100%" }));
      } else if (/^(mp4|webm)$/.test(kind)) {
        ui.pBody.replaceChildren(el("video", { controls: true, src: blobUrl(data, MIME[kind]) }));
      } else if (/^(woff2?|ttf|otf)$/.test(kind)) {
        const fam = "arprev" + it.id;
        const ff = new FontFace(fam, data);
        await ff.load();
        document.fonts.add(ff);
        ui.pBody.replaceChildren(el("div", { className: "fontprev", style: "font-family:" + fam, textContent: "The quick brown fox jumps over the lazy dog 0123456789 !?&" }));
      } else if (kind === "glb" || kind === "gltf") {
        const g = kind === "glb" ? parseGlb(data) : { json: JSON.parse(new TextDecoder().decode(data)), bin: null };
        if (!g) throw new Error("Not a valid GLB");
        const j = g.json, n = (k) => (j[k] ? j[k].length : 0);
        const imgs = gltfImages(j, g.bin);
        const thumbs = el("div", { className: "thumbs" }, imgs.slice(0, 16).map((im) => el("img", { title: im.name, src: nativeCreateURL(new Blob([im.data], { type: im.mime || "" })) })));
        ui.pBody.replaceChildren(pre(
          "Generator:  " + ((j.asset && j.asset.generator) || "?") + "  (glTF " + ((j.asset && j.asset.version) || "?") + ")\n" +
          "Meshes: " + n("meshes") + "   Nodes: " + n("nodes") + "   Materials: " + n("materials") + "\n" +
          "Textures: " + n("textures") + "   Images: " + n("images") + "   Animations: " + n("animations") + "   Skins: " + n("skins") + "\n" +
          (j.extensionsUsed ? "Extensions: " + j.extensionsUsed.join(", ") + "\n" : "") +
          (j.animations ? "Clips: " + j.animations.map((a, i) => a.name || "anim_" + i).slice(0, 30).join(", ") : "")
        ), thumbs);
      } else if (/^(data|unityweb)$/.test(kind) || it.ext === "data") {
        const d = COMPRESSED_SUFFIX.test(it.ext) ? await maybeDecompress(data, it.path) : data;
        const entries = unityWebData(d);
        if (entries) ui.pBody.replaceChildren(pre("Unity WebData bundle — " + entries.length + " files\n\n" + entries.slice(0, 200).map((e) => fmtBytes(e.data.length).padStart(10) + "  " + e.name).join("\n")));
        else ui.pBody.replaceChildren(info("Binary data (" + sniffExt(d) + ")"), pre(hexDump(d)));
      } else {
        const txt = TEXT_EXT.test(kind) || sniffExt(data) === "json" ? decodeUtf8(data.subarray(0, 200000)) : null;
        if (txt != null) {
          let t = txt;
          if (kind === "json" || sniffExt(data) === "json") { try { t = JSON.stringify(JSON.parse(decodeUtf8(data)), null, 2).slice(0, 100000); } catch {} }
          ui.pBody.replaceChildren(pre(t.slice(0, 100000) + (data.length > 200000 ? "\n…" : "")));
        } else {
          ui.pBody.replaceChildren(info("Detected type: " + sniffExt(data)), pre(hexDump(data)));
        }
      }
    } catch (e) {
      ui.pBody.replaceChildren(el("div", { className: "meta", style: "color:var(--err)", textContent: "Preview failed: " + e.message }), pre(hexDump(data)));
    }
  }
  ui.pClose.onclick = () => { ui.preview.hidden = true; state.previewItem = null; previewToken++; renderList(); };
  ui.pCopy.onclick = () => state.previewItem && copyText(state.previewItem.url);
  ui.pOpen.onclick = () => state.previewItem && window.open(state.previewItem.blob ? state.previewUrl || state.previewItem.url : state.previewItem.url, "_blank");
  ui.pSave.onclick = async () => {
    const it = state.previewItem;
    if (!it) return;
    try { triggerDownload(previewData || (await getData(it)), baseName(it.path)); } catch (e) { log("Save failed: " + e.message, "err"); }
  };

  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); log("Copied to clipboard", "ok"); }
    catch {
      const ta = el("textarea", { value: t, style: "position:fixed;opacity:0" });
      root.appendChild(ta); ta.select();
      try { document.execCommand("copy"); log("Copied to clipboard", "ok"); } catch { log("Clipboard blocked", "err"); }
      ta.remove();
    }
  }

  // ───────────────────────────── actions ─────────────────────────────
  let contexts = [];
  const refreshContexts = () => {
    contexts = getContexts();
    ui.frame.replaceChildren(...contexts.map((c, i) => el("option", { value: String(i), textContent: c.label, selected: c.win === state.win })));
    if (!contexts.some((c) => c.win === state.win)) state.win = window;
  };

  const opts = () => ({
    stealth: ui.stealth.checked, deep: ui.deep.checked, offline: ui.offline.checked, originalHtml: ui.original.checked,
    unpack: ui.unpack.checked, manifest: ui.manifest.checked, stream: ui.stream.checked && !ui.stream.disabled,
    concurrency: Math.max(1, Math.min(16, +ui.conc.value || 6)), standaloneMode: ui.mode.value, fsButton: ui.fsBtn.checked,
  });
  const selected = () => state.items.filter((x) => x.checked);

  const setBusy = (b) => {
    state.busy = b;
    [ui.rescan, ui.zip, ui.html, ui.frame, ui.curl].forEach((x) => (x.disabled = b));
    ui.cancel.hidden = !b;
    ui.panel.classList.toggle("busy", b);
    ui.rescan.classList.toggle("spin", b);
    if (!b) { ui.fill.style.width = "0%"; }
  };

  async function run(fn) {
    if (state.busy) return;
    setBusy(true);
    state.abort = new AbortController();
    const ctx = { log, progress, signal: state.abort.signal };
    try { await fn(ctx); }
    catch (e) {
      if (e && e.name === "AbortError") log("Cancelled", "warn");
      else { log("Error: " + (e && e.message ? e.message : e), "err"); console.error(e); }
    } finally {
      setBusy(false);
      state.abort = null;
    }
  }

  async function doScan(ctx) {
    refreshContexts();
    const win = state.win;
    state.origin = win.location.origin;
    resetCatalog((it) => it.win === win && (it.blob || it.cached));
    state.typeFilter = null;
    ui.fill.style.width = "0%";
    ui.status.textContent = "";
    if (ui.live.checked || ui.monitor.checked) installHooks(win);
    log("Scanning " + (contexts.find((c) => c.win === win) || {}).label + "...");
    await scanContext(win, { stealth: ui.stealth.checked, deep: ui.deep.checked, log, signal: ctx.signal });
    state.engines = detectEngines(win, state.items);
    renderAll();
    log("Scan complete: " + state.items.length + " assets" + (state.engines.length ? " · engine: " + state.engines.join(", ") : ""), "ok");
    if (!ui.stealth.checked) fillSizes(win, ctx.signal).then(updateCount, () => {});
  }

  ui.filter.oninput = () => { state.lastClicked = -1; renderList(); };
  ui.sort.onchange = renderList;
  ui.all.onclick = () => { visibleItems().forEach((x) => (x.checked = true)); renderList(); };
  ui.none.onclick = () => { visibleItems().forEach((x) => (x.checked = false)); renderList(); };
  ui.invert.onclick = () => { visibleItems().forEach((x) => (x.checked = !x.checked)); renderList(); };
  ui.frame.onchange = () => { state.win = contexts[+ui.frame.value].win; run(doScan); };
  ui.rescan.onclick = () => run(doScan);
  ui.cancel.onclick = () => state.abort && state.abort.abort();
  const syncHooks = () => {
    if (ui.live.checked || ui.monitor.checked) installHooks(state.win);
    else for (const w of [...hookCleanups.keys()]) uninstallHooks(w);
    updateCount();
    feedState.full = true;
    flushFeed();
  };
  ui.live.onchange = () => { if (!ui.live.checked) ui.capture.checked = false; syncHooks(); };
  ui.capture.onchange = () => { if (ui.capture.checked) ui.live.checked = true; syncHooks(); };
  ui.monitor.onchange = syncHooks;
  ui.hideNoise.onchange = () => { feedState.full = true; flushFeed(); };
  ui.stealth.onchange = () => { if (ui.stealth.checked) { ui.conc.value = "1"; } };
  ui.zip.onclick = () => run(async (ctx) => {
    const sel = selected();
    if (!sel.length) return log("Nothing selected", "err");
    await exportZip(sel, opts(), ctx);
  });
  ui.html.onclick = () => run((ctx) => exportStandalone(selected(), opts(), ctx));
  ui.copyUrls.onclick = () => copyText(selected().filter((x) => isHttp(x.url)).map((x) => x.url).join("\n"));
  ui.curl.onclick = () => {
    const sel = selected().filter((x) => isHttp(x.url));
    const lines = [
      "#!/usr/bin/env bash",
      "# Re-download " + sel.length + " assets from " + state.win.location.href,
      'dl() { mkdir -p "$(dirname "$2")"; curl -fsSL --retry 2 -A "Mozilla/5.0" -e ' + shQuote(state.win.location.href) + ' -o "$2" "$1" || echo "failed: $1" >&2; }',
      ...sel.map((x) => "dl " + shQuote(x.url) + " " + shQuote(x.path)),
      "",
    ];
    triggerDownload(lines.join("\n"), siteNameOf(state.win) + "-download.sh", "text/x-shellscript");
  };
  ui.shot.onclick = async () => {
    const canvases = [...state.win.document.querySelectorAll("canvas")];
    if (!canvases.length) return log("No canvas on this page", "warn");
    const c = canvases.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    // Grab right after the game's next frame so WebGL buffers aren't cleared yet.
    const blob = await new Promise((res) => state.win.requestAnimationFrame(() => { try { c.toBlob(res, "image/png"); } catch (e) { log("Canvas is tainted: " + e.message, "err"); res(null); } }));
    if (blob) triggerDownload(blob, siteNameOf(state.win) + "-canvas-" + c.width + "x" + c.height + ".png", "image/png");
  };

  const toggleMin = () => {
    if (ui.panel.classList.contains("max")) toggleMax();
    const min = ui.panel.classList.toggle("min");
    ui.min.replaceChildren(icon(min ? "plus" : "minus", 16));
    ui.min.title = (min ? "Expand" : "Minimize") + " (Alt+Shift+A)";
  };
  let savedPos = null;
  const toggleMax = () => {
    const on = !ui.panel.classList.contains("max");
    if (on && ui.panel.classList.contains("min")) toggleMin();
    ui.panel.classList.toggle("max", on);
    if (on) { savedPos = host.style.cssText; host.style.left = "12px"; host.style.top = "12px"; host.style.right = "auto"; }
    else if (savedPos != null) host.style.cssText = savedPos;
    ui.max.replaceChildren(icon(on ? "restore" : "maximize", 16));
    ui.max.title = on ? "Restore size (double-click header)" : "Maximize (double-click header)";
  };
  ui.max.onclick = toggleMax;
  ui.hdr.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) toggleMax(); });
  ui.clearLog.onclick = () => ui.log.replaceChildren();
  ui.copyLog.onclick = () => copyText([...ui.log.childNodes].map((n) => n.textContent).join("\n"));
  ui.min.onclick = toggleMin;
  const onKey = (e) => { if (e.altKey && e.shiftKey && e.code === "KeyA") { e.preventDefault(); toggleMin(); } };
  addEventListener("keydown", onKey, true);

  function destroy() {
    try { state.abort && state.abort.abort(); } catch {}
    for (const w of [...hookCleanups.keys()]) uninstallHooks(w);
    if (state.previewUrl) nativeRevokeURL(state.previewUrl);
    removeEventListener("keydown", onKey, true);
    clearInterval(playersTimer);
    captured.clear();
    host.remove();
    if (window.__assetRipper && window.__assetRipper.destroy === destroy) delete window.__assetRipper;
  }
  ui.close.onclick = destroy;
  window.__assetRipper = { destroy, state, mon, version: "2.1" };

  refreshContexts();
  log("Asset Ripper 2 ready. Tip: keep 'Live capture' on and play the game to catch lazily loaded assets.");
  await run(doScan);
})();
