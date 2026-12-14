# Machines at Full Power #2: the race car (a "hard edit")

A vertical (1080x1920) pixel-art hard edit, about 26 seconds, about a made-up open-wheel race car:
the launch, the engine, the gear shifts, downforce, braking and a pit stop. Same look and the same
code layout as `../f22-hard-edit/` (shots as small functions, the car stays still and the world
slides past, tempo is one setting). It is timed to the song the owner picked in Instagram
(**"addiction (Slowed)"**, LONOWN and Asenssia, about 174.8 beats a minute). The song is **not**
in this folder and never will be: the video is delivered without it and the song is added in the app.

**Status: checkpoint 2, full draft.** Model sheets approved.

## The running order (76 beats at 174.8 a minute, about 26.1 s; every cut is on a beat)

| Time | Beats | What you see |
| --- | --- | --- |
| 0:00 | 0-8 | Lights out, tyre smoke, the car launches; the title **0-100 KM/H IN 2.6 SECONDS** and the tag **MACHINES AT FULL POWER #2** in the first second; a counter runs 0 to 100 km/h and stops at 2.6 s. |
| 0:02.7 | 8-18 | (the song's first change) The engine cover goes see-through: **1,000 HP**, pistons, turbo, battery boost and electric motor; a rev counter climbs and bounces off the limiter: **MAX REVS**. |
| 0:06.2 | 18-28 | **8 GEARS**: the steering wheel's shift lights fill and the car shifts up on every beat, 1 to 8; the gearbox cut open; a fly-by. |
| 0:09.6 | 28-44 | **DOWNFORCE**: air streams over the wings, arrows press the car down; the camera rolls over and on the song's second change (13.7 s) the car is shown driving on the ceiling: **UPSIDE DOWN?!** "In theory, it could drive on a ceiling." |
| 0:15.1 | 44-54 | Slow motion: **HARDEST BRAKING**, the speed falls 300 to 80 km/h, a brake disc glows (over 1,000 °C), the driver is thrown forward: **5 G**. |
| 0:18.5 | 54-72 | **THE PIT STOP**: freeze frame (about 20 crew, wheel gun, jack, new tyre), then a timer runs to 2.00 s while each wheel is done on a beat (1, 2, 3, 4: the 3 and 4 land on the song's big hits near 22.7 and 23.4 s). **GUESS THE TOP SPEED** with an arrow down to the comments. |
| 0:24.7 | 72-76 | (the song's third change) **350 KM/H** past the camera; then back on the grid behind the car, the five red lights come on one by one with the follow card **MACHINES AT FULL POWER / FOLLOW FOR #3**. The next frame is the lights going out: the loop. |

## The song (not in this folder)

"addiction (Slowed)" by LONOWN and Asenssia, the part Instagram picks by default. Its tempo (about
174.8 beats a minute), its first beat (at 0.0 s) and its section changes (about 2.7, 13.7 and 24.7 s)
were measured from a screen recording, and are estimates of about a tenth of a second. Every cut is
on that beat grid. No AI has heard the song: check it in the app.

Three copies of the video are made:

| File | Sound | Use |
| --- | --- | --- |
| `out/final-no-music.mp4` | sound effects only | **the one to post**: add the song in Instagram |
| `out/final-click.mp4` | effects + a click on every beat (bell on the song's section changes) | to check the timing |
| `out/final.mp4` | effects + a stand-in beat at the same tempo, made from maths | to feel the edit before posting |

## The car, the people, the place

- **The car**: number 62, cream, violet and yellow, no real team, sponsor or logo. Modelled in
  detail: front wing (main plane, three flaps, endplates), nose, halo, mirrors, sidepods with
  inlets, floor with fences and a plank, diffuser with strakes, rear wing with an opening flap
  and endplates, rain light, camera pod, wishbone suspension with push rods, 18-inch wheels with
  covers and a coloured tyre stripe, brake discs with rows of cooling holes and callipers.
- **Inside** (the engine cover and sidepods can turn see-through): a V6 with one bank cut open
  (pistons and rods move), crankshaft, intake, exhaust pipes, a turbo with turbine and compressor
  wheels on one shaft, the electric motor (MGU-K) with orange cables, the battery in green cells
  under the fuel tank, radiators, and an 8-speed gearbox cut open.
- **Steering wheel**: 15 shift lights (green, red, blue) that light one by one, a screen with
  the gear and speed, buttons and dials in plain colours (no words), paddles.
- **People**: the driver and a pit crew of 20 in race suits and helmets, with knees and elbows so
  they can kneel, crouch and hold things (wheel guns, jacks, wheels, a fire extinguisher).
- **The circuit**: a main straight on a summer day: tarmac, white lines, a start line and grid
  slots, red and white kerbs, grass, a tyre wall with belt panels, steel rails, a catch fence,
  a grandstand with a crowd, the pit wall with our team's stand, the pit lane with painted boxes,
  the garages (ours has a violet back wall and wheels in blankets), the overhead boom with the
  release lights, and the start-light gantry (five units of red lights).
- Everything flat on the ground (lines, kerbs, grid, pit box) is painted in one shader, so nothing
  flat sits on anything flat and nothing can flicker. Numbers and tyre stripes stand 1 cm proud.

## The facts (rounded, typical figures for a top open-wheel race car; checked December 2026)

| Claim on screen | Checked against |
| --- | --- |
| 0-100 km/h in about 2.6 s | Widely quoted for current top cars; depends on grip. (Wikipedia "Formula One car"; Red Bull "how fast do F1 cars go") |
| About 1,000 horsepower from a small turbo engine plus a battery boost | 1.6-litre V6 turbo hybrid, total about 750 kW (about 1,000 bhp); since 2026 about half of it electric (MGU-K up to 350 kW). (formula1.com 2026 power unit explainer; Motor Sport magazine) |
| 8 gears | All cars use an 8-speed semi-automatic sequential gearbox. (Wikipedia "Formula One car") |
| In theory it could drive upside down | Downforce exceeds the car's weight above roughly 150-200 km/h, so in theory it could stick to a ceiling. Never tried. Shown as "IN THEORY". (Wikipedia; Red Bull) |
| About 300 to 80 km/h in under 3 s, brakes over 1,000 °C, about 5 g | Brembo figures for the hardest stop of the year: about 330 to 80 km/h in about 2.6-2.8 s at about 4-5 g; carbon discs work from about 350 to 1,200 °C. (Brembo via conceptcarz; formula1.com; the-race.com) |
| About 20 crew, 4 tyres in about 2 s | Up to about 20 people (some sources count 22-24 with spotters); typical stops 2-2.5 s, record 1.80 s. (formula1.com; Wikipedia "Pit stop") |
| About 350 km/h top speed | Over 350 km/h on long straights; fastest in a race about 372 km/h. |

Note for the words on screen: the 2026 rules cut downforce by about 30%, which is why the
"upside down" line says "in theory" and the speed it would need is not shown.
Not shown on purpose: no real team, driver, sponsor, series name or logo, no crashes.

## Making it

In a cloud session (Playwright and Chromium are already there):

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p
```

On a Mac: Node 20+, `brew install ffmpeg`, then `npm install` and `npx playwright install chromium`.

```bash
npm run all
```

That makes the sound and all three videos in `out/` (about 3 minutes). Then:

```bash
npm run check -- out/final-no-music.mp4
```

| Command | What it does |
| --- | --- |
| `npm run sheets` | Model sheets: fixed views of the car, people and circuit, in `out/sheets/` |
| `npm run stills` | Two pictures from every shot, in `out/stills/` |
| `node tools/render.js at 12.5` | One moment (the number is seconds) |
| `npm run check` | Size, format, length, loudness and flashes per second of a finished file |

Easy things to change: words on screen are in `src/timeline.js` (`TITLE`, `STAMPS`, `BANNERS`, `LABELS`,
`CHIPS`); the tempo is one setting (`BPM=175 npm run all`).

## Where things are

| File | What is in it |
| --- | --- |
| `src/car.js` | The car, its wheels and brakes, the steering wheel, the engine, turbo, battery and gearbox. |
| `src/people.js` | The driver and the crew (with the arm `reach` solver), wheel guns, jacks, spare wheels. |
| `src/pit.js` | Where each of the 20 crew stands and what they do at every moment of the stop. |
| `src/track.js` | The circuit: barriers, grandstand, pit wall, garages, start lights. |
| `src/materials.js` | Colours, the pixel-art shader, the sky and the painted circuit floor. |
| `src/scene.js` | Poses everything from a "state" (see `src/sheets.js` for examples). |
| `src/timeline.js` | **Start here.** Tempo, the 34 shots, every word on screen, hits, readouts. |
| `src/shots.js` | The staging of every shot: camera, car speed, smoke, air, the crew's moment. |
| `src/hud.js`, `src/fx.js` | Words, counters, the rev dial, arrows; punch-ins, shake, glitches. |
| `tools/music.js` | Sound effects, the stand-in beat and the click track, made from maths. |

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).

## Flashing-light safety and checks (draft)

- Only two impact frames (one dark black-and-white frame each), at 13.7 s and 24.7 s; never red, never on the first frame.
- `npm run check` on the posted file: at most 1 full-screen flash in any one second (limit 3), no strong red.
- `python3 tools/flicker.py out/final-no-music.mp4` counts pixels that change and change straight back; the
  highest counts are in the launch and the roll-over, where the whole picture is moving fast (looked at frame by frame).
- Loudness of the effects-only copy about -21 LUFS (kept low so the song added in Instagram sits on top), true peak about -10 dBFS.

## Draft history

- **Draft 1**: first full version (head-on opening, top-down pit stop, labelled engine shots from the commander's notes).
- **Draft 2** (owner: "the camera bounces around too much ... value that edit feeling over jitteriness"): no more
  shake on every beat and no camera kicks; only a small clean zoom on the beat and a short jolt on the two biggest hits.
  The glitch no longer knocks strips of the picture sideways, the speed lines change 10 times a second instead of
  every frame, and the two fly-bys are slower with a lighter smear so the car is easy to see. Cuts, punch-ins, speed
  ramps, slow motion and the two impact frames are unchanged.
- **Draft 3** (owner: "it needs more excitement"), still without shake: every cut lands with a quick smooth zoom-in,
  bigger clean zoom hits on the beat, speed lines through the fast parts, four more slam-in words (BOOST, FLAT OUT,
  BRAKE!, GO GO GO), slow-fast speed ramps on both fly-bys, and a rush of air on every cut in the sound.
- **Draft 4** (owner: "when it exits the pit stop it goes through the people"): on the green light the front jack
  man pulls his jack out to the left, everyone beside the car steps back and lets go, and the car drives straight
  out before moving over to the fast lane. Checked in numbers (at least 0.75 m from the car's side to any crew
  member's middle while it moves) and frame by frame.
- **Sound level** (owner: the effects were drowning out the song in Instagram): the effects-only copy is now about
  8 dB quieter (about -21 LUFS, peak -10 dBFS), so the song sits on top. Change it with `SFX_PEAK` in `tools/music.js`.
