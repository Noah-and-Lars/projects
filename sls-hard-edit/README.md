# Machines at Full Power #3: the SLS launch (hard edit)

The series' first video made with **Blender and a realistic look** (earlier ones were pixel art in three.js).
The rocket is NASA's **SLS** (the orange Artemis Moon rocket). It began as a Saturn V video
(this folder used to be `saturn-v-hard-edit/`); the notes from that first cloud build are kept at the bottom.

Status (16 Dec, evening): checkpoints 1 and 2 are approved. The full edit is 72 beats (28.8 s):
**part 1** (the slower ignition) is baked at full detail and renders tonight once the car project
frees the graphics card; **part 2** (the climb) is built, with its medium cloud bake done, and waits
for test stills; **part 3** (space) is scripted and build-checked, not rendered yet. The sound
plan (`SOUND.md`) and the caption draft (`CAPTION.md`) are written.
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

### Shot plan (~29 s; changed 16 Dec: slower ignition, see "Part 1, slower" below)
| Time | Shot |
| --- | --- |
| 0–1 s | RS-25 engine close-up, already moving at frame 0. Small series tag. The first engine "poofs" at 0.8 s. |
| 1–12 s | The four engines cold-start one at a time, 2.8 s apart: poof, poof, poof, poof. |
| 12–15 s | BOOM: both boosters light (slow motion), then liftoff from below. |
| 15–20 s | Liftoff and climb: onboard, tower fly-by, the long view. |
| 20–23 s | Climbing through clouds, sky darkening. |
| 23–29 s | The two side boosters separating and falling away in space, then cut back to the first shot so it loops. |

**Onboard cameras** (asked for the full edit): mix the outside cameras with cameras "strapped to the
rocket", like real launch footage. They ride with the rocket; a slight vibration is fine there, but
no random shake.
- (a) Looking down the side of the core stage as the tower and pad fall away after liftoff.
- (b) Looking back along a booster at its flame as the ground shrinks and the coast appears.
- (c) Booster separation seen from onboard, the boosters tumbling away with Earth's curve behind.

Cuts follow **one BPM constant** (stand-in about 150 BPM; the person is choosing an Instagram song,
which never goes in the repo). Sound effects only (rumble, ignition, whooshes), at about -21 LUFS.

### Part 1, slower (proposed 16 Dec, waiting for the person's OK)
The person asked: "i need the launch clip to be way slower so like each engine gets its own cold
start, each engine should take like 3 secs to start and should be like poof, poof, poof, boom."
So the four RS-25s now light one at a time, **7 beats (2.8 s) apart** (0.8, 3.6, 6.4, 9.2 s), and the
boosters BOOM 7 beats after the last (12.0 s). (Cinematic licence: the real stagger is a fraction of
a second.) Each engine gets its own shot, and its poof lands 2 beats into it; a quieter shot sits
between poofs so they do not run together. Everything before the drop runs in real time.

**Each poof (cold start):** igniter sparks under the bells; a blue-white flash; a thick ring of white
vapour bursting out of the bell (a fog ball for the crisp close-up first second, plus a burst in
the simulation that billows and sinks); the flame stuttering as it catches, orange at first; then the
clear blue plume with its shock diamonds settling over about 1.5 s; a burst of ice off the tank.

38 beats = 15.2 s = 456 video frames (was 16 beats, 6.4 s):

