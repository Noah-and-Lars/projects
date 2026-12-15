# Machines at Full Power #3: the Saturn V launch (hard edit)

The series' first video made with **Blender and a realistic look** (earlier ones were pixel art in three.js).
Status: **handed over**. The person found the cloud stills not detailed enough. The build and render
move to their own Windows PC (RTX 3060 Ti) with better models from Sketchfab. This folder holds what
the cloud build did, so the local build can start from it.

## What the person wants
"An edit of it taking off and all that but no parts highlighting or descriptions like the F-22 and race car one."

- A pure cinematic launch edit, about 25 s, in a tall 1080x1920 frame at 30 fps.
- **No labels, no callouts, no fact readouts, no counters.** The only text is a small
  "MACHINES AT FULL POWER #3" series tag in the first second. Keep it out of the right ~12% and the
  bottom ~18% of the frame (Instagram's buttons and caption sit there). Ask the person if they want
  anything else on screen; the default is nothing.
- Smooth camera: punchy cuts and clean zoom-ins on the beat. **No camera shake or per-beat jitter**:
  the person rejected that on the race car video. At most 3 full-screen flashes in any second.
- The real name "Saturn V" is fine. The rocket's own painted "USA" / "UNITED STATES" markings are
  fine. **Do not use NASA's logos** (insignia/"meatball", "worm", seal) anywhere in the video or
  caption. NASA's media rules don't allow its insignia next to AI-made imagery. Check any Sketchfab
  model's textures for these logos and paint them out.

### Shot plan (~25 s)
| Time | Shot |
| --- | --- |
| 0–1 s | Engines igniting in a huge burst of fire, already moving at frame 0. Small series tag. |
| 1–6 s | Hold-down release, swing arms and tower falling away, slow motion of flames hitting the pad |
| 6–14 s | Liftoff: low angles, fly-bys, smoke billowing, speed ramps on the beat |
| 14–20 s | Climbing through clouds, rocket shrinking, sky darkening |
| 20–25 s | Stage separation in space, the next stage's engines lighting, then cut back to ignition so it loops |

### Music and sound
The person adds an Instagram song in the app. It never goes in the repo. Build on a stand-in beat
grid (about 150 BPM) kept in **one constant**, so it can be retimed once the commander measures the
real song from a screen recording. Deliver three copies, as on the race car
(`../race-car-hard-edit/`, `BPM` in `src/timeline.js`, sound in `tools/music.js`):
1. An effects-only copy (rumble, ignition, whooshes on cuts, separation thump) at **about -21 LUFS**,
   because louder effects drowned the song last time.
2. A click-track copy.
3. A stand-in-beat copy.

### Checkpoints (wait for the person's OK at each)
1. One still: the Saturn V on the pad at dusk, engines just igniting, realistic.
2. A launch test: 3–5 s of ignition and liftoff. Fire and smoke are the risk, so show honestly how they hold up.
3. The full edit on the beat grid, then polish from feedback.
4. On approval: the caption, a pinned comment, the copy to `instagram-ready/`, and a "Learned on…" section in
   `../EXPLAINER-VIDEOS.md`. See the instructions there and the race car's `CAPTION.md`. The caption
   has at most 5 hashtags, including #machinesatfullpower, and the line "Made with AI.".

## Files
- `tools/fetch_model.py` (any system) and `tools/fetch_model.sh` (Linux/macOS): download NASA's Saturn V
  model into `assets/model/` (git-ignored).
- `blender/scene.py`: builds the whole scene in code. It covers the rocket at real height (110.6 m),
  the launch platform, a red umbilical tower with 7 swing arms (each its own object, hinged at the
  tower so it can swing away), the ground and sea, a sunset sky, fire and smoke volumes, the fire
  lights, the camera and the render settings.
- `stills/cpu-test-dusk-ignition.png`: the last cloud test (432x768, 32 samples).

## Render on your own PC (Windows)
1. Install **Blender 4.2 LTS** from blender.org (Download, "Windows Installer"). Tick the option to add it
   to the Start menu. It must be 4.2 or newer.
2. Install **Git for Windows** from git-scm.com (the default options are fine).
3. Open **PowerShell** (Start menu, type "PowerShell") and get the project (first time only):
   ```
   cd $HOME\Documents
   git clone https://github.com/noah-and-lars/projects.git
   cd projects
   git checkout claude/modest-wright-xuvmkd
   ```
   Later, to get the newest version: `cd $HOME\Documents\projects` then `git pull`.
4. Let PowerShell find Blender (do this in each new PowerShell window; change the version if yours differs):
   ```
   $env:Path += ";C:\Program Files\Blender Foundation\Blender 4.2"
   ```
5. Download the model once, then render a test still on the graphics card:
   ```
   cd saturn-v-hard-edit
   blender -b -P tools\fetch_model.py
   blender -b -P blender\scene.py -- --still out\still.png --device GPU --res 0.5 --samples 64
   ```
   The picture appears in `saturn-v-hard-edit\out\still.png`. The log line `DEVICE OPTIX` (or `CUDA`)
   confirms that the graphics card was used. If neither appears, it fell back to the CPU.
6. To open the scene in Blender's window and look around, add `--blend out\scene.blend` and double-click
   that file afterwards.

Graphics card memory is about 8 GB on a mid-range card. Keep the volumes' detail and texture sizes moderate,
and drop `--res` or the samples if Blender reports running out of memory.

## Running it
```
# Linux/macOS (cloud): download the model first
./tools/fetch_model.sh
blender -b -P blender/scene.py -- --still out/still.png --res 0.5 --samples 48

# Windows, from this folder (paths outside the repo are fine)
blender -b -P blender\scene.py -- --still out\still.png --device GPU --assets ..\..\downloads
blender -b -P blender\scene.py -- --rocket ..\..\downloads\saturn_v.glb --blend out\scene.blend
```
Options (all optional):

| Option | What it does |
| --- | --- |
| `--still FILE` | Renders one frame to FILE. |
| `--blend FILE` | Saves the built scene, to open and tweak in the Blender window. |
| `--res 0.5` | Scales the 1080x1920 frame (0.5 = half size, for quick tests). |
| `--samples 48` | Sets the Cycles samples. Denoising is always on. |
| `--device GPU` | Uses the graphics card: OptiX first, then CUDA, HIP or Metal. If none is found, it renders on the CPU. |
| `--rocket FILE` | Uses another Saturn V model instead of NASA's. It is scaled to 110.6 m with the engine exits on the deck. NASA's repaint is skipped. |
| `--assets DIR` | Imports every .glb/.gltf/.fbx/.obj/.blend in DIR into an "Extra" collection (one sub-collection per file) and leaves each where its file put it. |

The rocket model is kept out of git. A .blend asset brings all its objects, including any cameras and lights.

## Model and licence
NASA 3D Resources, "Saturn V" (`Saturn V.glb`, about 0.9 MB), from NASA's GitHub mirror
`nasa/NASA-3D-Resources`. NASA's 3D Resources page says the assets are "free to download and use"
and points to the NASA Images and Media Usage Guidelines. Those say NASA content is generally not
under copyright in the US, NASA should be credited as the source, and it must not suggest NASA
endorses anything. The NASA insignia, logotype and seal are *not* public domain, and NASA doesn't
allow them to appear with AI-generated imagery. This model has no NASA logos, only "USA",
"UNITED STATES" and small flags.

Download note: `github.com/.../raw/...` was refused (403) by the cloud proxy, so the script uses
`raw.githubusercontent.com`.

**A Sketchfab model has its own licence** (CC-BY needs the creator credited in the caption;
some are no-AI or non-commercial). Write each model's name, author, link and licence into this
README before using it.

## What the cloud build learned
- **Blender 4.2.3 LTS** (official Linux build from download.blender.org) runs headless in the cloud
  container. Cycles works on 4 CPU cores, with no GPU.
- **Render times (CPU, 4 cores)**: 432x768 at 32 samples with OpenImageDenoise took **14–21 s per frame**
  with fire and smoke volumes. A full 1080x1920 frame at 48–64 samples is estimated at about
  2–3 minutes, so a 25 s edit (750 frames) would need about a day of CPU time. That is too slow to
  iterate on, so the move to a GPU is right.
- **Current settings**: Cycles, `volume_step_rate` 4, `volume_max_steps` 256, 6 bounces, 1 volume bounce,
  adaptive sampling, the AgX view with the "Medium High Contrast" look, exposure 0. The sky is Blender's
  Nishita sky with the sun 1.5° up at rotation 25° (the direction to the sun is (sin r, cos r)).
  A matching warm sun lamp is set from that direction.
- **Framing**: a long lens from far away looks like real launch footage. The camera is at (-115, -165, 4) m with a 48 mm lens
  (36 mm vertical sensor), aimed at 60 m up. A wide lens close in made the rocket look small and the base blew out.
- **Fire and smoke** are procedural volumes: ico-spheres with a spherical gradient plus 4D noise that
  is pushed to ±0.38, so the edges break into billows. They look acceptable at a distance and fake up
  close. The noise has a 4th dimension (`W`) ready for animating the billowing. Bright fire turned
  white under AgX, so the blackbody range was lowered to 1100–2300 K for orange.
- **Fire lights**: point lights under the platform and down the flame trench. More than about 3e5 W
  washed the whole tower and ground out.

## What is still missing in detail (why the stills weren't good enough)
1. **The rocket model is low detail** (about 35k triangles): smooth cylinders with no panel lines,
   stringers, vents or rivets, small undetailed F-1 bells, and no shroud or engine fairing detail. It also had a
   blue band with flags on the first stage that the real rocket never had; the script paints that white. A
   detailed Sketchfab Saturn V is the biggest single improvement.
2. **The launch platform is a plain grey box.** The real mobile launcher has deck clutter, tail service masts,
   hold-down arms, pipework, and a 14 m flame hole with its deflector below. A detailed launch platform or tower
   model (or a kit of greebles) is needed.
3. **The tower is a simple 4-post lattice** with plain truss swing arms. The real one has a hammerhead crane,
   an elevator, the white room and access arm, piping and cables.
4. **Fire and smoke need a real simulation** (Mantaflow fire, or VDB smoke from Embergen or a Sketchfab or
   Blender Market pack) for close shots. The procedural blobs read as soft lumps up close. The real
   F-1 ignition has orange fire spilling from the trench, dark fuel-rich smoke first, then huge white
   steam clouds.
5. **The environment is empty**: a flat ground plane and a far sea with no scrub, no pad perimeter, no water tower
   or lightning masts, and no clouds in the sky. A thin cloud layer lit pink at sunset would add a lot.
6. **Nothing is animated yet**: no liftoff, arm swing, camera moves, separation or space shots.

## Not checked
No animation was rendered, and the `--device GPU` path was only tested to fall back to the CPU here
(there is no GPU in the cloud). Importing a .blend through `--assets` was tested with a .blend of
this same scene; importing an .fbx was not tested.
