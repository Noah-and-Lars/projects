# How does a microwave heat food? (explainer video)

A 40 second vertical video (1080x1920, 30 fps) in the same pixel-art look as the other
explainers, made entirely by code. It follows the robot vacuum video's recipe: real speed,
slow right down, four numbered questions, all the parts named, then back up to speed into
the opening shot so it loops. The title is on screen inside the first second.

**Status: approved.** The finished video is copied to `instagram-ready/` with `npm run instagram`.

## Story

| Time | What happens |
| --- | --- |
| 0-4 s | Real speed: a frozen meal goes in, the door slams, the plate starts turning. The title lands in the first second. |
| 4-6 s | Time slows right down; the camera pushes in and the case turns see-through. |
| 6-12 s | 1 What makes the waves? The magnetron, fed by a transformer and capacitor; its aerial sends the waves out. |
| 12-18 s | 2 How do they get in? A metal tunnel leads them into the box; they bounce off the metal walls; the holes in the door's screen are too small for them (light fits). |
| 18-26 s | 3 Why does food get hot? Into the food: water molecules twist back and forth as the wave's push reverses, bump their neighbours and heat up. |
| 26-32 s | 4 Why does it spin? Hot and cold spots; then, in fast forward, the plate carries the food through them. |
| 32-36 s | All the parts named in order. |
| 36-40 s | Back up to speed, "DING!", the door opens on a hot meal, and a hard cut back to the first shot. |

The numbers are typical, rounded values, not any one product's: about 1,000 watts, waves
about 12 cm long (about 2,450 million a second), about 4,000 volts feeding the magnetron,
holes in the door screen 1 to 2 mm across, food from about -18 C (a freezer) to about 75 C,
turntable about 6 turns a minute.

What is simplified on purpose: the waves are drawn as glowing lines at their real 12 cm
length, but the slow motion is not to scale (nothing could show 2,450 million swings a
second); the door-screen close-up is not to scale (a real wave is about 80 times wider than
a hole); water molecules twist to follow the wave rather than flipping fully over; the
tunnel is shown on top of the box, where many home ovens feed from the side wall.
The oven, the kitchen and the meal are generic; no real brand is shown.

## Caption suggestion

> Your microwave never heats the food directly. It shakes the water inside it.
>
> 1. A magnetron turns electricity into microwaves
> 2. A metal tunnel leads them into a metal box, where they bounce around
> 3. The holes in the door are too small for them to escape
> 4. Water in the food twists back and forth billions of times a second. That is the heat
> 5. The plate turns so the food passes through the hot spots
>
> Did you know why the plate spins?
>
> Made with AI.
>
> #microwave #howitworks #science #physics #engineering #explained #pixelart #stem #learnontiktok #didyouknow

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
npm run sheets
```

writes 18 model sheets to `out/sheets/` (each model on its own).

```bash
npm run stills
```

writes one picture per second of the video to `out/stills/`.

```bash
npm run all
```

makes the music (`out/music.wav`), the full video `out/final.mp4`, and runs the checks
(file format, loudness, flashes).

```bash
npm run instagram
```

copies the finished video, plus a cover picture, into the `instagram-ready` folder that
sits next to this project. Only after the video is approved.

One moment only: `node tools/render.js at 12.5` writes `out/stills/t_12.50.png`.

## Where things live

- `src/timeline.js`: the single source of truth. Scene times, speed, every word on screen,
  and the cues the music follows. Change text and timing here.
- `src/shots.js`: the running order. The camera's moves (the `KEYS` list) and how
  everything is posed at each moment.
- `src/hud.js`: the overlay: top bar, title, banners, labels, fact boxes, stamped words, tracker.
- `src/microwave.js`: the oven. Case, door with its metal screen, control panel with a
  working four-digit display, cooking box, turntable (glass plate, roller ring, motor),
  magnetron, transformer, capacitor, fan, circuit board, and the metal tunnel on top.
  Parts that can be drawn see-through are separate groups.
- `src/kitchen.js`: worktop, tiled wall, cupboards, fridge and the things on the worktop.
- `src/food.js`: the frozen meal (8 patches that can each be frosty or hot) and the arm.
- `src/micro.js`: the two close-up worlds, wave ribbons, steam.
- `src/scene.js`: the stage. It poses everything from a plain description (camera, door,
  meal, what is see-through, where the waves are), so sheets and video shots share it.
- `src/sheets.js`: the list of model sheets.
- `src/materials.js`, `src/pixelpass.js`: the look (four flat tones with dithering,
  outlines, see-through case, glow), drawn at 270x480 and scaled up 4x.
- `src/pixfont.js`: pixel text in Press Start 2P (bundled in `assets/`, SIL Open Font License).
- `tools/render.js`: draws every frame in headless Chromium and pipes them to ffmpeg.
- `tools/music.js`: synthesises the tune, drums and sound effects (120 beats a minute, all in one key).
- `tools/check.js`: checks the finished file. `tools/flicker.py` and `tools/frames.sh` help look for flicker.
