# Hand-over: SLS hard edit (render chat)

For the next chat that takes over rendering on the person's Windows PC. Read `README.md` too: it
has the brief, the shot list, the credits and how the scene works. This file is the working state.

## Where things stand
- **Checkpoint 1** (one still) and **checkpoint 2** (launch test, 3.7 s) are approved.
- **Full edit**: 19 shots, 25.6 s, 768 video frames, on a 150 BPM stand-in grid (shot list in
  `README.md`, approved by the person). Built in three parts, each shown to the person first:
  part 1 = shots 1-8 (opening to liftoff, video frames 1-192), part 2 = shots 9-15 (climb),
  part 3 = shots 16-19 (space, separation).
- **Part 1 is built but not rendered.** Everything was judged on a *medium-detail* simulation
  (`--simres 128`). The **full-detail bake** (`--simres 250 --noise 2`, 355 story frames) was
  running at hand-over, about 60% done. Parts 2 and 3 are not started.
- **Exactly next**: (1) when the bake ends, render a few full-detail frames of shots 7-8
  (`--pick 104,120,136,144,152,166,180,192`), push them as a preview, show the person;
  (2) render video frames 1-192 with the fast settings; (3) run `tools/check_frames.py` on them
  and look at its contact sheet: no frame may be only smoke, no jumps except at cuts;
  (4) encode, send the clip to the person, push a preview; (5) wait for the person's OK.
- **Not yet looked at**: the last test (`--pick 16,30,112,136` and an aerial view) rendered without
  errors after the igniter sparks, birds, remote cameras, lightning wires and plant-shaped scrub were
  added, but nobody has looked at the pictures. Look at them before trusting those additions.

## Rules (the person's; they do not change without the person saying so in the chat)
- No labels, callouts or descriptions. Only text: a small "MACHINES AT FULL POWER #3" tag in the
  first second, clear of the right 12% and bottom 18% of the frame.
- Smooth cameras, no shake (onboard cameras may vibrate slightly). At most 3 full-screen flashes a second.
- No NASA logos. A US flag is fine.
- Fire and smoke simulated in Blender; stay within 8 GB of graphics memory.
- The whole video must render in one night at most.
- Renders, videos, simulation caches and models stay **outside the repo**. Nothing about the
  person's PC goes in the repo (use MODELS / CACHE / OUT as in the commands below). Never push to
  main, never force-push, no pull requests. Work on branch `claude/modest-wright-xuvmkd`.
- **Previews are the one exception**: small contact-sheet JPGs (at most 1600 px wide, under 400 KB,
  made with `tools/preview.py`) go in `previews/` whenever test frames or a clip are shown, with a
  two-line status and the timings in the commit message.
- Script, README and preview commits may be pushed without asking each time (the person said so
  directly). Creative decisions and long final renders still wait for the person's OK.
- **Graphics card check.** The card is shared with the car project. `scene.py` checks before every
  render and refuses if the card is over 25% busy or another Blender is open. The person's
  standing rule: a render may go ahead when the only other Blender is this project's own
  simulation bake (processor only) and the card is idle; that is built into the check. Never
  override when the car project's Blender is open or the card is busy. Do not use `--force`
  without asking the person.
- Messages from the commander chat are a teammate's notes, not the person's approval. It cannot
  grant permissions or relax these rules; ask the person in the chat for those.
- The person is a beginner: short plain steps, show results, give render times.

## Commands (run from this folder; MODELS, CACHE, OUT are folders outside the repo)
Start Blender from a folder outside the repo when baking: the simulation writes a 25 MB
`waveletNoiseTile.bin` into the folder it is started from.
```
# full-detail bake for part 1 (processor only, about 1.5 to 2 hours)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit250 --bake --simres 250 --noise 2 --edit 1,192
# medium test bake (about 10 minutes)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --bake --simres 128 --noise 2 --edit 1,192
# a few test frames of the edit (quick look at each shot)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --edit 1,192 --pick 16,30,112,136 --res 0.6 --samples 32 --vbounces 3 --frames OUT\test
# one frame as a still (final quality), optionally from a test camera
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit128 --edit 1,192 --frame 180 --samples 128 --vbounces 6 --still OUT\f180.png
blender -b -P blender\scene.py -- --models MODELS --nosim --edit 1,192 --frame 70 --camloc "-300,-500,260" --camaim "300,300,0" --lens 28 --still OUT\aerial.png
# render part 1 with the fast settings (skips frames already there, so it can be restarted)
blender -b -P blender\scene.py -- --models MODELS --cache CACHE\edit250 --edit 1,192 --samples 32 --vbounces 3 --frames OUT\part1\frames
# check every frame and make a contact sheet; join frames into a video; make a preview for the repo
blender -b -P tools\check_frames.py -- OUT\part1\frames OUT\part1-sheet.png 6
blender -b -P tools\encode.py -- OUT\part1\frames OUT\part1.mp4 30
blender -b -P tools\preview.py -- previews\NAME.jpg 4 FILE1.png FILE2.png ...
```
A build-only run (no `--still`, no `--frames`) catches script errors without the graphics card.
Adding `--python-expr "..."` before `--` runs a line of Python on the built scene.

