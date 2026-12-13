# How does a microwave heat food? (explainer video)

A 40 second vertical video (1080x1920, 30 fps) in the same pixel-art look as the other
explainers, made entirely by code. It follows the robot vacuum video's recipe: real speed,
slow right down, four numbered questions, all the parts named, then back up to speed into
the opening shot so it loops. The title is on screen inside the first second.

**Status: model sheets (checkpoint 1). No timing, text or music yet.**

## Story (planned)

| Time | What happens |
| --- | --- |
| 0-4 s | Real speed: a frozen meal goes in, the door shuts, the plate starts turning. Title in the first second. |
| 4-6 s | Time slows right down; the camera dives through a see-through case. |
| 6-12 s | 1 Where do the waves come from? The magnetron, fed by a high-voltage transformer. |
| 12-18 s | 2 How do they get in? A metal tunnel leads them into the box; they bounce off the metal walls; the holes in the door's screen are too small for them. |
| 18-26 s | 3 Why does food get hot? Water molecules are twisted back and forth billions of times a second, bump their neighbours and heat up. |
| 26-32 s | 4 Why does it spin? The waves leave hot and cold spots, so the plate carries the food through them. |
| 32-36 s | All the parts named in order. |
| 36-40 s | Back up to speed, "DING!", and into the first shot again. |

The numbers are typical, rounded values, not any one product's: about 1,000 watts, waves
about 12 cm long (about 2,450 million a second), holes in the door screen 1 to 2 mm across.
The oven, the kitchen and the meal are generic; no real brand is shown.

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

## Model sheets

```bash
npm run sheets
```

writes 18 pictures to `out/sheets/`: the kitchen, the oven outside and see-through, each
part inside it, the meal frozen and hot, and the two close-up worlds (the door's screen
and the water molecules). `sh tools/sheetcheck.sh` also joins them into contact sheets.

## Where things live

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
- `tools/render.js`: draws the pictures in headless Chromium.
