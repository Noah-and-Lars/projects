# Car cinematic

A moody night car edit made in Blender: a clean, shiny car parked in a wrecked warehouse.
1080x1920 (vertical), 30 fps, made to loop. Slow, smooth camera, no shake, no words on screen.

Timing: everything is counted in beats of the song (`blender/shots.py`). One number, `BPM`,
turns beats into frames; the stand-in is 80. The video is 32 beats (8 bars) = 24 s at 80 BPM.

| Beats | Shot | State |
| --- | --- | --- |
| 0-6 | Dark warehouse, camera already creeping in; headlights flick on at beat 2 | rendered full size |
| 6-12 | Long lens gliding along the car's side, windows and beams sliding over the paint | rendered full size |
| 12-15 | Outside in the rain: the parked car's rear wheel close up, the camera creeps straight in, the brake lights come on | rendered full size |
| 15-17 | Macro of the badge on the nose, round rain drops, a strip of light glides over it on beat 16 | rendered full size |
| 17-19 | Ignition, inside the car: dark, then on beat 18 the dash lights up, the needle sweeps, soft cabin light | rendered full size |
| 19-24 | Parked in the rainy yard, headlights on: a slow, low arc round the front corner, rain in the light, the wet road mirrors the lamps | rendered full size |
| 24-29 | The same place from behind: tail lights glowing, mirrored in the wet road, one light in the fog; the camera draws back and rises | rendered full size |
| 29-31 | Back in the warehouse behind the car; all its lights go out on beat 30.5 | rendered full size |
| 31-32 | Shot 1's own camera on the stretch just before frame 0: the video runs on into its own start (loop) | rendered full size |

The car is parked and does not move at all. The first
version of shot 3 let it roll and stop while the camera glided sideways in front of plain fog; that
looked like the car sliding forwards and then backwards.

## Status

**19 December 2026: version 3 is cut to the person's song** ("worry (ultra slowed)", a kick about every
0.86 s): `<render folder>/car_cinematic_v3.mp4`, 21.80 s. The same pictures, nothing rendered again;
most shots show only a part of themselves so that the cuts fall on the kicks and the dashboard lights
up on the drop, at 14.00 s. See [EDIT.md](EDIT.md). **Version 4** (`car_cinematic_v4.mp4`, the same day)
moves three more cuts onto the beat; two dark stretches are shown slightly slower for that.
**Version 5 (`car_cinematic_v5.mp4`, 21.67 s) is the one the person approved on 19 December 2026**: the
opening is 4 pictures shorter, which fits the song starting at its very beginning with the video, the
way the person has it in the editor. They post it on Instagram and YouTube Shorts with [CAPTION.md](CAPTION.md). The song itself is
added in Instagram; the video carries only rain and engine.

**18 December 2026: the second full video is done** (`<render folder>/car_cinematic_v2.mp4`; the first
one of 17 December is kept as `car_cinematic_full.mp4`). It has the changes the person asked for
after the first one. **The person gave the final OK on it on 18 December 2026** and posts it with
[CAPTION.md](CAPTION.md); the exhaust shot is not rendered again. The changes:

- A new order (`finish/edit.py`): hall, logo, along the side, rear in the rain, ignition, exhaust,
  wheel, hall with the lights going out, loop. The sound follows the order by itself.
- An **exhaust close-up** (`shots.exhaust`, `outside.exhaust_air`) in place of the front in the
  rain: low from the rear corner, the plate and a tail light above the black exhaust, thin vapour,
  a faint warm light inside, rain beads. The exhaust is black on black, so it needs a soft light
  from the camera's side; lamps meant only for the vapour must miss the white plate above it.
  The vapour costs most of the time (about 2 minutes per picture); Cycles' quicker ("biased")
  way of working out volumes is keyed on for this shot only and looks the same.
- **Water with detail** instead of flat mirrors: ragged rims, damp borders, a dust film, trembling
  and drip rings in the hall (`stage.wet_floor`); uneven rims, shallow and deep water, cracks, an
  oil film, gusts, fine wrinkles and leaves in the yard (`outside.ground`, `outside.leaves`).
  Before and after: `previews/water-before-after.jpg` (top row before, bottom row after).
- **Dust that floats**: in the last hall shot every speck goes its own way (`stage._own_ways`). As
  one block that drifted together it looked frozen in mid-air.

Times for the 427 new pictures on an RTX 3060 Ti: exhaust 129 s a picture, the others 37 to 54 s;
8 hours in all. Checked: every clip steady, the last picture runs on into picture 0, every cut
of the MP4 on its picture, no flash of a single picture left, sound 24.00 s at -21 LUFS.
Contact sheet: `previews/full-video-v2.jpg`.

Lesson: rain between the lens and the car, in the red light of the rear lamps, gave wide red bars
for one picture each in the exhaust close-up. They are taken out in the finishing step (`WIPE`); in
a close-up keep the rain away from the lens.