| # | Time (s) | Beats | What the camera sees | Camera | Lens |
| --- | --- | --- | --- | --- | --- |
| 1 | 0.0-1.6 | 4 | POOF 1: frost venting, igniter sparks; the front left engine poofs at 0.8 s. Series tag. Moving from frame 1. | Deck corner, 50 m out, level with the bells, pushing in. | 105 mm |
| 2 | 1.6-2.8 | 3 | Engine 1's plume settling to blue, frost falling past the lit bell. | Low under the deck edge, looking up, slow rise. | 60 mm |
| 3 | 2.8-4.4 | 4 | POOF 2: the front right engine, at 3.6 s. | Same line as shot 1, closer, pushing in. | 150 mm |
| 4 | 4.4-5.6 | 3 | Breather: cold vapour streaming down the middle of the rocket. | Beside the rocket at half height, drifting down. | 85 mm |
| 5 | 5.6-7.2 | 4 | POOF 3: the back right engine, at 6.4 s, in the gap between the front bell and the booster. | Low on the deck, pushing in slowly. | 45 mm |
| 6 | 7.2-8.4 | 3 | Breather: the whole pad; the water deluge comes on (7.0 s), steam from three engines rolling out. | The wide pad shot, slow push-in. | 56 mm |
| 7 | 8.4-10.0 | 4 | POOF 4: the back left engine, at 9.2 s. | Low on the deck, front left, trucking right. | 70 mm |
| 8 | 10.0-12.0 | 5 | THE WAIT: all four blue flames full length down into the exhaust hole, a row of shock diamonds in each, against a soot-black trench; the dark booster nozzles waiting. | From above the front of the deck, looking down into the hole (at deck height the deck hid all but the top 2 m of the flames), easing back. | 55 mm |
| 9 | 12.0-13.6 | 4 | BOOM: both boosters ignite (half speed). | The wide pad shot. | 56 mm |
| 10 | 13.6-15.2 | 4 | Liftoff from below, out of the steam; the crawlerway in the foreground. | On the ground 70 m out, tilting up. | 24 mm |

Hook kept: a moving, full-colour frame 1 with the tag, and the first poof inside a second.

**Parts 2-3 trimmed** to pay for it: 48 beats become 34, so the whole video is **72 beats = 28.8 s**
(864 frames), under the 30 s ceiling. Proposed: drop old 12 (onboard b: two other onboard shots
stay) and old 13 (air fly-by: the tower fly-by does the same job closer); trim old 14 and 15 from 6
beats to 4, and old 16 and 17 from 4 beats to 3. New numbering: 11 onboard (a) 4 beats, 12 tower
fly-by 4, 13 long view 4, 14 through the clouds 4, 15 darkening sky 4, 16 onboard (c) 3,
17 separation onboard 3, 18 separation from outside 4 (still the EEVEE side-by-side), 19 a booster's
view 4, then the loop cut. Alternative if the person wants more of the climb: keep old 13 at 3 beats
and take shot 19 down to 3 (also 72).

**Method:** a new simulation with the new timings (one continuous 60-a-second bake, 0 to about
14.7 s of story, about 885 frames). Slowing the old bake down instead would show each simulation
frame 4 to 7 times, so the steam would stutter and crawl. Close-ups at deck level after the deluge
comes on see the deluge mist and spray thinner (per shot), or the water arcs in front of the bells
read as a snowstorm. Fine frost now melts away after a couple of seconds (it used to hang in the air,
and with the engines seconds apart it piled up).

