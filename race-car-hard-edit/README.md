# Machines at Full Power #2: the race car (a "hard edit")

A vertical (1080x1920) pixel-art hard edit, about 26 seconds, about a made-up open-wheel race car:
the launch, the engine, the gear shifts, downforce, braking and a pit stop. Same look and the same
code layout as `../f22-hard-edit/` (shots as small functions, the car stays still and the world
slides past, tempo is one setting). It is timed to the song the owner picked in Instagram
(**"addiction (Slowed)"**, LONOWN and Asenssia, about 174.8 beats a minute). The song is **not**
in this folder and never will be: the video is delivered without it and the song is added in the app.

**Status: checkpoint 1, model sheets.** The timing, words on screen and sound come next.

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

## Model sheets

```bash
npm install --no-save three@0.170 @fontsource/press-start-2p
```

```bash
node tools/render.js sheets
```

The pictures land in `out/sheets/`. The views are listed in `src/sheets.js`.

## Where things are

| File | What is in it |
| --- | --- |
| `src/car.js` | The car, its wheels and brakes, the steering wheel, the engine, turbo, battery and gearbox. |
| `src/people.js` | The driver and the crew (with the arm `reach` solver), wheel guns, jacks, spare wheels. |
| `src/pit.js` | Where each of the 20 crew stands and what they do at every moment of the stop. |
| `src/track.js` | The circuit: barriers, grandstand, pit wall, garages, start lights. |
| `src/materials.js` | Colours, the pixel-art shader, the sky and the painted circuit floor. |
| `src/scene.js` | Poses everything from a "state" (see `src/sheets.js` for examples). |

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).
