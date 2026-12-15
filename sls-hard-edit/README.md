# Machines at Full Power #3: the SLS launch (hard edit)

The series' first video made with **Blender and a realistic look** (earlier ones were pixel art in three.js).
The rocket is NASA's **SLS** (the orange Artemis Moon rocket). It began as a Saturn V video
(this folder used to be `saturn-v-hard-edit/`); the notes from that first cloud build are kept at the bottom.

Status: **checkpoint 1 (one still), second version after the person's feedback, rendered in both
Cycles and EEVEE on their own PC. Waiting for their OK and their choice of render engine.**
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

Cuts follow **one BPM constant** (stand-in about 150 BPM; the person is choosing an Instagram song,
which never goes in the repo). Sound effects only (rumble, ignition, whooshes), at about -21 LUFS.

### Checkpoints (wait for the person's OK at each)
1. One full-size still: the SLS on the pad at sunset with engines igniting. **Second version rendered
   (Cycles and EEVEE), waiting for OK.** Feedback on the first version, all worked in: layered
   billowing smoke with dark shadows and sunlit tops, real flame shapes with no blowout to white,
   more pad and tower detail, textured concrete, a deeper sunset, and an EEVEE version for speed.
   (Simulation at `--simres 256 --noise 2`, 70 frames; the still is frame 66.)
2. A launch test: a few seconds of ignition and liftoff in motion.
3. The full edit on the beat grid, then polish from feedback.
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
  The model has no logos or lettering, and none are added.
- **RS-25**: its black-and-red colours are replaced. The bell is dull, slightly burnt silvery-bronze
  with a fine vertical tube pattern; the pipes and machinery above it are dark grey.

The launch pad, tower, lightning towers, ground, sky, clouds, fire and smoke are all made in code.
The optional launch-site model from the library is not used.

## Files
- `blender/scene.py`: builds the whole scene in code and renders stills, in Cycles or EEVEE. It covers
  the rocket and its materials, the mobile launcher with its tower, stairs, pipes, arms, service masts
  and floodlights, the flame trench and deflector, three lightning towers, the slabbed concrete pad
  and crawlerway, the sunset sky with two cloud layers, the fire and smoke simulation, the bright
  engine jets, the fire lights, a lens glow, the camera and the render settings.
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

Options (all optional except `--models`):

| Option | What it does |
| --- | --- |
| `--models DIR` | Folder holding the two model folders. Or set the `ROCKET_MODELS` environment variable. |
| `--cache DIR` | Folder for the simulation files (several hundred MB). Or set `SLS_CACHE`. |
| `--bake` | Runs the fire and smoke simulation into the cache folder. |
| `--simres 256` | Simulation detail: voxels along the 192 m long side of the simulated box. |
| `--noise 2` | Adds wavelet detail that many times finer than the simulation grid (0 = off). |
| `--simframes 70` | How many frames to simulate (30 = 1 second). |
| `--frame 66` | Which simulation frame the still shows. |
| `--still FILE` | Renders one frame to FILE. |
| `--engine CYCLES` | `CYCLES` (path traced) or `EEVEE` (rasterised, far faster). |
| `--res 0.5` | Scales the 1080x1920 frame (0.5 = half size, for quick tests). |
| `--samples 96` | Samples, for either engine. Cycles always denoises. |
| `--vbounces 6` | Cycles only: light bounces inside the smoke. Fewer is faster but darker and greyer. |
| `--repeat 2` | Renders the frame again and times each pass. The first pass includes start-up work (loading, and in EEVEE compiling shaders), so the last pass is the fairer time per frame. |
| `--device GPU` | Cycles: graphics card (OptiX first, then CUDA); `CPU` forces the processor. |
| `--nosim` | No smoke at all: a quick look at the rocket, pad and light. |
| `--nofire` | No engine jets or fire lights either: for checking models and paint. |
| `--camloc x,y,z` `--camaim x,y,z` `--lens 64` | Another camera position, target and lens (mm). |
| `--exposure 0` | Brightens or darkens the picture (in stops). |
| `--blend FILE` | Saves the built scene, to open and look around in Blender. |

## How the scene works
- **Units and layout**: metres, z up. The rocket stands on the origin with its boosters along x. The
  launcher deck is 14.3 m up, with the tower behind the rocket (+y). The camera for the pad shot is
  low and far away with a long lens, like real launch footage.
- **Light**: the sun is 1.5° up on the camera's left, deep orange. The sky is Blender's physical sky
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

## What still looks plain (after checkpoint 1, second version)
1. The launcher and tower are still boxes and beams: the detail is repeated shapes, with no cables,
   hoses, signs or weathering, and the booster support posts are plain pillars.
2. Beyond the concrete there is only flat scrub: no roads, fences, buildings or trees.
3. The rocket has no markings at all: no flag, no black-and-white check marks on the boosters.
4. All smoke is one material. Real booster smoke is browner than the white steam, and the hydrogen
   engines' own flames are nearly see-through blue; here all fire is orange to white.
5. The fire is a glowing mass more than separate flame tongues, with lumps about 0.4 m across at best, fine from 250 m but too soft for close-ups.
   The engine close-up (0-1 s) needs its own small, fine simulation.
6. The simulation box ends 96 m to each side, so smoke must not be shown reaching that far.
7. The clouds are flat sheets, fine from the ground only. The climb shot needs real cloud volumes.
8. Nothing moves yet: no liftoff, arm swing, camera moves, separation, series tag or sound.

## Notes from the first cloud build (Saturn V, Blender 4.2 on 4 CPU cores)
- A long lens from far away looks like real launch footage; a wide lens close in made the rocket look
  small and the base blew out.
- Fire lights above about 3e5 W washed the whole tower and ground out.
- Bright fire turns white under AgX; lower blackbody temperatures keep it orange.
- CPU rendering took 14–21 s for a 432x768 frame at 32 samples, too slow to iterate on, which is why
  the work moved to a graphics card.
- Procedural noise blobs for fire and smoke looked like soft lumps up close; a real simulation was needed.
