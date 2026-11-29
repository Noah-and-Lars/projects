# Asset Ripper — desktop app

Enter a link and the site opens with the asset-ripper panel already running: live capture from the first request,
scanning, explore, flags, renaming, tree maps, the AI and downloads all work as in the browser version.
Files are saved to **Downloads/Asset Ripper/&lt;site&gt;/** without a save dialog.

## Run it

**Windows** — unzip `Asset-Ripper-3.7.0-win-x64.zip` anywhere and double-click **Asset Ripper.exe**.
The app isn't code-signed, so the first time Windows may say "Windows protected your PC": click **More info → Run anyway**.

**Linux** — `chmod +x Asset-Ripper-3.7.0-linux-x86_64.AppImage` and run it.

**macOS** (or any system, from source) — install Node.js 20+ from nodejs.org, then in this folder:

```bash
npm install
```

```bash
npm start
```

To make a Mac app (`.dmg`) on a Mac:

```bash
npm run dist:mac
```

The app isn't signed, so the first time right-click it in Finder → **Open**.

## The cockpit (default UI)

The app opens in the **cockpit**: a dense, keyboard-driven console. There are no buttons — you type commands
(`:` opens the command line) and press keys. Press **F1** (or type `:h`) for the full list inside the app.

| | |
|---|---|
| `:o <url>` / `:o 1` | open a site (or recent link #1) |
| `v` / **F11** | centre pane: operator graph ⇄ the live site (play the game here) |
| **Ctrl+`** or any F-key | from the live site back to the console |
| `j` `k` `gg` `G` `/regex` | move / filter the file list · `⏎` loads a file into the hex, entropy, spectrogram and dependency panes |
| `x` · `:sel png` · `:sel flag` | tick files |
| **F4** `:Φ` · `:Φ?` | flag scan · show findings |
| **F6** `:dp` · **F5** `:xpl p25` | deep scan · explore 25 pages |
| **F7** `:ρn "Old">"New" str paths` | rename names (str = everywhere in code, paths = rename files) |
| **F8** `:pk s30` · `:sa` · **F9** `:tr formal` | zip (split 30 MB) · standalone html · tree map |
| **F10** `:ai <question>` | ask Claude (`:set key=sk-…` first) |
| `qq` … `q` · `@q` | record commands into register q · replay them |
| `:set deep on` · `:set split=30` | options and fields |
| **F12** / `:c` | cancel |
| `:panel` · `:ui classic` | the classic in-page panel · switch back to the classic UI |

### Viewer panes, slots and layouts

The seven small panes (centre bottom row = slots 1–3, right column = slots 4–7) can each show any pane type:
`hx` hex · `ent` entropy+spectrogram · `dep` dependencies · `net` waterfall · `pkt` packets · `reg` registers · `map` tree,
plus four viewers for the selected file:

| pane | shows | keys (when the pane has focus: Tab or click) |
|---|---|---|
| `img` | the image on a checkerboard (transparency), size, zoom, pixel under the mouse | wheel / `+` `-` zoom · drag pan · `0` fit · `1` 1:1 |
| `mdl` | glb / gltf in 3D (three.js bundled in the app), triangle/vertex/mesh/material/texture counts | drag orbit · wheel zoom · `w` wireframe · `f` reframe |
| `aud` | waveform with play / pause / seek (the spectrogram stays in `ent`) | click to seek · space play/pause · `h` `l` ∓5 s |
| `fnt` | sample text in the font + its name table (family, style, version, maker…) | `:fnt <your text>` |

| | |
|---|---|
| `:pane` · `:pane 2 img` · `:pane reset` | show slots · put a pane type in slot 2 (swaps if it's elsewhere) · default slots |
| `:layout save art` · `:layout load art` · `:layout ls` · `:layout rm art` | named layouts |
| `:au` · `:au 12` · `:au +5` · `:mdl wire` · `:img 1` | the same controls as commands (work in macros) |

Slots, saved layouts and the `"q "w "e` macro registers are kept in the app's settings and come back after a restart.

### More commands (F1 lists them all)

| | |
|---|---|
| `:unpack` | unpack bundles into files you can preview: Unity bundles, RPG Maker images/sounds, sprite-sheet frames, Godot `.pck`, Construct 3 |
| `:aa` · `:pc` | Unity Addressables catalog (every bundle + name, fetches the missing ones) · PlayCanvas project (every asset) |
| `:src` | rebuild the original source files from source maps (`_src/`) |
| `:gal` | asset gallery: one offline page with thumbnails, audio, fonts, 3D models and filters |
| `:gpu on` | capture WebGL textures + shaders (`_gpu/`) |
| `:memdump heap` | Unity / Emscripten games: files in the game's memory (`_runtime/`) |
| `:bot 5m` · `:bot ai 5m` · `:bot stop` | play the game for a while to catch files that load later (AI mode shows the cost first) |
| `:wb missing` · `:wb 2023-05` | restore files the site lost from the Wayback Machine · rip the page as it was on a date |
| `:frames` · `:o frame 1` | games inside frames from other sites: list them / open one |
| `:pk replay` · `:pk pub` | zip that answers the game's server calls offline (after `:set record_replay on`) · zip that works from any folder / host |

### Mobile mode (phones and tablets)

Many games load different files on phones. `:mobile on iphone` (or `pixel`, `ipad`, add `landscape`) reloads the
current site as that device: phone user agent (and the browser's "mobile" hints), touch instead of mouse
(`navigator.maxTouchPoints`, coarse pointer, touch events from the mouse), the device's screen size, pixel ratio and
orientation. The site is shown at the device's size, centred in the view. The ripper then sees what the mobile version
loads. The setting is remembered **per site** (also after a restart); `:mobile off` goes back to desktop. In the classic
UI it's the *desktop / iPhone / Pixel / iPad* menu in the toolbar.

## Using it (classic UI)

- Type or paste a link in the big box (or the address bar) and press **Enter** / **rip it**. `example.com` is fine — `https://` is added.
- **panel** shows or hides the ripper panel (Ctrl/Cmd+Shift+P); if you closed the panel, this opens it again.
- **rip** turns the panel off/on (the page reloads).
- **downloads** opens the folder with everything you've saved; the green notice in the toolbar opens the last file.
- **⌂** goes back to the start page with your recent links.
- Keys: Ctrl/Cmd+L link · Ctrl/Cmd+R reload · Alt+←/→ back/forward · Ctrl/Cmd+Shift+D downloads · F12 the site's dev tools.

Options on the start page:
- **rip_on_load** — open the panel on every page (same as the **rip** switch).
- **relax_site_security** — drops the site's Content-Security-Policy headers inside the app, so the panel's AI and some
  exports work on strict sites. It only affects pages opened in this app.
- **site_data → clear** — forgets cookies, logins and storage of every site opened in the app.

Sites opened in the app keep their logins between runs (like a normal browser profile), separate from your real browser.

## Build

```bash
npm run dist:win
```

```bash
npm run dist:linux
```

### macOS

You're on Windows, so this is for a Mac you (or someone else) have. On the Mac, in Terminal:

```bash
cd asset-ripper/app
```

```bash
npm install
```

```bash
npm run dist:mac
```

That makes `dist/Asset-Ripper-3.7.0-mac-x64.dmg` (Intel Macs) and `dist/Asset-Ripper-3.7.0-mac-arm64.dmg` (Apple
Silicon: M1 and later), plus `.zip` versions of each.

The app isn't signed by Apple, so macOS blocks the first launch. Either right-click **Asset Ripper** in Finder →
**Open** → **Open**, or run this once in Terminal (in the folder with the app):

```bash
xattr -dr com.apple.quarantine "Asset Ripper.app"
```

Without a Mac: `npm run dist:mac-zip` also works on Linux / Windows and makes the two `.zip` files (the `.dmg` step
needs macOS). Unzip on the Mac, drag **Asset Ripper.app** to Applications, then open it as above.

`npm run sync` copies `../asset-ripper.js` into the app (the build and start scripts do this automatically).