Lesson: what is seen through a pane that bends light (the hot air) is not lit by lamps that are
linked to the car only, unless the pane is in their list too.

The car stands still in the whole video; only the camera and the weather move.

To make it again: each shot is a clip of its own (`shoot.clips`: Cycles keeps the motion blur a clip
starts with) with `shoot.quality(**shoot.ANIMATION_STEADIER)`, about 45 to 55 s per picture on an
RTX 3060 Ti; then one command joins everything, see [EDIT.md](EDIT.md). Pictures 652-675 were once
rendered in the same clip as the shot before them and so had no motion blur: the picture after them
moved a quarter further than its neighbours, a tiny hitch. They were rendered again.

Step 1 done: full-size still of the car in the warehouse (1080x1920, 600 samples, about 100 s
on an RTX 3060 Ti with OptiX). Moonlight comes through broken-out pieces of dark, grimy window
glass as separate beams, with haze, fine dust inside the beams, a clean puddle that mirrors the
car, a warm ceiling lamp and the headlights on. The interior lettering is rebuilt as sharp text.

    shoot.quality(**shoot.STILL)
    shoot.still("<render folder>/stills/step1_warehouse.png")

Animation quality: the fast draft setting (`shoot.DRAFT`, 96 samples, about 12 s per full-size
frame) turned out wavy in motion: beams, haze and shadows wobble from frame to frame. Measured
on three consecutive full-size frames against the same frames at still quality:

| Setting | Time per frame | Frame-to-frame jumps (still quality = 1) |
| --- | --- | --- |
| `shoot.DRAFT` (96 samples), half size | 3 s | about 2.3 |
| `shoot.ANIMATION` (176 samples, at least 96 per pixel) | aim 30 s, not timed yet | 1.3-1.4 |
| `shoot.ANIMATION_STEADIER` (256 samples, at least 128) | 42 s | 1.2 |
| `shoot.STILL` (600 samples) | 100 s | 1 |

Building the haze from evenly thick nested pieces was tried and dropped: several times slower
and the pieces' edges showed in the beams.

Shot 1 is rendered full size with `shoot.ANIMATION_STEADIER`: 135 frames, 42 s per frame
(about 95 minutes). A small preview sheet is in `previews/shot1-full-size-test.jpg`.

The render helpers refuse to start while the graphics card is busy or another Blender is using
it (a Blender that only works on the processor, for example baking, does not count).

Shot 2 is rendered full size (135 frames, 57 s per frame, no frame jumps out when compared with
its neighbours). Shot 3 costs about 40 s per full-size frame.
From shot 2 on there is motion blur (shutter open for half of each frame, opening on the frame,
so nothing smears across a cut). During shots 1 and 2 the barn door is shut and the lamps
outside are off, so the yard changes nothing inside the hall; it all switches on at the cut
to shot 3.

The driving shots (4a, 4b, 5) are still in `blender/shots.py`, switched off with `DRIVING = False`.
What was learnt and built for them; the road and the splashes are used in the parked shots too:

- **Wheels:** the model's wheels lean in (camber, 1 degree in front, 2 degrees at the back) but turned
  round a level axle, so the tyres' sides swung in and out by 10 and 22 mm per turn: they wiggled.
  The axles now lean with the wheels (`shots.true_axis`): swing and hop are 0.00 mm, the brake
  callipers stand still.
- **Drops:** on the moving car they run backwards over the bodywork along paths traced on its
  surface (`outside.running_drops`), faster when the car is faster; some are torn off at the tail,
  the mirrors and the wheel arches, and fresh rain bursts on the bonnet and the roof. In the parked
  shots the drops stand still, as they should.
- **Road:** calculated, no pictures used: crushed stone close by, puddles that mirror sharply, damp
  and drier streaks, rain rings, splash crowns near the cameras, tracks behind the tyres, worn paint.

In the road shots the car really drives (15 to 25 m/s); the tyres throw up water, worked out new for
every frame with geometry nodes, and the rain near the car travels with it as long streaks
(`road_rain`): the yard's standing rain smeared into speckled patches so close to a moving camera.
In shot 5 the fog is thicker and the other lamps are turned down; the one distant light keeps its
place and size in the picture. Shot 1 was rendered once more at the end, because
the paint got smoother and the badge was rebuilt after its first render: that jumped at the loop.

After the render every picture goes through `finish/finish.py` (one colour grade, lamp glow, grain,
darker corners); the sound bed comes from `sound/make_sound.py`.

Shot 1 is set up (camera move, headlights, drifting dust) and rendered as a half-size test clip
(135 frames in 7 minutes, 3 s per frame). Measured against three clean reference frames, the
fast settings jump about 2.3 times as much from frame to frame, mostly on the window wall, in
the beams and on the paint. In motion it looked wavy, so the full-size clip uses the steadier
setting.

    shoot.quality(**shoot.ANIMATION_STEADIER)
    shoot.clip("<render folder>/clips/s1", 0, 134)                      # numbered pictures
    shoot.video("<render folder>/clips/s1", "<render folder>/clips/shot1.mp4")

