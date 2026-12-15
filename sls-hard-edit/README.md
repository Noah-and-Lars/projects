# Machines at Full Power #3: the SLS launch (hard edit)

The series' first video made with **Blender and a realistic look** (earlier ones were pixel art in three.js).
The rocket is NASA's **SLS** (the orange Artemis Moon rocket). It began as a Saturn V video
(this folder used to be `saturn-v-hard-edit/`); the notes from that first cloud build are kept at the bottom.

Status: **checkpoint 1 (one still) rendered on the person's own PC, waiting for their OK.**
The scene is built and rendered locally on an NVIDIA graphics card; nothing is rendered in the cloud.

## What the person wants
- A pure cinematic launch edit, about 25 s, in a tall 1080x1920 frame at 30 fps, that loops.
- **No labels, no callouts, no descriptions.** The only text is a small "MACHINES AT FULL POWER #3"
  series tag in the first second. Keep it out of the right 12% and the bottom 18% of the frame
  (Instagram's buttons and caption sit there).
- Smooth camera, **no camera shake**. At most 3 full-screen flashes in any second.
- **No NASA logos** (insignia/"meatball", "worm", seal) anywhere in the video or caption. A US flag is fine.
- Fire and smoke are **simulated in Blender** so they billow and move for real, within 8 GB of graphics memory.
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
1. One full-size still: the SLS on the pad at sunset with engines igniting. **Rendered, waiting for OK.**
   (Simulation at `--simres 256`, 60 frames; the still is frame 58, about 1.3 s after the boosters light, at 128 samples.)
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
- `blender/scene.py`: builds the whole scene in code and renders stills. It covers the rocket and its
  materials, the mobile launcher with its tower, arms and service masts, the flame deflector, three
  lightning towers, the sunset sky with high cloud, the fire and smoke simulation, the bright engine
  jets, the fire lights, a lens glow, the camera and the render settings.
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
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE --bake --simres 256 --simframes 60 --frame 58 --still OUT\still.png
   ```
   Later renders of the same simulation leave out `--bake` (it only needs redoing when the
   simulation itself changes):
   ```
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE --frame 58 --still OUT\still.png
   ```
   The log line `DEVICE OPTIX` (or `CUDA`) confirms that the graphics card was used, and
   `RENDER_SECONDS` gives the time for the frame.

Options (all optional except `--models`):

| Option | What it does |
| --- | --- |
| `--models DIR` | Folder holding the two model folders. Or set the `ROCKET_MODELS` environment variable. |
| `--cache DIR` | Folder for the simulation files (hundreds of MB). Or set `SLS_CACHE`. |
| `--bake` | Runs the fire and smoke simulation into the cache folder. |
| `--simres 256` | Simulation detail: voxels along the 224 m long side of the simulated box. |
| `--simframes 60` | How many frames to simulate (30 = 1 second). |
| `--frame 58` | Which simulation frame the still shows. |
| `--still FILE` | Renders one frame to FILE. |
| `--res 0.5` | Scales the 1080x1920 frame (0.5 = half size, for quick tests). |
| `--samples 96` | Cycles samples. Denoising is always on. |
| `--device GPU` | Graphics card (OptiX first, then CUDA); `CPU` forces the processor. |
| `--nosim` | No smoke at all: a quick look at the rocket, pad and light. |
| `--nofire` | No engine jets or fire lights either: for checking models and paint. |
| `--camloc x,y,z` `--camaim x,y,z` `--lens 64` | Another camera position, target and lens (mm). |
| `--exposure 0` | Brightens or darkens the picture (in stops). |
| `--blend FILE` | Saves the built scene, to open and look around in Blender. |

## How the scene works
- **Units and layout**: metres, z up. The rocket stands on the origin with its boosters along x. The
  launcher deck is 14.3 m up, with the tower behind the rocket (+y). The camera for the pad shot is
  low and far away with a long lens, like real launch footage.
- **Light**: a low sun (1.2° up) behind and to the left of the camera, a physical sky, and a flat layer
  of high cloud that only the camera sees. AgX view with the "Medium High Contrast" look.
- **Fire and smoke**: a Mantaflow gas simulation in a 224 x 124 x 68 m box round the pad. Three
  sources pour fire and smoke straight down (two boosters, one for the four core engines), through the
  hole in the deck onto a wedge-shaped deflector that throws it out to both sides. Two more sources
  under the launcher add the steam from the water system. The boosters light 18 frames after the core.
  The simulation runs on the processor; only the rendering uses the graphics card.
- **Bright jets**: the simulation's voxels are about 0.9 m, too coarse for the jets at the nozzles, so
  each nozzle also has a glowing cone made in code, parented to the rocket. Four point lights stand in
  for the fire's light on the rocket, tower and pad.
- **Baked smoke is loaded as a plain volume**, one `.vdb` file per frame from the cache folder.
  Blender empties a simulation's cache folder whenever a new simulation object is set up on it, so
  the script only creates the simulation when `--bake` is given.

## What still looks plain (after checkpoint 1)
1. The launcher, tower and pad are simple boxes and beams: no pipes, cables, stairs, lifts or signs,
   and the deck clutter is random blocks. The booster support posts are plain pillars.
2. The ground is a flat concrete slab and flat scrub with no roads, fences, lights, water tower or trees.
3. The rocket has no markings at all: no flag, no black-and-white check marks on the boosters, no
   panel lines beyond what the model has. The foam is one material everywhere.
4. The smoke is one pale colour. Real booster smoke is browner than the white steam, and the
   hydrogen engines' own flames are nearly see-through blue; here all fire is orange-white.
5. The simulation box ends 112 m to each side, so smoke must not be shown reaching that far.
6. The high cloud is a flat picture, fine from the ground only. The climb shot needs real cloud volumes.
7. Close-ups near the fire lights blow out to white; each close shot will need its own light levels.
8. Nothing moves yet: no liftoff, arm swing, camera moves, separation, series tag or sound.

## Notes from the first cloud build (Saturn V, Blender 4.2 on 4 CPU cores)
- A long lens from far away looks like real launch footage; a wide lens close in made the rocket look
  small and the base blew out.
- Fire lights above about 3e5 W washed the whole tower and ground out.
- Bright fire turns white under AgX; lower blackbody temperatures keep it orange.
- CPU rendering took 14–21 s for a 432x768 frame at 32 samples, too slow to iterate on, which is why
  the work moved to a graphics card.
- Procedural noise blobs for fire and smoke looked like soft lumps up close; a real simulation was needed.
