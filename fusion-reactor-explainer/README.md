# A star in a bottle (fusion reactor explainer)

A 54-second, vertical (1080x1920), pixel-art explainer video about **how a fusion reactor
works**. It is drawn entirely by code: there is no video editor and no drawing program
involved. The reactor, the hall and everything in it are made up and generic; it is not
a copy of any real machine.

The machine is a "tokamak": a doughnut-shaped reactor that holds a ring of very hot gas
(plasma) with magnets. It is built in 18 slices so the front ones can fly off and show
the inside. The video keeps to power reactors: how the machine works and why people want it.

## The story

| Time | What you see |
| --- | --- |
| 0:00 | The machine opened up, plasma burning. Title: A STAR IN A BOTTLE. |
| 0:03 | The whole machine, shut ("the bottle"), then the front slices burst off. |
| 0:06 | **1 What is the fuel?** Two heavy kinds of hydrogen. Slow motion: two nuclei meet and push each other away. Too slow! |
| 0:14 | **2 How hot?** Three heaters: the centre magnet's current, a beam gun, microwave tubes. 150 million degrees. Slow motion: this time they fuse. |
| 0:24 | **3 What holds it?** D-shaped magnets, ring magnets, the centre magnet. The plasma never touches the wall. The cold plant. Coldest next to hottest. |
| 0:34 | **4 Where does the energy go?** Slow motion: neutrons fly into the wall and heat it. Then boiler, turbine, generator, pylon. |
| 0:43 | **5 Is it real yet?** Fusion: yes. Power to the grid: not yet. Why people keep trying. |
| 0:51 | The whole chain from above, then back to the first shot. The end joins the start, so it loops. |

The top bar shows the speed (real speed or slow motion) and the plasma temperature in
millions of degrees C. The power line at the front is drawn see-through, as a plan, except
while chapter 4 shows what it would do.

## The facts (typical figures, rounded and kept simple)

Checked in December 2026 against public pages from the ITER Organization, the IAEA,
EUROfusion and the World Nuclear Association. Real machines differ; these are ordinary
ball-park figures.

- **Fuel**: deuterium and tritium, two heavy kinds of hydrogen. Deuterium comes from
  seawater (about 33 grams in every cubic metre). Tritium is rare and would have to be
  made inside the reactor from lithium, which has not yet been proven at full scale. That
  is why the video says "fuel: water + lithium" and never "unlimited fuel".
- **Heat**: about 150 million degrees C, roughly ten times hotter than the centre of the
  Sun (about 15 million). The heaters shown are the three real kinds: an electric current
  driven through the plasma, beams of fast atoms, and radio waves or microwaves.
- **Fusion**: a deuterium and a tritium nucleus make one helium nucleus and one neutron.
  Both nuclei carry a positive charge, so they push each other apart unless they are
  moving very fast. The neutron carries about 80% of the energy.
- **Magnets**: 18 D-shaped coils make the main cage, six ring coils shape the plasma, and
  the centre stack drives the current that adds a twist. They are superconducting and are
  cooled with liquid helium to about -269 degrees C (4 degrees above absolute zero).
- **Energy**: neutrons have no charge, so the magnets cannot hold them. They fly into the
  wall ("blanket") and heat it. In a power plant that heat would boil water, spin a
  turbine and drive a generator.
- **Where things stand**: test reactors have made fusion happen and have reached these
  temperatures. No magnet-type reactor has yet given out more fusion energy than was put in
  to heat it (the best is roughly two thirds). One laser experiment, a different kind of
  machine, has got more energy out of its fuel than its lasers delivered to it, but far
  less than the lasers drew from the wall. **No fusion machine has ever put electricity on
  the grid.** First power plants are planned for the 2030s; such dates have slipped before.
- **Why people keep trying**: the reaction itself makes no carbon dioxide; it cannot run
  away, because if conditions are lost the plasma cools in seconds and fusion stops; and
  it leaves no long-lived high-level waste like used fission fuel. To be fair: the inner
  parts do become radioactive for decades, and tritium is a radioactive gas that must be
  contained. The video does not say "no waste" or "completely safe".

## Set-up on a Mac (one time)

1. Install **Node.js** (version 20 or newer) from <https://nodejs.org> (pick the "LTS" download and run it).
2. Install **ffmpeg**. If you have Homebrew:

   ```bash
   brew install ffmpeg
   ```

3. Open the Terminal app, go into this folder, and install the project's parts:

   ```bash
   cd fusion-reactor-explainer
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

That makes the music (`out/music.wav`) and then the video (`out/final.mp4`). It takes about four minutes.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run stills` | Saves a still picture of every shot to `out/stills/` (quick check) |
| `npm run preview` | Half-size silent video, `out/preview.mp4` (faster) |
| `npm run music` | Only the soundtrack |
| `npm run video` | Only the video (uses the soundtrack if it exists) |
| `npm run serve` | Plays it live in your browser at <http://localhost:8080> |
| `npm run instagram` | Copies the finished video and a cover picture into `../instagram-ready/` |

To grab any single moment: `node tools/render.js at 22.5` (the number is the time in seconds).
To see where a label's anchor lands on screen: `node tools/render.js anchors 22.5`.

## Where things are

| File | What is in it |
| --- | --- |
| `src/timeline.js` | **Start here.** All the timing and every word on screen. Picture and music both read it. |
| `src/geo.js` | Building blocks: the D shape, sweeping a shape round a ring, boxes, pipes, tanks. |
| `src/models.js` | The reactor (in 18 slices) and the close-up nuclei. |
| `src/plant.js` | The hall and everything round the reactor: heaters, cold plant, fuel store, gantry, crane, the power line. |
| `src/scene.js` | The "director": camera moves (`KEYS`), opening the machine, lights, pipes, turbine. |
| `src/materials.js` | Colours and the pixel-art shading; the plasma and the concrete floor. |
| `src/pixelpass.js` | Outlines and the glow. |
| `src/hud.js` | Everything drawn on top: top bar, title, banners, labels, fact boxes, stamps, tick lists, tracker. |
| `tools/music.js` | The soundtrack, made from maths (no samples). `PLAN` says what each bar plays. |
| `tools/render.js` | Draws every frame in a hidden browser and hands them to ffmpeg. |

### Easy things to change

- **Words on screen**: edit the text in `src/timeline.js` (`TITLE`, `BANNERS`, `LABELS`, `FACTS`, `POPS`, `LISTS`).
- **Less shake and flash**: lower the second number of each pair in `HITS` in `src/timeline.js`.
- **Colours**: `PAL` at the top of `src/materials.js`, and `C` at the top of `src/hud.js`.
- **Camera moves**: the `KEYS` list at the top of `src/scene.js`.

## Credits

- Font: "Press Start 2P" by CodeMan38, SIL Open Font License (see `assets/`).
- 3D library: three.js (MIT licence).