**Time estimates** (measured on the person's PC):
- Medium-detail bake (for tests): about 30 min, processor only.
- Full-detail bake: about 4 to 4.5 hours, processor only (12-20 s a frame before the boosters,
  22-24 s after), about 50 GB on disk. Can run in the day, or while the car project renders.
- Part 1 render, full size, fast settings: about 4.4 hours (456 frames; close-ups 14-37 s a frame,
  the drop 42 s, liftoff 65 s).
- Parts 2-3 (408 frames, not built yet, little smoke, some EEVEE): roughly 2-3 hours.
- So the whole video renders in about 7 hours: one night, with the bake done beforehand.

### Part 2, the climb (being built, 16 Dec)
Shots 11-15, 20 beats (8.0 s, video frames 457-696), after the slower part 1. Story time jumps
between shots (each shot shows the moment that looks best), and runs faster than real time where the
climb is slow to watch.

| # | Video (s) | Beats | Story (s after liftoff) | What the camera sees | Camera | Lens |
| --- | --- | --- | --- | --- | --- | --- |
| 11 | 15.2-16.8 | 4 | 3 to 8 (3x speed) | ONBOARD (a): down the side of the core; boosters and flames below, the tower top dropping past, the pad cloud spreading. | Fixed to the core under the intertank, looking straight down its side; slight vibration. | 14 mm |
| 12 | 16.8-18.4 | 4 | 4.5 to 9 (ramp: fast, slow as the engines pass, fast) | Tower fly-by: the rocket roars up past the top of the tower, engines and flames filling the frame. | On the tower's top level, 25 m from the rocket, panning up. | 35 mm |
| 13 | 18.4-20.0 | 4 | 10 to 16 | The long view: the rocket on a pillar of fire above the enormous pad cloud. | 3 km away, 30 m up, tracking. | 300 mm |
| 14 | 20.0-21.6 | 4 | 36 to 40 | Through the clouds: the rocket punches up through the cloud layer at 4.2 km, lit pink by the low sun, the trail glowing behind it. | Just above the layer, 1.5 km to the side, tilting up. | 70 mm |
| 15 | 21.6-23.2 | 4 | 70 to 100 (time-lapse) | Darkening sky: the rocket small against deep blue turning black, the trail lit by the sun that has set on the ground, the plume spreading wide. | Chasing, 4 km away and slightly below. | 135 mm |

How it is made (`blender/climb.py`):
- **The ascent**: 5.5 m/s2 straight up as in part 1, then faster and pitching over east toward the
  sea (about 2.5 km up at 30 s, 10 km at 60 s, 42 km at 120 s), so the trail arcs out over the coast.
- **The whole pad cloud**: a second, coarse simulation in a much bigger box round the pad (about
  1.2 x 0.9 x 0.5 km), at 30 frames a second of story, from ignition to 30 s after: the pad cloud
  for the onboard, tower and long views, and the first few hundred metres of the exhaust column.
- **The trail** above that box: a chain of fog segments along the flight path, each widening and
  thinning with the time since the rocket passed, lit by the low sun (orange and pink on the high
  part, where the sun has not yet set).
- **The cloud layer** the rocket punches through: a real volume of cloud at 4.2 km (the flat sheet
  there stays for the ground views).
- **The darkening sky**: the physical sky's own altitude setting follows the camera's height.

### Part 3, space (scripted 16 Dec; build-checked, not rendered yet)
Shots 16-19, 14 beats (5.6 s, video frames 697-864), then the cut back to shot 1. The boosters
separate **126 s after liftoff, about 46 km up** (`SEP_TT` in `blender/space.py`).

| # | Video (s) | Beats | Story (s after liftoff) | What the camera sees | Camera | Lens |
| --- | --- | --- | --- | --- | --- | --- |
| 16 | 23.2-24.4 | 3 | 116 to 123 (6x) | ONBOARD (c): down the core between the boosters, their flames dying away, the trail and the Earth far below. | Fixed to the core near the top, looking down; rolls with the rocket; slight vibration. | 14 mm |
| 17 | 24.4-25.6 | 3 | 125.2 to 127.6 (2x) | SEPARATION, onboard: on the beat after the cut the 16 motors flash and both boosters peel away and start to tumble. | The same camera, cut tighter. | 20 mm |
| 18 | 25.6-27.2 | 4 | 127.4 to 131.4 (2.5x) | Separation from outside: the core flies on over its blue plumes while the boosters fall back and tumble, the Earth's limb behind at a slant. **The Cycles / EEVEE side-by-side shot.** | Alongside, 400 m out, riding with the core and arcing slowly round it; turned so the rocket stands up the tall frame. | 50 mm |
| 19 | 27.2-28.8 | 4 | 131.5 to 143 (3x speeding up to 12x) | A booster's view: the core pulling away to a blue star, 1.3 km off by the end, the booster's slow tumble turning the view. Cut back to shot 1, so it loops. | Fixed to the right booster near its nose, on the side that faced the core (that side turns toward the core as the nose tips out, so the booster never blocks the view); the view mostly follows the core. | 24 mm |

How it is made (`blender/space.py`; nothing to bake):
- **Burn-out**: the boosters' flames and lights die away over the last 12 s before separation.
- **Separation** is worked out in the rocket's own frame: each booster is pushed out (7 m/s, starting
  smoothly), falls back as the core keeps thrusting (9 m/s2 apart), tips its nose outward (6 degrees
  a second) and rolls slowly (3 degrees a second). Slow on purpose: shot 19 rides on a booster at
  up to 12x speed. Sixteen separation-motor flashes (four at each end of each booster) and a light
  on each booster for the first second.
