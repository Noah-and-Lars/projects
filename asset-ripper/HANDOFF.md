# Asset Ripper — handoff: "every downloaded game gets stuck on the loading screen"

## What this project is

**asset-ripper** is a personal tool the user built with Claude over a long session. It "rips" a browser game: it finds every
file a web game uses (images, audio, models, scripts, Unity/WebGL bundles, …), lets the user inspect them, and downloads
the whole game so it runs **offline**. The user mainly uses it on their own site, **playthearcade.github.io** (GitHub Pages).

It exists in three forms that share one engine:

| Form | File | How it runs |
|---|---|---|
| Browser script | `asset-ripper.js` (~7,300 lines, one file) | pasted into DevTools console, or installed as a Tampermonkey userscript; shows a floating panel in the page |
| Desktop app (Electron) | `app/` | enter a link; the site opens in the app with `asset-ripper.js` injected at document start |
| App UI "cockpit" (default) | `app/shell/cockpit.*` | dense keyboard-driven console that drives the ripper in the page via `window.__assetRipper.api` |

The user is on **Windows** (PowerShell) and uses the Windows build (`app/dist/Asset-Ripper-3.7.0-win-x64.zip`, built with
`npm run dist:win`). They are not a developer: keep explanations short and plain, give copy-paste commands in separate
blocks, and when changing UI show options/mockups first.

## The bug to fix

> "when downloading the html and files every game gets stuck on the loading screen, i think they break during extraction"

- Both exports are affected: the **zip** ("download zip": files + rewritten `index.html` + `serve.py` / `start-server.bat`)
  and the **standalone HTML** (one self-contained file, `:sa` in the cockpit / "standalone html" in the panel).
- Real games hang on their loading screen when the rip is opened. My test fixtures (tiny fake games) pass
  (`dev/test4.js` serves an extracted rip with `serve.py` and opens the standalone HTML with the network off), so the
  fixtures don't exercise what real game loaders do. **It has not been reproduced yet — start by reproducing.**
- Ask the user which game URL(s), which export, how they opened it (double-clicked `index.html`? `start-server.bat`?
  uploaded somewhere?), and whether they used split zips / rename / link stripping.

### Prime suspects (check each, most likely first)

1. **Opened without the local server.** Browsers block `fetch`/XHR from `file://`, so most games hang if you double-click
   `index.html`. The zip ships `start-server.bat` → `python serve.py` — **most Windows PCs have no Python**, so the bat
   fails and the user likely opens `index.html` directly. Fix ideas: a server that needs nothing installed (PowerShell
   `HttpListener` script `start-server.ps1` + a `.bat` that calls it), and/or let the desktop app play a rip folder/zip
   itself (it has Node: serve the folder on localhost and open it in the view; e.g. a cockpit command `:play <zip|folder>`).
2. **Split zips extracted into separate folders.** With "split into parts", Windows "Extract All" puts each
   `site-assets.partNN.zip` in its own folder → files missing → stuck. Consider one-click merge (bat/ps1) or a clearer README.
3. **Compressed builds (Unity `.br` / `.gz` / `.unityweb`).** `getData()` (≈ line 354) fetches through the page, so bodies
   served with `Content-Encoding` arrive **already decompressed** but are saved under the compressed filename. Unity's
   loader then expects compressed bytes (or the server adds `Content-Encoding: br` to plain bytes). `serve.py`
   (`SERVE_PY` ≈ 3296) sniffs magic bytes to decide the header — verify this end to end with a real Unity build, both
   "Decompression Fallback" and normal builds. Also check `maybeDecompress` (≈ 190).
4. **Root-relative URL rewriting.** With "offline-ready", `makeRewriter` (≈ 3234) rewrites same-origin and captured
   absolute URLs to **root-relative** paths (`/Build/game.data`). That only works when the rip is served at the root of a
   server. Opening from a sub-folder (e.g. uploading the rip to a GitHub Pages *project* path `/repo/...`) breaks every
   such URL. Consider page-relative rewriting.
5. **Missing files.** Only files the page requested (plus deep-scan/explore guesses) are in the rip. Loaders often wait
   for files requested only after a click (Play) or later levels. Check the served copy's 404s (serve.py logs them) and
   the browser console of the ripped page.
