# Machines at Full Power #3: the SLS launch (hard edit)

The series' first video made with **Blender and a realistic look** (earlier ones were pixel art in three.js).
The rocket is NASA's **SLS** (the orange Artemis Moon rocket). It began as a Saturn V video
(this folder used to be `saturn-v-hard-edit/`); the notes from that first cloud build are kept at the bottom.

Status: **checkpoint 1 is approved (Cycles, fast settings). Checkpoint 2, the launch test, is
rendered (110 frames, Cycles fast) and waiting for the person's OK.**
The scene is built and rendered locally on an NVIDIA graphics card; nothing is rendered in the cloud.

## What the person wants
- A pure cinematic launch edit, about 25 s, in a tall 1080x1920 frame at 30 fps, that loops.
- **No labels, no callouts, no descriptions.** The only text is a small "MACHINES AT FULL POWER #3"
  series tag in the first second. Keep it out of the right 12% and the bottom 18% of the frame
  (Instagram's buttons and caption sit there).
- Smooth camera, **no camera shake**. At most 3 full-screen flashes in any second.
- **No NASA logos** (insignia/"meatball", "worm", seal) anywhere in the video or caption. A US flag is fine.
- Fire and smoke are **simulated in Blender** so they billow and move for real, within 8 GB of graphics memory.
- **The whole 25 s must render in one night at most** (750 frames, so well under a minute a frame).
- Renders go to a folder outside the repo. Models are never copied into the repo or committed.
  Nothing about the person's PC goes in the repo.

### Shot plan (~25 s)
| Time | Shot |
| --- | --- |
| 0–1 s | RS-25 engine close-up igniting, already moving at frame 0. Small series tag. |
| 1–6 s | All engines and both boosters lighting, smoke exploding out from the pad, slow motion |
| 6–14 s | Liftoff: low angles, fly-bys, speed ramps on the beat |
| 14–20 s | Climbing through clouds, sky darkening |
| 20–25 s | The two side boosters separating and falling away in space, then cut back to ignition so it loops |

**Onboard cameras** (asked for the full edit): mix the outside cameras with cameras "strapped to the
rocket", like real launch footage. They ride with the rocket; a slight vibration is fine there, but
no random shake.
- (a) Looking down the side of the core stage as the tower and pad fall away after liftoff.
- (b) Looking back along a booster at its flame as the ground shrinks and the coast appears.
- (c) Booster separation seen from onboard, the boosters tumbling away with Earth's curve behind.

Cuts follow **one BPM constant** (stand-in about 150 BPM; the person is choosing an Instagram song,
which never goes in the repo). Sound effects only (rumble, ignition, whooshes), at about -21 LUFS.

### Checkpoints (wait for the person's OK at each)
1. One full-size still: the SLS on the pad at sunset with engines igniting. **Approved** in its
   second version, with the Cycles fast look.
2. A launch test: 3 to 5 s of ignition and liftoff in motion. **Second version rendered, waiting for
   OK.** The liftoff frames were liked. Fixes asked for and made: a darker engine close-up so the
   bells and plumes stay visible, fire light that builds gradually, a background that is no longer
   empty, and a check of the smoke for shimmer (see "Render speed"). Asked for with it, and done: big smoke clouds to both sides, white-hot booster
   flames, see-through blue RS-25 plumes with shock diamonds, subtle foam weathering, a small US
   flag, and close-up detail on the rocket (close-up stills of its middle and top were shown first).
3. The full edit on the beat grid, then polish from feedback. Engines per shot, as the person
   decided: **Cycles fast** for shots with smoke or fire close up; **try EEVEE** where smoke barely
   shows (high in the clouds, space, booster separation) and show them a side-by-side of one such
   shot. Adaptive sampling and denoising everywhere. Keep the floodlights on the rocket.
4. On approval: the caption (with the model credits below), a pinned comment, the copy to
   `instagram-ready/`, and a "Learned on…" section in `../EXPLAINER-VIDEOS.md`.

## Models and credits
Both are CC BY 4.0, so **both credit lines go in the caption**. The files stay on the render PC,
outside the repo. Details and backups are in `../MODEL-LIBRARY.md`.

| Model | Used for | Credit line |
| --- | --- | --- |
| [NASA SLS Rocket Block 1](https://sketchfab.com/3d-models/nasa-sls-rocket-block-1-81bb895c07d04e788eb001abd4890c46) by SunnyChen753/SW fan | The whole rocket | Rocket model: "NASA SLS Rocket Block 1" by sunnychen753 (CC BY 4.0) |
| [RS-25 engine](https://sketchfab.com/3d-models/rs-25-engine-127278d0e3444c5c8f2f7adf9a6ffe1a) by KUBAHA | The four core-stage engines | Engine model: "RS-25 engine" by KUBAHA (CC BY 4.0) |

What the script changes on them (CC BY asks that changes are stated):
- **SLS**: it arrives plain grey with a display stand. The stand is removed, the model is split into
  core stage, upper part and two boosters, and each gets a material made in code: orange foam
  (blotchy, streaked, sprayed in bands, rough) on the core stage and the cone above it, white paint
  on the boosters, white on the upper stage, Orion and the escape tower, dark metal on the booster
  nozzles and under the engine section. Its four plain engine cones are replaced by the RS-25 model.
  The model has no logos or lettering, and none are added except a small US flag on the core.
  Surface detail is painted on as bump and shade maps, and a few small parts are added (see
  "Rocket detail" below). The model's own shape is not changed.
- **RS-25**: its black-and-red colours are replaced. The bell is dull, slightly burnt silvery-bronze
  with a fine vertical tube pattern; the pipes and machinery above it are dark grey.

The launch pad, tower, lightning towers, ground, sky, clouds, fire and smoke are all made in code.
The optional launch-site model from the library is not used.

## Files
- `blender/scene.py`: builds the whole scene in code and renders stills or the launch test, in Cycles
  or EEVEE. It covers the rocket and its base materials, the mobile launcher with its tower, stairs,
  pipes, swinging arms, service masts and floodlights, the flame trench and deflector, lightning
  towers, the slabbed concrete pad and crawlerway, the sunset sky with two cloud layers, the fire and
  smoke simulation, the engine jets, the fire lights, a lens glow, the cameras and the render settings.
- `blender/rocket_detail.py`: the rocket's close-up detail (used by `scene.py`).
- `blender/environment.py`: the land round the pad (used by `scene.py`).
- `tools/encode.py`: joins rendered frames into an MP4 with Blender's own encoder.
- `tools/fetch_model.py`, `tools/fetch_model.sh`, `stills/cpu-test-dusk-ignition.png`: left over from the
  Saturn V version. They are **not used** by the SLS scene.

## Render on your own PC (Windows)
1. Install **Blender** (5.2 LTS was used; 4.2 or newer should work) and **Git for Windows**.
2. Get the project and switch to this branch (first time only):
   ```
   git clone https://github.com/noah-and-lars/projects.git
   cd projects
   git checkout claude/modest-wright-xuvmkd
   ```
3. Download the two models from the links above (glTF format) and unzip each into its own folder
   inside one models folder **outside the repo**, named `nasa_sls_rocket_block_1` and `rs-25_engine`.
4. Let PowerShell find Blender (each new window; change the version if yours differs):
   ```
   $env:Path += ";C:\Program Files\Blender Foundation\Blender 5.2"
   ```
5. From this folder, simulate the fire and smoke once, then render the still. `MODELS`, `CACHE` and
   `OUT` are your own folders outside the repo:
   ```
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE --bake --simres 256 --noise 2 --simframes 70 --frame 66 --still OUT\still.png
   ```
   Later renders of the same simulation leave out `--bake` (it only needs redoing when the
   simulation itself changes). The same frame in EEVEE, timed twice:
   ```
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE --frame 66 --still OUT\still.png
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE --frame 66 --engine EEVEE --samples 64 --repeat 2 --still OUT\still-eevee.png
   ```
   The log line `DEVICE OPTIX` (or `CUDA`) confirms that the graphics card was used, and each
   `RENDER_SECONDS` line gives the time for one pass.
6. The launch test (110 frames): bake its own simulation, render the frames, join them into a video.
   Start Blender from a folder outside the repo for the bake, because the simulation writes a
   25 MB helper file (`waveletNoiseTile.bin`) into the folder it is started from.
   ```
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE2 --bake --simres 256 --noise 2 --simframes 110
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE2 --simframes 110 --anim 1,110 --samples 32 --vbounces 3 --frames OUT\launch
   blender -b -P tools\encode.py -- OUT\launch OUT\launch-test.mp4 30
   ```
   The frame render skips frames that already exist, so an interrupted run can simply be started
   again. Add `--frame 60 --still OUT\check.png` in place of `--frames` to look at one frame of it.

**The graphics card is shared with another project.** Before any render (`--still` or `--frames`)
the script checks the card's load and whether another Blender is open, and refuses to start if
so (it prints `RENDER not started: ...` and exits with code 3). It is the same check as in
`../car-cinematic/blender/shoot.py`. `--force` overrides it. Baking the simulation and joining
frames into a video use the processor only and are not checked.

Options (all optional except `--models`):

| Option | What it does |
| --- | --- |
| `--models DIR` | Folder holding the two model folders. Or set the `ROCKET_MODELS` environment variable. |
| `--cache DIR` | Folder for the simulation files (several hundred MB). Or set `SLS_CACHE`. |
| `--bake` | Runs the fire and smoke simulation into the cache folder. |
| `--simres 256` | Simulation detail: voxels along the 192 m long side of the simulated box. |
| `--noise 2` | Adds wavelet detail that many times finer than the simulation grid (0 = off). |
| `--simframes 70` | How many frames to simulate (30 = 1 second). |
| `--frame 66` | Which frame a still shows. |
| `--still FILE` | Renders one frame to FILE. |
| `--engine CYCLES` | `CYCLES` (path traced) or `EEVEE` (rasterised, far faster). |
| `--res 0.5` | Scales the 1080x1920 frame (0.5 = half size, for quick tests). |
| `--samples 96` | Samples, for either engine. Cycles always denoises. |
| `--vbounces 6` | Cycles only: light bounces inside the smoke. Fewer is faster but darker and greyer. |
| `--repeat 2` | Renders the frame again and times each pass. The first pass includes start-up work (loading, and in EEVEE compiling shaders), so the last pass is the fairer time per frame. |
| `--device GPU` | Cycles: graphics card (OptiX first, then CUDA); `CPU` forces the processor. |
| `--nosim` | No smoke at all: a quick look at the rocket, pad and light. |
| `--nofire` | No engine jets or fire lights either: for checking models and paint. |
| `--camloc x,y,z` `--camaim x,y,z` `--lens 56` | Another camera position, target and lens (mm). |
| `--exposure 0` | Brightens or darkens the picture (in stops). |
| `--anim 1,110` | Animates the launch test over these frames: ignition, liftoff, arms, cameras. |
| `--frames DIR` | With `--anim`: renders every frame into DIR. Frames already there are skipped. |
| `--adaptive 0.02` | Cycles noise threshold for adaptive sampling. Higher is faster and grainier. |
| `--set a:1,b:2` | Sets any other Cycles setting by name. |
| `--only 22,40` | With `--frames`: renders just these frames of the animation, to redo a few. |
| `--force` | Renders even if the graphics card is busy or another Blender is open. |
| `--blend FILE` | Saves the built scene, to open and look around in Blender. |

## How the scene works
- **Units and layout**: metres, z up. The rocket stands on the origin with its boosters along x. The
  launcher deck is 14.3 m up, with the tower behind the rocket (+y). The camera for the pad shot is
  low and far away with a long lens, like real launch footage.
- **Light**: the sun is 1.5° up, behind the camera and to its left, deep orange, so the smoke on
  both sides of the pad is lit (with the sun square on the left the right-hand cloud went dark). The sky is Blender's physical sky
  plus a band of orange and red along the horizon, strongest toward the sun, and two flat cloud
  sheets that only the camera sees. Two floodlights on poles light the rocket, as on a real pad at
  dusk; the lamp boxes and red beacons are small glowing shapes. AgX view, "Medium High Contrast".
- **Fire and smoke**: a Mantaflow gas simulation in a 192 x 112 x 56 m box round the pad. Three
  sources pour fire and smoke straight down (two boosters, one for the four core engines), through the
  hole in the deck onto a wedge-shaped deflector. Walls under the launcher make a flame trench, so
  the exhaust can only leave at the two ends and bursts out sideways. At each trench exit one more
  source adds burning exhaust on the near half and another adds steam on the far half; a last one
  sends steam out under the back of the launcher. Without these the fine simulation gave small
  clouds and hid its fire inside the trench. The boosters light 18 frames after the core. A slow
  burning rate gives long flames. `--noise 2` adds wavelet detail at twice the grid's fineness; that
  is how the visible smoke gets 0.38 m detail from a 0.75 m grid.
  The simulation runs on the processor; only the rendering uses the graphics card.
- **Smoke look**: thin smoke fades out and anything thicker turns solid, which gives firm billows.
  It is pale where thin and grey-brown where thick, so the low sun gives orange tops and dark shadows.
- **Fire look**: the simulated flame glows by blackbody temperature, from deep orange at 1250 K
  where it is nearly burnt out to white-hot at 3300 K where it burns hardest, and the smoke is thinned
  where it burns so the fire shows. `FIRE_GLOW` sets the brightness; high values blow out to white.
- **Bright jets**: the simulation is too coarse for the jets at the nozzles, so each nozzle also has a
  glowing cone made in code, parented to the rocket: white-hot at the nozzle, cooler along its length
  and toward its edge. Point lights stand in for the fire's light on the rocket, tower and pad.
- **A cheat above the deck**: real jets drag air down through the deck hole. The simulation lets
  smoke and fire well up there instead and hide the engines, so both are faded out in a box above
  the deck (in the smoke material). An outflow object there made the solver diverge.
- **Baked smoke is loaded as a plain volume**, one `.vdb` file per frame from the cache folder.
  Blender empties a simulation's cache folder whenever a new simulation object is set up on it, so
  the script only creates the simulation when `--bake` is given.

## Rocket detail (`rocket_detail.py`)
The model is plain up close, so detail is added without changing its shape, mostly as paint.
- **Detail maps**: for each part an image is made with numpy (no image files) and wrapped round the
  part's axis: red is height (bumps), green is shade (grime, seams), blue a second colour.
  - Core stage and the cone above it: lumpy foam, spray bands, raised closeout strips where the tank
    sections join, a few sanded repair patches, faint dark streaks.
  - Boosters: bolt rows either side of each joint ring (the rings are found by measuring the model),
    thin factory seams, grime round the joints, seams on the nose cone, soot low on the aft skirt.
  - Upper part: ring seams with bolt rows, three panel seams round the service module and four on
    the fairing over the capsule, small hatches, a dark window, rings and ports up the escape tower.
- **Added parts**: a cable raceway and two pressure lines down the core, 28 ribs and three rings on
  each booster's aft skirt, clamps on the booster tunnel, eight small separation motors per booster,
  five adapter rings, the escape tower's four abort-motor nozzles and four jettison-motor nozzles,
  and a small US flag (drawn in code, 50 stars) on the side of the core the pad camera sees.
- The model's own LOX feedline, attach struts, intertank ribs and booster joint rings are kept.
- The booster axis is measured from the model: 6.81 m from the core's axis, 2.0 m radius.

## The launch test (`--anim 1,110`)
3.7 s at 30 fps, real time, in two shots with a hard cut.
- **Frames 1-17, engine close-up** from the corner of the deck, pushing steadily in (it is already
  moving on frame 1). It is exposed one stop darker than the wide shot (`CLOSE_EXPOSURE`), or the
  floodlit deck and the plumes wash out to white. The four RS-25s light a tenth of a second apart: see-through blue plumes with
  shock diamonds, the bright discs strung along each plume's axis.
- **Frames 18-110, the wide pad shot.** The cut is on the frame the boosters light, so their first
  flash is never seen in the close-up. The boosters light with white-hot flames, the
  rocket leaves on frame 20 and climbs at 5.5 m/s2 (about 25 m by the end), the six arms swing
  clear, and the camera tilts up after the rocket and eases 14 m closer. No shake.
- The wide shot is wider than the checkpoint 1 still (56 mm, camera further round to the south) so
  the clouds from both trench exits fit in the frame.
- **Jets**: each nozzle has a glowing cone with no smoke in it, parented to the rocket, with an
  "Ignite" value and a "Flicker" value that are animated. The simulation's sources stay on the pad.
- **Hydrogen fire**: the simulation gives the core engines ordinary orange fire. Until the boosters
  light, the smoke material's "FireLevel" shows it only faintly, because hydrogen burns almost clear.
- **Gradual light**: the fire lights ramp up over 12 frames, and the trench fire's brightness stays
  low until its sources switch on (frame 22) and then builds over 18 frames. In the first version
  the trench fire came on within one frame, a visible jump in the scene's brightness. **The
  rendered second version still has a smaller pop at frame 22**: frames 22 to 40 need re-rendering
  with the current script (`--only 22,40`), which was refused because the card was in use.

## The land (`environment.py`)
- One map made with numpy says where there is water, sand and thick scrub. The ground material reads
  it, and the same map places 30,000 low trees and bushes, so none stand in water.
- The sea is about 950 m east of the pad behind a sandy shore; lagoons lie further out.
- A few plain buildings with some lit windows, two propellant spheres and a water tower are placed
  by direction and distance from the pad camera, so they sit where its wide shot sees them.
- **Haze**: every far material fades into a pink-brown haze with distance from the camera
  (`HAZE_DIST`, `HAZE_LEVEL`). It costs nothing to render, unlike real fog.
- From the low pad camera the far ground is seen nearly edge-on: what shows is the buildings, tanks,
  a thin tree line and the haze. The coast and lagoons only show from higher cameras.

## Render speed
- **Ray-marched volumes** (`volume_biased` on, `volume_step_rate` 2.5) are now the default. Cycles'
  newer null-scattering method gave the same picture on this smoke about ten times slower once
  smoke filled the frame. This was the biggest single saving.
- Then samples (32 with denoising), light bounces inside the smoke (`--vbounces 3`), and adaptive
  sampling (`--adaptive`). Persistent data is on, so little is rebuilt between frames.
- **Smoke shimmer was measured, not guessed.** Three frames from the smokiest part were rendered
  again at 256 samples and the frame-to-frame change compared: the 32-sample frames change only
  about 5% more than the 256-sample ones, so what moves is the smoke itself, not render noise, and
  more samples would not help. Cycles has no separate sample count for volumes; adaptive sampling
  is what puts extra samples where noise remains. The one shimmer source found was in the smoke
  material: a noise that stands still while the smoke moves through it. It is now much weaker.

## Cycles or EEVEE
The same scene renders in both; the stills for checkpoint 1 were made in both to compare.
- **Cycles** traces the light properly: the fire lights the smoke from inside, the smoke shadows
  itself in layers, and the sun's colour bleeds through the thin edges. It is slow in thick smoke.
  Samples and `--vbounces` are the two settings that trade quality for time.
- **EEVEE** is many times faster. Its smoke is flatter: the fire does not light the smoke, the
  self-shadowing is coarser, and the smoke is worked out on a grid in front of the camera
  (`volumetric_*` settings in `setup_eevee`), which softens fine billows far from the camera.
  Its first frame is slow because the shaders compile; later frames are quick.
- Two traps, fixed: EEVEE does not let the ground block light from the lower half of the sky, so the
  horizon band is switched off below the horizon (without that, everything turned red). And its one
  shadow buffer overflowed at full size with every fire light casting shadows, so in EEVEE only the
  sun and the floodlights cast them.
- EEVEE used far more graphics memory than Cycles on this scene, close to 8 GB. Watch that if the
  scene grows.

Render times depend on the PC and are not kept here; measure with `--repeat 2`.

## What still looks plain (after the launch test)
1. The launcher and tower are still boxes and beams: the detail is repeated shapes, with no cables,
   hoses, signs or weathering, and the booster support posts are plain pillars.
2. The land is simple: blob trees, box buildings, no roads beyond the crawlerway, and the concrete
   apron is a hard-edged square.
3. The rocket's only marking is the flag: no black-and-white check marks on the boosters. Its
   painted detail is about 1.5 cm per pixel, fine from 40 m but soft in an extreme close-up.
4. All smoke is one material. Real booster smoke is browner than the white steam, and the hydrogen
   engines' own flames are nearly see-through blue; here all fire is orange to white.
5. The fire is a glowing mass more than separate flame tongues, with lumps about 0.4 m across at best, fine from 250 m but too soft for close-ups.
   The engine close-up (0-1 s) needs its own small, fine simulation.
6. The simulation box ends 96 m to each side, so smoke must not be shown reaching that far.
7. The clouds are flat sheets, fine from the ground only. The climb shot needs real cloud volumes.
8. The simulation's sources stay on the pad as the rocket climbs, and smoke and fire are faded out
   above the deck, so the flames do not splash on the deck. Good for the first 25 m only.
9. The RS-25 plumes are only seen in the 2.6 m gap above the deck; next to the lit boosters they vanish.
10. Not made yet: the climb, the clouds, booster separation, the series tag and the sound.

## Notes from the first cloud build (Saturn V, Blender 4.2 on 4 CPU cores)
- A long lens from far away looks like real launch footage; a wide lens close in made the rocket look
  small and the base blew out.
- Fire lights above about 3e5 W washed the whole tower and ground out.
- Bright fire turns white under AgX; lower blackbody temperatures keep it orange.
- CPU rendering took 14–21 s for a 432x768 frame at 32 samples, too slow to iterate on, which is why
  the work moved to a graphics card.
- Procedural noise blobs for fire and smoke looked like soft lumps up close; a real simulation was needed.