- **The Earth**: a cap of the real-sized Earth (6371 km radius, 14 degrees across each way, its
  centre under the pad so it agrees with the flat ground there), centred under the separation
  point. Sea to the east, land to the west with a ragged coast, broken cloud; the air in front of
  it thickens with distance into a glowing pale blue, so the far Earth fades into a bright limb.
  The physical sky's altitude follows the camera, the orange horizon band is turned down, and the
  sun is whiter up there.
- **What is hidden in space**: everything on the ground (pad, tower, land, flat cloud sheets, the
  ground lights), the pad's smoke, the cold vapour off the tank, and the dead booster flame cones
  once the boosters let go. The camera's range grows to 3000 km for the horizon.
- Engines: Cycles fast as everywhere; shot 18 is rendered in both Cycles and EEVEE to compare
  (EEVEE is many times faster, and up here there is little smoke for it to flatten).

### Shot list for the full edit (approved; part 1 replaced by the slower one above if OK'd)
64 beats at the stand-in 150 BPM: one beat is 0.4 s (12 frames), so 25.6 s and 768 frames. Every cut
is on a beat, and all times come from the one beat constant, so they move together when the real
song's tempo is known. Lenses are for this scene's camera (a 36 mm tall, 20 mm wide upright frame).
"Onboard" cameras are fixed to the rocket and only vibrate slightly; all other cameras move smoothly.

| # | Time (s) | What the camera sees | Where the camera is and how it moves | Lens |
| --- | --- | --- | --- | --- |
| 1 | 0.0-0.4 | BOOM 1: the first RS-25 lights. Its blue plume bursts on with a blue-white flash on the deck. Frost shakes loose. Series tag. | On the deck corner, 50 m from the engines, level with the bells. Pushing in (already moving on frame 1). | 105 mm |
| 2 | 0.4-0.8 | BOOM 2: the second engine lights, flash, more ice falling past. | Same line of sight, punched in closer on the second bell. Still pushing in. | 150 mm |
| 3 | 0.8-1.2 | BOOM 3: the third engine lights, seen from below with the lit bells overhead. | Low under the deck edge on the other side, looking up about 25 degrees. Slow rise. | 70 mm |
| 4 | 1.2-1.6 | BOOM 4: all four plumes lit, shock diamonds in a row, ice falling like snow past them. | Front-on to the engines from 35 m, level. Easing back to take in all four. | 85 mm |
| 5 | 1.6-2.4 | The pause, part 1: the middle of the rocket. White cold vapour streams off the core and upper stage and flows down the sides. | Beside the rocket at half its height, 60 m out. Drifting slowly downward. | 85 mm |
| 6 | 2.4-3.2 | The pause, part 2: the whole pad. The water deluge sprays across the deck; white steam rolls out from under the launcher. | The wide pad shot (low, 250 m away). Slow push-in. | 56 mm |
| 7 | 3.2-4.8 | THE DROP: both boosters ignite together. White-hot flames, one flash, smoke and steam exploding out of both sides. Slow motion (half speed). | The wide pad shot, continuing the push-in. | 56 mm |
| 8 | 4.8-6.4 | Liftoff from below: the rocket rises out of the steam on its flames, ice still falling. Slow motion, speeding up to real time at the end. | Almost on the ground, 70 m from the pad, looking steeply up. Tilting up with the rocket. | 24 mm |
| 9 | 6.4-8.0 | ONBOARD (a): looking down the side of the core. Boosters and flames below, the tower and pad falling away, smoke swallowing the pad. | Fixed to the core just under the intertank, looking straight down its side. | 14 mm |
| 10 | 8.0-9.6 | Tower fly-by: the rocket roars up past the top of the tower, engines and flames filling the frame as they pass. Speed ramp: fast in, slow as the engines pass. | On the tower's top level, 25 m from the rocket. Panning up, then letting it go. | 35 mm |
| 11 | 9.6-11.2 | The long view: the rocket on a pillar of fire above an enormous cloud that has engulfed the pad and tower base. | 3 km away, 30 m up. Tracking the rocket smoothly. | 300 mm |
| 12 | 11.2-12.8 | ONBOARD (b): looking back along a booster at its flame. The ground shrinks, the pad cloud becomes a dot, the coastline appears. | Fixed to a booster's nose, looking back down its length. | 16 mm |
| 13 | 12.8-14.4 | Air fly-by: the rocket enters at the bottom of the frame, passes and leaves at the top, its smoke trail hanging behind. Speed ramp on the pass. | Fixed in the sky 2 km up, 300 m to the side of the flight path. Slight tilt up. | 50 mm |
| 14 | 14.4-16.8 | Through the clouds: the rocket punches up through a cloud layer lit pink by the low sun, the trail glowing behind it. | Above the cloud layer, 1.5 km to the side. Slow tilt up after it. | 70 mm |
| 15 | 16.8-19.2 | Darkening sky: the rocket small against deep blue turning black, the plume spreading wide in thin air, the horizon's haze line below. | A chase view, 4 km away and slightly below. Tracking. | 135 mm |
| 16 | 19.2-20.8 | ONBOARD (c): down the core between the two boosters, the curve of the Earth and the coast far below. The booster flames fade out. | Fixed to the core near the top, looking down between the boosters. | 14 mm |
| 17 | 20.8-22.4 | SEPARATION, onboard: the separation motors flash and both boosters peel away and start to tumble, Earth's curve behind them. | The same onboard camera, no cut in viewpoint (a cut on the beat to a tighter crop). | 20 mm |
| 18 | 22.4-24.0 | Separation from outside: the core flies on over four blue plumes while the two boosters tumble away, the Earth's limb glowing. | Alongside, 400 m away. A slow arc round the rocket. | 50 mm |
| 19 | 24.0-25.6 | A booster's view: looking up from a falling booster as the core shrinks to a blue star, the Earth turning below. Cut back to shot 1, so it loops. | Fixed to a tumbling booster (its slow tumble moves the view). | 24 mm |