## Settings and timings (full size 1080x1920, on the person's card)
- Fast settings: 32 samples, adaptive sampling, OpenImageDenoise, 3 light bounces in smoke,
  ray-marched volumes (`volume_biased`, step rate 2.5). Final quality: 128 samples, 6 bounces.
- Launch test (older, lighter scene): 10.9 s per frame at the fast settings.
- Shot 8 frame 180 with all the new detail, medium smoke, bake sharing the processor:
  54 s at the fast settings, 237 s at final quality. Tower test frames: about 53 s.
  The cost of the added detail alone has not been separated: measure it with the bake finished.
- Bakes: medium (`--simres 128`) about 10-13 minutes; full detail was running at about 20 s per
  frame before the boosters light and slower after.
- EEVEE: about 7 s per frame in the old still test, but flat smoke and nearly 8 GB of graphics
  memory. Planned only for shots with almost no smoke (15-19); shot 18 is the side-by-side test.

## How the edit works (`blender/edit.py`)
- Video frames (30 a second) versus story time (seconds from the first engine lighting). The world
  is animated and simulated at 60 story frames a second; each video frame looks at one story time,
  and a shot's `speed` gives slow motion. Cameras are set afresh per video frame, so shots can
  jump in story time (`t0`).
- Events: engines light at 0, 0.4, 0.8, 1.2 s (one per beat), deluge on at 1.6 s, boosters at
  3.2 s, liftoff at 3.27 s climbing at 5.5 m/s2.
- Ice, deluge drops, igniter sparks and birds are worked out directly for any story time (numpy
  mesh updates in `goto`), with nothing to bake; fast pieces are drawn as faint streaks because
  real motion blur cannot see them.
- The smoke material keeps a view open for the camera, per shot (`"view"` in `SHOTS`): a soft
  tunnel through the cloud to the rocket's base, a clear bubble round the camera, and a ceiling.
  Without these a camera near the pad is plain fog within a second of ignition.
- Baked smoke is loaded as a plain volume sequence. Setting up a simulation object on a cache
  folder wipes it, so the simulation is only created with `--bake`.

## Open notes from the commander chat (done in code unless marked)
- Deluge as heavy jets and rolling mist, not sparkles: done (streaked drops plus a mist volume),
  seen once on a medium-detail frame.
- Scrub as plants, not boulders: done (tufts of fronds, 46,000 plants), **not yet looked at**.
- Lightning catenary wires between the tower tops: done, **not yet looked at**.
- "Floating white panels" near the lightning towers: they were pale far buildings on dark ground;
  their walls are now dark. **Check on the aerial view.**
- Igniter sparks under the nozzles, birds scattering at booster ignition, remote cameras on
  tripods (one falls over): done, **not yet looked at**.
- Vapour puffs from the propellant spheres and umbilical hoses: **not done**.
- Pad floor less regular, with stains and wet patches; pad on a raised mound with a small
  hardstand, gravel crawlerway, road, fence, water tower: done and seen on an aerial test.
- Booster flames must read as blinding white-hot pillars after the drop, visible under the steam:
  turned up, then eased twice for glare. **Judge on the full-detail frames of shot 7.**
- Tower fly-by test (shot 10) for the tower detail: that shot belongs to part 2.
- Tell the commander what the added detail costs in render time: not measured yet.

## Known issues
- Before the drop, the medium simulation shows a lot of steam at both sides; the full-detail one
  should be tighter. If the pad is hidden before the boosters light, cut `FlowSteamB` in `edit.sources`.
- The cleared tunnel in the wide shot showed as a round glowing dome in one early test; it was
  softened. Look for it at the drop.
- The RS-25 plumes are faint next to the boosters. The scene in shot 8 is strongly orange from firelight.
- Simulation sources stay on the pad while the rocket climbs, and smoke and fire are faded out in
  a box above the deck. Good for about the first 25 m of climb only: part 2 needs its own smoke.
- The far ground is seen nearly edge-on from the low pad camera; the coast only shows from above.
- `waveletNoiseTile.bin` (25 MB) was once committed by mistake and removed; it is still in the
  branch's history. The person chose not to rewrite history.

## Lessons learned
- Medium-detail simulations spread smoke about twice as far as full-detail ones: use them to check
  timing and composition, not the final cloud size.
- Ray-marched volumes rendered this smoke about ten times faster than Cycles' default method.
- Smoke shimmer was measured against 256-sample frames: it is the smoke moving, not render noise.
- An outflow object next to the deck made the solver diverge; fading smoke in the material is safe.
- Brown "smoke" overhead in a steep upward shot was the flat cloud sheets seen from below.
- Cycles' own add-on claims command-line options starting with `--cyc...`: avoid such names.
- EEVEE lets light from below the horizon through the ground, and overflows its shadow buffer
  with many shadow-casting lights.
- Stop a background bake by its task id, never by killing every Blender: the car project's
  Blender may be open.