## Credits (CC BY 4.0, both need this line wherever the video is shared)

- Car model: "2023 Koenigsegg CC850" by ddiaz-design (CC BY 4.0)
  https://sketchfab.com/3d-models/2023-koenigsegg-cc850-c4f872da033944bfa3c4e44d07728806
- Warehouse: "Abandoned Warehouse - Interior Scene" by aurelien_martel (CC BY 4.0)
  https://sketchfab.com/3d-models/abandoned-warehouse-interior-scene-1d5285f2e0fd4211a27c8042496d5959
- Lettering font: Inter (SIL Open Font License), the copy that ships with Blender.

The models are **not** in this repository and must never be committed, and neither are renders
or caches. They are read from a model folder on the computer:

    <model folder>/koenigsegg_cc850/scene.gltf
    <model folder>/garage/scene.gltf

## How to run it (Blender 5.2 LTS)

Blender is started with its normal window, not in the background, so the scene can be watched
while it is built:

    blender --python car-cinematic/blender/build.py -- --models <model folder> --out <render folder>

`--models` can also come from the environment variable `ROCKET_MODELS`, `--out` from
`CAR_RENDERS`. The render folder must be outside the repository.

Other switches: `--live` opens a control folder (`<render folder>/control`) through which the
open scene can be changed, photographed and rendered without closing Blender. `--nobrand` takes
the maker's badges, logos and names off the car (default: they stay on).

Looking around in the window: middle mouse button = orbit, mouse wheel = zoom,
Shift + middle mouse button = pan, numpad 0 = through the camera.

The build never renders by itself. A render is started on purpose with `shoot.still(...)`, with
Blender's render window open. The graphics card is shared with another project, so check that it
is free first.

## Files

| File | What it does |
| --- | --- |
| `blender/build.py` | Entry point: reads the options and runs the build steps one by one in the open window. |
| `blender/scene.py` | The list of build steps. |
| `blender/badge.py` | The badge on the nose as real geometry, traced from the model's own relief picture. |
| `blender/car.py` | Imports the car at real size, one object per wheel; optional badge removal. |
| `blender/labels.py`, `blender/interior.py` | Rebuild the interior lettering (dials, switches, gear plate) as sharp text and line work. |
| `blender/warehouse.py` | Imports the warehouse, removes the wall paintings. |
| `blender/stage.py` | Parks the car, wet floor with puddles, moonlight, haze, dust, headlights, camera, render settings. All the numbers to tune are at the top. |
| `blender/outside.py` | The yard outside the barn door: the door swung open, wet asphalt with road markings, fog, rain, tyre spray, lamps, far lights, water drops on the paint, and the unseen walls that keep the moonlight out of the yard. |
| `blender/shots.py` | The beat grid and the shots: camera moves, the car's driving and wheel spin, headlight and brake light switching, drifting dust. |
| `blender/shoot.py` | Renders stills and clips with the render window open and notes the render time; quality presets; joins frames into an MP4. |
| `finish/finish.py` | The finishing pass on the rendered pictures (processor only). |
| `finish/join.py` | Checks, finishes and joins all clips and the sound into the full video, in one go. |
| `sound/make_sound.py` | Calculates the sound bed: rain, engine start, tyres on the wet road. |
| `EDIT.md` | The edit list: every shot's pictures and times, and where each sound lands. |
| `CAPTION.md` | Captions for the video and the teaser photo, pinned comment, posting notes. |
| `blender/live.py` | The control folder and viewport screenshots. |

## What was changed on the models (in memory only, the model files stay untouched)

- Car: scaled to real size (the file is 1/100), ~2000 loose wheel pieces joined into one spinning
  part and one calliper per wheel, clear coat on the paint. Badges, logos and all lettering are
  kept as they are on the model.
- Car paint: the painted panels are welded, their triangles joined to four-sided faces and the
  surface subdivided twice, so reflections flow smoothly instead of pinching at every triangle
  (costs about 5 s per frame). A dent that is part of the model's sill stays.
- Car interior: the low-resolution lettering of the main dial, the small dials' numbers, the
  stalk switches, the gear-ratio plate, the start button and the gear letters is wiped from the
  texture and replaced by real text. Pictograms and logos are still the model's own texture.
- Car badge on the nose: rebuilt as geometry for the close-up, same design, without colours (the model's has none).
- Warehouse: two wall paintings removed (one is lettering, one a well-known stencil picture) and
  their traces covered in the wall texture; the floor made wet; windows let light through.
  The barn door (one flat picture in the file) is cut into two halves that swing open.
  The small white notice on the barn door is covered with planks from beside it.