Engines: Cycles fast for shots 1-14 (smoke or fire close up). Shots 15-19 have almost no smoke and
are the ones to try in EEVEE; shot 18 is planned as the side-by-side test of the two.

Built for part 1 (shots 1-8, see "The full edit" below): the staggered engine lighting with a
flash per engine, igniter sparks, cold vapour, vent puffs, ice and frost, the water deluge and its
mist, the bigger smoke and the series tag. Still to build:
- A second, coarser simulation of the whole cloud for the far and high views.
- **The smoke trail** behind the climbing rocket (shots 11-15).
- **Onboard camera mounts**, the **cloud layer** to fly through, and the **Earth from high up**:
  coastline, cloud cover, the curve and the glowing limb.
- **Booster separation**: motor flashes, the boosters' tumble, the booster flames dying.
- The series tag and the sound effects.

### Checkpoints (wait for the person's OK at each)
1. One full-size still: the SLS on the pad at sunset with engines igniting. **Approved** in its
   second version, with the Cycles fast look.
2. A launch test: 3 to 5 s of ignition and liftoff in motion. **Approved in its second version (steady, no flicker, good cut and
   background); the trench fire pop is fixed in the third.** The liftoff frames were liked. Fixes asked for and made: a darker engine close-up so the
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

### The Earth (part 3)
The Earth seen from 46 km up uses NASA imagery (public domain; NASA asks for a source credit).
Downloaded on 18 Dec 2026 from assets.science.nasa.gov, the "B1" tiles (0-90 N, 90 W-0) only:

| File | What | Size |
| --- | --- | --- |
| `world.topo.bathy.200412.3x21600x21600.B1.jpg` | Blue Marble: Next Generation, December, with topography and bathymetry | 53 MB |
| `gebco_08_rev_elev_B1_grey_geo.jpg` | Blue Marble topography (GEBCO elevation), for the relief | 5 MB |
| `BlackMarble_2016_B1.jpg` | Black Marble 2016, city lights at night | 28 MB |