6. **Text rewriting breaking code.** Link stripping (`makeStripper` ≈ 3028, off by default), the name renamer
   (`nameRenamer`, "safe" mode only touches prose strings; "everywhere" touches all non-path strings), and the URL
   rewriter all edit HTML/JS/JSON/CSS. A bad edit in a minified bundle can stop a loader. Test with every option off.
7. **Standalone HTML specifics.** `vfsBoot` (≈ 3550) and the Unity packer (`packUnity` ≈ 3759) embed files as base64 and
   intercept fetch/XHR. Workers, `WebAssembly.instantiateStreaming` (needs `application/wasm`), service workers,
   dynamic `import()`, `new URL(x, import.meta.url)`, `<audio src>` and huge files are common failure points.

### What "done" looks like

- Reproduce with at least one real game from the user (ask for the URL; playthearcade.github.io is theirs).
- Fix the root cause(s); add a **realistic** regression fixture to `dev/` (e.g. a Unity-style loader with `.br` files and a
  wasm, a Construct/Phaser-style `data.json` + atlas loader) that hangs before the fix and loads after it.
- `dev/run-all.sh` stays green (expected counts are printed in brackets).
- Rebuild the app (`cd app && npm install && npm run dist:win`) and send the user the new zip + updated `asset-ripper.js`.

## Map of `asset-ripper.js` (line numbers approximate — grep the names)

| Area | Where |
|---|---|
| fetch with throttle / rate-limit handling | `realFetch` ≈ 305, `getData` ≈ 354 |
| scanning, deep crawl ("agents"), explore | `scanContext` ≈ 450, `crawl` ≈ 502, `explore` ≈ 1000 |
| unpackers | `unityWebData`, `parseGlb`, `readZip` |
| flag engine (copyright/names/metadata…) | "deep flag engine" section, `flagBytes`, `flagFiles` ≈ 5379 |
| export zip | `exportZip` ≈ 3387, `makeSplitZip` ≈ 2103, `renameItemPaths` ≈ 3356, `SERVE_PY` ≈ 3296 |
| URL rewriting / stripping / renaming | `makeRewriter` ≈ 3234, `makeStripper` ≈ 3028, `nameRenamer`, `ripProtector` ≈ 3170 |
| standalone HTML | `exportStandalone` ≈ 3891, `vfsBoot` ≈ 3550, `packUnity` ≈ 3759 |
| page HTML | `getPageHtml` ≈ 2170 |
| tree map / formal report | `buildTreeMap` ≈ 5756, `formalTreeMap` |
| cockpit API | "API: the desktop app's cockpit" ≈ 5649 (`snap`, `run`, `bytes`, `refs`, …) |
| AI (Claude, user's own key, browser SDK) | `aiAsk` ≈ 6675, `AGENT_TOOLS`, `runAgentTool` |
| launcher (console / userscript / app mode) | end of file: `takeover` ≈ 7165, "launcher" ≈ 7195 |

App: `app/main.js` (window, site view, downloads to `Downloads/Asset Ripper/<site>/`, CSP relaxing, cockpit bridge
`ck:call`), `app/preload-site.js` (injects the ripper at document start), `app/shell/cockpit.*` (cockpit UI),
`app/shell/index.html` (classic UI). README in `app/`.

## Tests (`dev/`)

- `dev/run-all.sh` starts the fixture servers and runs everything. Tests are Playwright scripts taking the `dev/` folder
  as `argv[2]`; fixture sites are in `dev/sites/`, generators in `dev/mkfixtures.js` and `dev/fixtures/mkflags.js`.
- AI tests (17, 18) mock `api.anthropic.com` (including the "thinking block bound to a different conversation" check) —
  **never call the real API**: it spends the user's credits.
- Electron app tests (23 classic, 24 cockpit) run the real app under `xvfb-run` and drive it over the DevTools protocol
  (`--remote-debugging-port`), because Playwright's `_electron.launch` hangs with Electron 45.
- `dev/old-ripper.js` is the user's original (broken) script the project started from.

## Ground rules from the user

- Private project. Push **only** to the working branch (`claude/vigilant-edison-0z3sjh` or the one you're given), never to
  `main` / the live site. No PRs unless asked.
- Never auto-change copyright, trademark or license lines; the renamer only renames names the user typed.
- The AI uses the user's own Anthropic key (≈ $3 of credit); don't spend it in tests.
