# How does a robot vacuum work? (explainer video)

A 40 second vertical video (1080x1920, 30 fps, MP4 with chiptune sound) that
loops seamlessly. Everything is made by code: the 3D model, the pixel-art look,
the on-screen text and the music. Rendering it twice gives the same video.

It is the sister video to the electric toothbrush explainer and follows the
same recipe: start at real speed, slow time down, walk through the parts one
question at a time, name them all, then speed back up into the opening shot.

## Story

| Time | What happens |
| --- | --- |
| 0-4 s | Real speed. The robot eats a trail of crumbs. Title drops in. |
| 4-6 s | Time slows to 8x slower. The camera dives under a "glass floor". |
| 6-8 s | "Sweeps, then sucks!" seen from underneath. |
| 8-14 s | 1 What grabs the dirt? Side brush, then roller brush. |
| 14-20 s | 2 Where does it go? Dust bin, filter, fan. |
| 20-26 s | 3 How does it steer? Two wheels, each with its own motor. |
| 26-32 s | 4 How does it see? Spinning laser maps the room. |
| 32-36 s | All the parts named in order. |
| 36-40 s | Back up to speed (8x, 4x, 2x, real) and into the first shot again. |

The numbers are typical, rounded values, not any one product's: roller brush
about 960 turns a minute (16 a second), side brush about 160 turns a minute,
laser about 5 turns a second, driving speed about 30 cm a second. At 8x slower
the roller turns exactly once per beat of the music.

## Set-up (Mac)

1. Install Node.js (the "LTS" version) from nodejs.org.
2. Install ffmpeg: `brew install ffmpeg`
3. In Terminal, inside this folder:

```bash
npm install
```

```bash
npx playwright install chromium
```

## Making the video

```bash
npm run stills
```

writes eight PNGs to `out/stills/` (a quick check that everything works).

```bash
npm run preview
```

writes `out/preview.mp4`: half size, silent, takes a minute or two.

```bash
npm run all
```

makes the music (`out/music.wav`) and then the full video `out/final.mp4`.

```bash
npm run instagram
```

copies the finished video, plus a cover picture, into the `instagram-ready`
folder that sits next to this project.

One moment only: `node tools/render.js at 12.5` writes `out/stills/t_12.50.png`.

## Where things live

- `src/timeline.js`: the single source of truth. Scene times, speeds, every
  word on screen, and the cues the music follows. Change text and timing here.
- `src/models.js`: the robot (cover, brushes, wheels, bin, filter, fan,
  battery, laser), the room and the crumbs, built from simple shapes.
- `src/scene.js`: the director. For any time it poses the model, moves the
  camera (the `KEYS` list near the top) and tells the HUD where labels point.
- `src/materials.js` and `src/pixelpass.js`: the look. The scene is drawn at
  270x480 in four flat tones with dithering, outlines are found from depth and
  surface direction, the cover turns into a glowing x-ray outline, bright
  things get a dithered glow, then it is scaled up 4x with hard pixel edges.
- `src/hud.js`: the full-size overlay in the Press Start 2P pixel font (bundled
  in `assets/`, SIL Open Font License): top bar, title, banners, labels, fact
  boxes, pop words, sparkles.
- `tools/render.js`: draws every frame in headless Chromium and pipes them to
  ffmpeg.
- `tools/music.js`: synthesises the tune, drums and sound effects.
