# Hired to break in (red team explainer)

A 40-second, vertical (1080x1920), pixel-art explainer video about a **red team**: the
people a company pays to break into it, so the weak spots get found and fixed before a
real criminal finds them. It is drawn entirely by code: there is no video editor and no
drawing program involved. The company, the building and the people are all made up.

The look is a night-time heist: a crew in a van, night-vision cameras, a quiet walk past
the guards, and a real-looking terminal window. It stays at the "what they do and why"
level. Nothing in it works as instructions.

## The story

| Time | What you see |
| --- | --- |
| 0:00 | Night camera: someone walks into an office building. ACCESS GRANTED. Title: THEY BREAK IN FOR A LIVING. |
| 0:04 | REWIND! The day counter spins back to day 1. |
| 0:06 | **1 Who sent them?** The company's boss signs a permission letter. It lists what is allowed and what is not. |
| 0:12 | **2 How do they scout?** A stake-out from the van, and a scan to see which digital doors were left open. |
| 0:18 | **3 How do they get in?** A fake email gets clicked, and a "delivery" gets the door held open. |
| 0:24 | **4 Who hunts them?** The blue team (the defenders) watch their screens. The crew plants a harmless flag. Spotted! |
| 0:30 | **The wrap-up**: a report of every hole found. Then every hole fixed. |
| 0:36 | Next job... back to the night camera. The end joins the start, so it loops. |

The counter in the top-right corner is the day of the job. The meter next to it shows how
alert the defenders are.

## The facts (kept simple)

- A red team attacks **with written permission**. The letter says what is in and out of
  bounds: no real damage, no real stealing.
- Scouting includes a scan that asks a computer which of its "ports" (digital doors) are open.
- A very common way in is a person: a clicked link, or a door held open for a stranger.
- The red team attacks and the blue team defends. Both work for the same company.
- The point of the job is the report at the end, so the holes get fixed.

The day numbers (a job of about two weeks) and the scoreboard (12 holes) are ordinary
made-up examples; real jobs vary a lot.

### About the terminal window

The scan on screen is written to look like the real thing: a real prompt, a real command
(`nmap`, a free and very widely used scanning tool) and output in its usual layout. The
address it points at, `203.0.113.10`, is from a block reserved for examples, so it belongs
to nobody. To change the wording, edit `TERMINALS` in `src/timeline.js`.

## Set-up on a Mac (one time)

1. Install **Node.js** (version 20 or newer) from <https://nodejs.org> (pick the "LTS" download and run it).
2. Install **ffmpeg**. If you have Homebrew:

   ```bash
   brew install ffmpeg
   ```

3. Open the Terminal app, go into this folder, and install the project's parts:

   ```bash
   cd red-team-explainer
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
| `src/models.js` | The 3D models: the office building, the crew's den, the van, the blocky people. |
| `src/scene.js` | The "director": moves the people, the doors, the screens and the camera. |
| `src/materials.js` | Colours and the pixel-art shading. |
| `src/pixelpass.js` | Outlines, the see-through front wall, the glow and the night-vision look. |
| `src/hud.js` | Everything drawn on top: camera frame, day counter, banners, labels, the terminal, stamps. |
| `tools/music.js` | The soundtrack, made from maths (no samples). |
| `tools/render.js` | Draws every frame in a hidden browser and hands them to ffmpeg. |

### Easy things to change

- **Words on screen**: edit the text in `src/timeline.js` (`TITLE`, `BANNERS`, `LABELS`, `FACTS`, `POPS`, `ORDERS`, `TERMINALS`).
- **Less shake and flash**: lower the second number of each pair in `HITS` in `src/timeline.js`.
- **Colours**: `PAL` at the top of `src/materials.js`, and `C` at the top of `src/hud.js`.
- **Camera moves**: the `KEYS` list at the top of `src/scene.js`.
- **Night vision on or off**: `nightVisionAt` in `src/timeline.js`.

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).
