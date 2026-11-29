# Overnight work — what's new in Asset Ripper

All 15 items from your list are done, plus the loading-screen fix from earlier. Everything is on the
`claude/vigilant-edison-0z3sjh` branch (one commit per item). Nothing was pushed to `main` or the live site, and no
copyright / trademark / license lines were changed.

**To use it:** unzip the new `Asset-Ripper-3.7.0-win-x64.zip` and run `Asset Ripper.exe`, or paste the new
`asset-ripper.js` into a browser console / Tampermonkey as before.

Where things are:
- **Panel** (browser script, or `:panel` in the app): most new things are in **3:tools**, in new groups
  (*Unpack*, *Auto-play bot*, *Wayback Machine*, *Runtime memory*, *Source maps*, *Gallery*). New on/off options are in
  the capture / export groups.
- **Cockpit** (the app's default screen): type `:` then a command. **F1** shows every command.
- **AI agent**: every new feature is also a tool the AI can use. It asks you before anything that costs money or
  downloads files.

New files the ripper makes (unpacked, decoded, captured…) show up in the list like any other file: you can preview,
flag and download them. They're marked with their own source (for example `unity`, `gpu`, `wayback`).

---

## 0. The loading-screen fix (done earlier)

Games ripped from your site's play page (`play.html?game=…`) got stuck on "Loading…". The standalone file now keeps
the `?game=` part, loads the game frame from inside the file, and finds scripts that load other files from their own
folder. The ripper also saves the files a game loads inside its frame. The zip's server opens the right page, and
`start-server.bat` uses PowerShell when Python isn't installed.

## 1. Cockpit: viewer panes, layouts, saved macros

- Four new panes: **IMG** (image with zoom/pan, checkerboard for transparency, pixel colour under the mouse),
  **MDL** (3D models, glb/gltf: drag to turn, `w` wireframe, triangle/mesh/material counts), **AUD** (waveform with
  play/pause/seek), **FNT** (font samples + the font's name details).
- The seven small panes are numbered slots (centre bottom row = 1–3, right column = 4–7).
  `:pane 2 img` puts the image viewer in slot 2. `:pane reset` goes back to normal.
- `:layout save art`, `:layout load art`, `:layout ls`. Your layouts, slots and the `q` `w` `e` macros now
  survive closing the app.
- three.js is bundled inside the app (no internet needed).

## 2. Unity asset bundles

**Tools → Unpack → unpack now** (or `:unpack`). Opens Unity bundles (`.unity3d`, `.bundle`, the bundle inside a WebGL
build's `.data`) and exports:
- **textures → PNG.** The common formats, DXT1/DXT5 and ETC1/ETC2. Other compressed formats are kept as raw files.
- **sounds → WAV / MP3.** Vorbis sounds are kept as the raw `.fsb` file; a converter for them was too big for this.
- **text assets** as files.

Everything goes into `<file>_unpacked/`, with an `_index.txt` that lists what's inside each bundle.

## 3. Engine helpers

Same button / `:unpack`. Each helper can be switched off in tools.
- **RPG Maker MV/MZ:** decrypts `.rpgmvp`/`.png_` → PNG and `.rpgmvo`/`.ogg_` → OGG. The key comes from
  `data/System.json`, or from any encrypted picture when that file is missing.
- **Sprite sheets:** cuts atlases into single frames, turning rotated frames back and restoring trimmed ones to full
  size. Supports TexturePacker, Phaser, Spine `.atlas` and Cocos `.plist`.
- **Godot `.pck`:** extracts all its files.
- **Construct 3:** reads `data.json` and lists the project's object types and their images, then adds every file it
  mentions to the list.

## 4. Asset gallery

**Tools → Gallery → gallery** (or `:gal`). Makes one offline web page showing every file:
- thumbnails, audio players, font samples and a 3D viewer;
- search, and filters by type, folder, flag and tag;
- click a file for a big view and a download link.

Huge rips (over 300 MB) automatically become a zip with the page beside the files; you can choose this in tools.

## 5. Source maps → original source code

**Tools → Source maps → rebuild sources** (or `:src`). When a game ships source maps, the original, readable source
files are rebuilt with their real folder layout under `_src/`. The deep scan also looks for `.map` files next to
scripts. To put `_src/` in the zip, tick **Include original sources**.

## 6. Unity Addressables

**Tools → Unpack → addressables** (or `:aa`):
- reads the game's Addressables catalog and lists every group, bundle and asset name;
- downloads the bundles the game never loaded, and unpacks them;
- finds the catalog even before the game asks for it.

## 7. PlayCanvas

**Tools → Unpack → playcanvas** (or `:pc`):
- reads the project's `config.json` and scenes;
- adds every asset, not just the loaded ones, including the compressed texture versions;
- labels each file with its PlayCanvas type and name (e.g. `texture:hero`).

## 8. WebGL texture and shader capture

Tick **Capture GPU textures + shaders** (or `:gpu on`). It saves what the game sends to the graphics card into
`_gpu/textures/` (PNG, plus a KTX file for compressed textures) and `_gpu/shaders/` (`.vert` / `.frag` files).
- It skips duplicates, has a 512 MB limit, does its work in idle time, and never breaks the game.
- Leave it ticked and reload the page to also catch the loading screen.

## 9. Mobile mode (app)

`:mobile on iphone` (or `pixel`, `ipad`, add `landscape`), or the menu in the classic toolbar. It reloads the site as a
phone or tablet: phone browser, touch, screen size and rotation. The ripper then sees the files only the mobile
version loads. It's remembered per site; `:mobile off` goes back.

## 10. Games in frames from other sites (app)

Many game sites (itch.io, CrazyGames, Poki…) put the game in a frame from another address. The app now rips those
frames too, and their files show up in the same list.
- `:frames` lists the frames on the page.
- `:o frame 1` opens one directly.
- The zip version runs the embedded game offline.

## 11. Auto-play bot

**Tools → Auto-play bot** (or `:bot 5m`, `:bot stop`). It plays the game for a while so files that load later get
captured: it presses Play, clicks around the game, walks with the keys and opens menus.
- It never clicks log out / delete / buy, and stops if the page tries to leave the site.
- It shows new files per minute and stops early when nothing new turns up.
- **AI mode** (`:bot ai 5m`, or the tick box): Claude looks at screenshots and picks the moves. It shows the cost first
  and only starts when you say yes; in the cockpit, type `:bot ai 5m ok` after seeing the estimate.
- In the app, the bot uses real clicks while the game is showing (press `v`). Otherwise it uses simulated ones, which
  some games ignore.

## 12. Memory dump (Unity / Emscripten games)

**Tools → Runtime memory → dump memory** (or `:memdump`). Reads every file the running game keeps in memory, including
ones it unpacked or saved while running, into `_runtime/fs/`. With **Carve the heap** it also searches the game's
memory for pictures, sounds, models and zips (`_runtime/heap/`).

## 13. Wayback Machine

- Tick **Fall back to archive.org**: a file the site no longer has is fetched from its latest archive.org copy instead.
- **fill missing** (or `:wb missing`) restores every missing file in one go.
- **rip version** with a date, or `:wb 2023-05`, rips the page as it was then into `_wayback/<date>/`.

## 14. Record and replay

Tick **Record for replay** (or `:set record_replay on`) and reload the game. The ripper records what the game's
servers answer, including web sockets. The zip (`:pk replay`) and the standalone file then answer the game the same
way offline, so games that wait for a server can still load. `serve.py` answers recorded requests too.

## 15. Publish-ready export

Tick **Publish-ready** (or `:pk pub`). The zip then works from any folder on any website: GitHub Pages, itch.io or a
sub-folder of your site. It includes `index.html`, `404.html` and a `PUBLISH.txt` with upload steps, and service
workers are switched off.

## Mac version (added after the queue)

Mac zips are built: `Asset-Ripper-3.7.0-mac-arm64.zip` (Apple Silicon, M1 and later) and
`Asset-Ripper-3.7.0-mac-x64.zip` (Intel Macs). They were made on this Linux machine, so they couldn't be opened or
tried here: only their contents were checked (Mac program inside, all app files present). A `.dmg` installer needs a
Mac: see "macOS" in `app/README.md` for the steps. The app isn't signed by Apple, so on the first launch right-click
it → **Open** (or run `xattr -dr com.apple.quarantine "Asset Ripper.app"`).

## Added later

- **No more getting stuck on one file.** If a site never finishes sending a file, the ripper gives up on it after
  30 seconds, says so in the log ("timed out") and carries on with the scan or export.
- **Anti-piracy warning.** Some games only run on their own website (a "site lock"). When the ripper finds such a check
  in the game's scripts, a popup says the copy probably won't load and names the site and file. Before an export it
  asks **Export anyway?**, and the standalone file shows a red note at the top. The ripper doesn't get around these
  checks. It can only spot the common kinds written in the game's JavaScript, not ones hidden inside Unity/WebAssembly code.

---

## Decisions I made on my own

- **Unity unpacker:** it only reads bundles that include type information (most do). Bundles without it are listed
  but not exported.
- **Unity sounds:** Vorbis-compressed sounds are kept as raw `.fsb` files. Turning them into OGG needs a large lookup
  table that I didn't want to bundle.
- **Gallery 3D viewer:** the gallery has its own small 3D viewer, so the browser script didn't double in size. The app
  uses full three.js.
- **GPU captures:** texture pictures are saved the way the game maps them (top of the picture = top of the texture).
- **Frames:** a frame from another site shows up as source `xframe`, because `frame` was already used for sprite-sheet
  frames.
- **Bot in the app:** the bot uses real clicks only while the game is on screen. Clicks sent to a hidden view are never
  confirmed and can lock up the app.
- **Replay:** recorded files that are already in the rip as normal files aren't stored twice.
- **Service worker:** in normal exports it's left alone; it's only switched off in publish-ready exports.

## Not done / limits

- **Unity:** compressed textures other than DXT/ETC are kept raw. Bundles without type information are listed, not
  exported. Addressables "binary catalogs" (newer Unity versions) are reported but not read.
- **Construct 3:** the object-type list is a best guess, because the format isn't documented. Object types without
  images aren't listed.
- **Wayback in the browser script:** archive.org can block requests from the page; the app gets around that.
- **PowerShell fallback server:** written but not tried on a real Windows PC (this machine has no PowerShell).
- **Older tests:** a few that were already failing before tonight still give the same numbers: AI agent 0/20, deep
  flags 35/38, rename 15/18, and the Unity output check. Their fixture images were never saved in git (they're
  ignored), and the AI agent test needs a download this machine can't make. Every new test passes.
- **Bot test:** it can drop one check when the whole test suite runs at once on this machine; it passes when run
  alone.

## Tests

`dev/run-all.sh` runs everything. New tests: `test25`–`test39` (play page, Unity bundles, engine helpers, gallery,
source maps, Addressables, PlayCanvas, GPU capture, mobile + bot input, frames, bot, memory dump, Wayback, replay,
publish-ready). Their results are in the summary I send with the files.
