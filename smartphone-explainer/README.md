# What happens when you tap? (smartphone explainer)

A 40-second, vertical (1080x1920), pixel-art explainer video that follows **one tap**
through a phone, in super slow motion. It is drawn entirely by code: there is no video
editor and no drawing program involved. The phone is a made-up, generic one.

This is the "hype" one: 150 beats a minute, hard cuts, whip pans, screen shake, flashes
and a neon look.

## The story

| Time | What you see |
| --- | --- |
| 0:00 | Real speed: tap, tap, tap. Title: WHAT HAPPENS WHEN YOU TAP? |
| 0:03 | Slowing... the phone bursts into floating layers. SLO-MO! |
| 0:05 | **1 What feels it?** The touch grid under the glass catches the finger. |
| 0:11 | **2 What decides?** The signal races to the main chip. |
| 0:18 | **3 What lights up?** The screen redraws; every dot is three tiny lights. |
| 0:24 | **4 What buzzes?** A magnet shakes a little weight: the buzz you feel. |
| 0:30 | **Tap to buzz**: the whole chain again. 0.05 seconds! |
| 0:35 | The layers slam shut and it speeds back up. The end joins the start, so it loops. |

The stopwatch in the top-right corner counts milliseconds since the finger touched.

## The numbers (typical, rounded)

- Tap to "you see and feel it": about 50 milliseconds (0.05 s).
- The touch grid is checked up to about 240 times a second.
- The screen is redrawn up to about 120 times a second.
- The buzz motor's weight shakes about 160 times a second.

Real phones differ; these are ordinary ball-park figures, kept simple.

## Set-up on a Mac (one time)

1. Install **Node.js** (version 20 or newer) from <https://nodejs.org> (pick the "LTS" download and run it).
2. Install **ffmpeg**. If you have Homebrew:

   ```bash
   brew install ffmpeg
   ```

3. Open the Terminal app, go into this folder, and install the project's parts:

   ```bash
   cd smartphone-explainer
   ```

   ```bash
   npm install
   ```

   ```bash
   npx playwright install chromium
   ```

## Making the video

```bash
npm run all
```

That makes the music (`out/music.wav`) and then the video (`out/final.mp4`). It takes a couple of minutes.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run stills` | Saves a few still pictures to `out/stills/` (quick check) |
| `npm run preview` | Half-size silent video, `out/preview.mp4` (faster) |
| `npm run music` | Only the soundtrack |
| `npm run video` | Only the video (uses the soundtrack if it exists) |
| `npm run serve` | Plays it live in your browser at <http://localhost:8080> |
| `npm run instagram` | Copies the finished video and a cover picture into `../instagram-ready/` |

To grab any single moment: `node tools/render.js at 12.5` (the number is the time in seconds).

## Where things are

| File | What is in it |
| --- | --- |
| `src/timeline.js` | **Start here.** All the timing and every word on screen. Picture and music both read it. |
| `src/models.js` | The 3D models: phone layers, chip, buzz motor, finger, the neon room. |
| `src/scene.js` | The "director": moves the finger, the signal and the camera. |
| `src/materials.js` | Colours and the pixel-art shading; the screen and touch-grid patterns. |
| `src/pixelpass.js` | Outlines, the x-ray effect and the glow. |
| `src/hud.js` | Everything drawn on top: stopwatch, banners, labels, stamps, flashes. |
| `tools/music.js` | The soundtrack, made from maths (no samples). |
| `tools/render.js` | Draws every frame in a hidden browser and hands them to ffmpeg. |

### Easy things to change

- **Words on screen**: edit the text in `src/timeline.js` (`TITLE`, `BANNERS`, `LABELS`, `FACTS`, `POPS`).
- **Less shake and flash**: lower the second number of each pair in `HITS` in `src/timeline.js`.
- **Colours**: `PAL` at the top of `src/materials.js`, and `C` at the top of `src/hud.js`.
- **Camera moves**: the `KEYS` list at the top of `src/scene.js`.

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).
