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

## Using it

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

`npm run sync` copies `../asset-ripper.js` into the app (the build and start scripts do this automatically).