`tools/earth_crop.py` cuts out 90-66 W, 16-42 N (Florida, the Bahamas and the Atlantic out to the
horizon) into `MODELS\earth` (`earth_color.jpg`, `earth_night.jpg` 5760 x 6240, `earth_height.png`).
Without that folder the Earth is drawn in code as before. NASA's separate cloud image was no longer
reachable, so the cloud layer is made in code.

Credit line for the caption: **Earth imagery: NASA Earth Observatory (Blue Marble, Black Marble).**

## Files
- `blender/scene.py`: builds the whole scene in code and renders stills or the launch test, in Cycles
  or EEVEE. It covers the rocket and its base materials, the mobile launcher with its tower, stairs,
  pipes, swinging arms, service masts and floodlights, the flame trench and deflector, lightning
  towers, the slabbed concrete pad and crawlerway, the sunset sky with two cloud layers, the fire and
  smoke simulation, the engine jets, the fire lights, a lens glow, the cameras and the render settings.
- `blender/rocket_detail.py`: the rocket's close-up detail (used by `scene.py`).
- `blender/environment.py`: the land round the pad (used by `scene.py`).
- `blender/edit.py`: the full edit: beat grid, shots and cameras, and what happens when, plus
  the effects worked out without simulation (ice, deluge and mist, sparks, vapour, birds).
- `blender/climb.py`: part 2, the climb: the ascent path, the coarse simulation of the whole pad
  cloud, the trail, the cloud layer and the cameras of shots 11-15 (used by `edit.py`).
- `blender/space.py`: part 3, space: booster burn-out and separation, the separation motors, the
  Earth from high up and the cameras of shots 16-19 (used by `edit.py`).
- `blender/pit.py`: the exhaust pit in detail for the wait (shot 8, looking down the hole): wall
  panels, deflector plates, deck puddles and grate, bounce light, hot spots, sparks, steam and depth
  haze. Shown only in shots marked `"pit": True`; nothing simulated.
- `SOUND.md`: the sound-effects plan, shot by shot, with the sync frames.
- `CAPTION.md`: the caption draft, the pinned comment and posting notes (waiting for the person's OK).
- `HANDOVER.md`: the render chat's working state, rules, commands and lessons.
- `tools/encode.py`: joins rendered frames into an MP4 with Blender's own encoder (an optional 4th
  argument `HIGH` makes a smaller copy for sending; the default is near-lossless).
- `tools/check_frames.py`: measures every frame of a clip, flags smoke-only frames and jumps.
- `tools/preview.py`: makes one small preview picture (a JPG under 400 KB, at most 1600 px wide).
- `previews/`: one small contact sheet per step, so the other chats can see progress by pulling
  the branch. **These previews are the only renders allowed in the repo** (the person agreed);
  full-size frames, videos, simulation caches and models still never go in.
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

7. The full edit, part 1 (video frames 1-192): bake its simulation (about 1.5 to 2 hours on the
   processor at full detail), render, check every frame, join them into a video:
   ```
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE3 --bake --simres 250 --noise 2 --edit 1,192
   blender -b -P blender\scene.py -- --models MODELS --cache CACHE3 --edit 1,192 --samples 32 --vbounces 3 --frames OUT\part1
   blender -b -P tools\check_frames.py -- OUT\part1 OUT\part1-sheet.png 6
   blender -b -P tools\encode.py -- OUT\part1 OUT\part1.mp4 30
   ```
   For a quick look at a few frames add `--pick 16,30,86,136 --res 0.6`; for one frame use
   `--frame 136 --still OUT\f136.png`. `--simres 128` bakes a medium version in about 12 minutes,
   good for timing and framing but with clouds about twice as wide as the full-detail ones.

