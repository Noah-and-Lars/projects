# Car cinematic

A moody night car edit made in Blender: a clean, shiny car parked in a wrecked warehouse.
About 25 s, 1080x1920 (vertical), 30 fps, made to loop. Slow, smooth camera, no shake, no words
on screen. Every cut sits on one tempo constant (`BPM` in `blender/build.py`, stand-in 80).

Planned shots: headlights flick on in the dark warehouse (frame 0, already moving) -> slow pan
along the side with reflections sliding over the paint -> wheel close-up, raindrops, brake glow
-> the car drives out through the warehouse doors into the rain, rolling shots with city lights
streaking -> rear lights fade into fog -> back to the warehouse (loop).

## Status

Step 1 done: full-size still of the car in the warehouse (1080x1920, 600 samples, about 100 s
on an RTX 3060 Ti with OptiX). Moonlight comes through broken-out pieces of dark, grimy window
glass as separate beams, with haze, fine dust inside the beams, a clean puddle that mirrors the
car, a warm ceiling lamp and the headlights on. The interior lettering is rebuilt as sharp text.

    shoot.quality(**shoot.STILL)
    shoot.still("<render folder>/stills/step1_warehouse.png")

Animation speed: with `shoot.quality(**shoot.ANIMATION)` (96 samples, adaptive sampling, fast
denoising, scene kept on the card) a full-size frame takes about 12 s, so 750 frames take about
2.5 hours; the other timings are noted in `blender/shoot.py`. Not yet checked for flicker in a
moving clip. The animation itself has not been started.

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
| `blender/car.py` | Imports the car at real size, one object per wheel; optional badge removal. |
| `blender/labels.py`, `blender/interior.py` | Rebuild the interior lettering (dials, switches, gear plate) as sharp text and line work. |
| `blender/warehouse.py` | Imports the warehouse, removes the wall paintings. |
| `blender/stage.py` | Parks the car, wet floor with puddles, moonlight, haze, dust, headlights, camera, render settings. All the numbers to tune are at the top. |
| `blender/shoot.py` | Renders a still with the render window open and notes the render time. |
| `blender/live.py` | The control folder and viewport screenshots. |

## What was changed on the models (in memory only, the model files stay untouched)

- Car: scaled to real size (the file is 1/100), ~2000 loose wheel pieces joined into one spinning
  part and one calliper per wheel, clear coat on the paint. Badges and logos are kept.
- Car interior: the low-resolution lettering of the main dial, the small dials' numbers, the
  stalk switches, the gear-ratio plate, the start button and the gear letters is wiped from the
  texture and replaced by real text. Pictograms and logos are still the model's own texture.
- Warehouse: two wall paintings removed (one is lettering, one a well-known stencil picture) and
  their traces covered in the wall texture; the floor made wet; windows let light through.