**The graphics card is shared with another project.** Before any render (`--still` or `--frames`)
the script checks the card's load and whether another Blender is open, and refuses to start if
so (it prints `RENDER not started: ...` and exits with code 3). It is the same check as in
`../car-cinematic/blender/shoot.py`, with one exception the person allowed: another Blender that is
this project's own simulation bake (processor only) does not block a render, as long as the card
itself is idle. `--force` overrides the check altogether and is not to be used without asking. Baking the simulation and joining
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
| `--edit 1,192` | The full edit: these video frames (30 a second) on the beat grid. With `--bake` it simulates the story time they need; with `--frame N --still` it renders video frame N. |
| `--pick 16,30,86` | With `--edit` and `--frames`: renders only these video frames, for quick checks. |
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
  the trench fire came on within one frame, a visible jump in the scene's brightness. Frames 22 to
  40 were re-rendered with `--only 22,40` for the third version of the clip, where it grows in.

## The full edit (`edit.py`)
- **Two clocks.** Video frames run at 30 a second on the beat grid; the world runs in story time
  (seconds from the first engine lighting), simulated at 60 frames a second. Each shot says which
  story time each of its video frames shows (`t0`, `speed`), so slow motion and jumps in time are
  free. Cameras are set afresh for every video frame.
- **Events**: the four RS-25s light one per beat (0, 0.4, 0.8, 1.2 s), each with a flash and a
  burst of brightness; the deluge comes on at 1.6 s; the boosters light at 3.2 s on the drop; the
  rocket leaves 0.07 s later, climbing at 5.5 m/s2; the arms and their hoses swing clear.
- **Worked out, not simulated** (nothing to bake, recomputed for any story time): about 2,700
  pieces of ice and frost shed from the cold spots (large sheets tumble, some break up); the
  deluge's water as faint streaks plus a fog volume of mist over the deck and down its sides;
  the igniter sparks under the nozzles until the last engine lights; a small flock of birds that
  scatters at booster ignition; a remote camera that is blown over. Fast-moving pieces are drawn as
  streaks as long as their travel while the shutter is open, because real motion blur is not used.
- **Fog volumes with noise**: cold vapour sliding down the core and upper stage, vapour puffs
  from the propellant spheres and the umbilical hoses before ignition, the deluge mist.
- **A view kept open**: within a second of booster ignition a camera near the pad would see only
  fog, so per shot the smoke material clears a soft tunnel from the camera to the rocket's base,
  a bubble round the camera, and a ceiling above it.
- **The series tag** is a small text object in front of the camera for the first second, clear
  of the bottom and right edges.

## The land (`environment.py`)
- The pad stands on a raised mound 6 m above the land: a small concrete hardstand round the
  launcher, aprons at both trench exits, two gravel crawlerway tracks leading up a ramp, a
  perimeter road, a fence with a gate, a water tower, and the three lightning towers with wires
  strung between their tops.
- One map made with numpy says where there is water, sand and thick scrub. The ground material reads
  it and adds dark thickets with paler grass between, tens of metres across, so the land has a
  pattern from above. The same map places 46,000 plants, each a tuft of narrow fronds in greens,
  olive and dry tan (palmetto, bush or grass; a few small trees), none in water.
- The sea is about 950 m east of the pad behind a sandy shore; lagoons lie further out.
- A few plain buildings with some lit windows, each in a paved yard, two propellant spheres and a
  water tower are placed by direction and distance from the pad camera, so they sit where its wide
  shot sees them.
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
2. The far land is simple: box buildings, and plants that are flat fronds up close.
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
10. Not rendered yet: the climb, the clouds and booster separation (all scripted); the sound is planned (`SOUND.md`).

## Notes from the first cloud build (Saturn V, Blender 4.2 on 4 CPU cores)
- A long lens from far away looks like real launch footage; a wide lens close in made the rocket look
  small and the base blew out.
- Fire lights above about 3e5 W washed the whole tower and ground out.
- Bright fire turns white under AgX; lower blackbody temperatures keep it orange.
- CPU rendering took 14–21 s for a 432x768 frame at 32 samples, too slow to iterate on, which is why
  the work moved to a graphics card.
- Procedural noise blobs for fire and smoke looked like soft lumps up close; a real simulation was needed.
